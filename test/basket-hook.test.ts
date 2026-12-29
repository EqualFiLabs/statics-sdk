import { describe, expect, it } from "vitest";
import {
  concatHex,
  decodeEventLog,
  decodeFunctionResult,
  encodeAbiParameters,
  encodeEventTopics,
  encodeFunctionData,
  encodeFunctionResult,
  padHex,
  parseAbiParameters,
  toEventSelector,
  toFunctionSelector,
} from "viem";
import { staticsAbi, staticsBasketHookAbi, staticsSwapFeeHookAbi } from "../src/index.js";
import { staticsBasketSettlementAbi } from "../src/basket-wallet.js";

const poolId = padHex("0x42");
const currency = "0x0000000000000000000000000000000000000011";
const distribution = { basketStaker: 11n, staticsStaker: 22n, creator: 33n, treasury: 44n };
const holderTreasuryFallback = 7n;
const fourWords = parseAbiParameters("uint256, uint256, uint256, uint256");
const fiveWords = parseAbiParameters("uint256, uint256, uint256, uint256, uint256");

describe("public swap fee hook ABIs", () => {
  it("decodes the basket pending tuple and settlement outputs with a nonzero holder fallback", () => {
    const data = encodeAbiParameters(fiveWords, [11n, 22n, 33n, 44n, holderTreasuryFallback]);
    const pending = { ...distribution, holderTreasuryFallback };
    const settled = [distribution, holderTreasuryFallback] as const;

    expect(decodeFunctionResult({ abi: staticsBasketHookAbi, functionName: "pendingFeeDistribution", data }))
      .toEqual(pending);
    expect(encodeFunctionResult({
      abi: staticsBasketHookAbi, functionName: "pendingFeeDistribution", result: pending,
    })).toBe(data);

    expect(decodeFunctionResult({ abi: staticsBasketHookAbi, functionName: "settleFeeDistribution", data }))
      .toEqual(settled);
    expect(encodeFunctionResult({
      abi: staticsBasketHookAbi, functionName: "settleFeeDistribution", result: settled,
    })).toBe(data);
  });

  it.each(["pendingFeeDistribution", "settleFeeDistribution"] as const)(
    "keeps the general %s result as a four-field tuple",
    (functionName) => {
      const data = encodeAbiParameters(fourWords, [11n, 22n, 33n, 44n]);
      expect(decodeFunctionResult({ abi: staticsSwapFeeHookAbi, functionName, data })).toEqual(distribution);
      expect(encodeFunctionResult({ abi: staticsSwapFeeHookAbi, functionName, result: distribution })).toBe(data);
    },
  );

  it("encodes currency-wide general staking settlement and pool-specific basket settlement", () => {
    const receiver = "0x0000000000000000000000000000000000000022";
    const amount = 5n;

    expect(encodeFunctionData({
      abi: staticsSwapFeeHookAbi, functionName: "settleStakerRewards", args: [currency, receiver, amount],
    })).toBe(concatHex([
      toFunctionSelector("settleStakerRewards(address,address,uint256)"),
      encodeAbiParameters(parseAbiParameters("address, address, uint256"), [currency, receiver, amount]),
    ]));

    expect(encodeFunctionData({
      abi: staticsBasketHookAbi, functionName: "settleStakerRewardsForPool", args: [poolId, currency, receiver, amount],
    })).toBe(concatHex([
      toFunctionSelector("settleStakerRewardsForPool(bytes32,address,address,uint256)"),
      encodeAbiParameters(parseAbiParameters("bytes32, address, address, uint256"), [poolId, currency, receiver, amount]),
    ]));
  });

  it("decodes both hooks' reallocation logs with the holder share named in the fourth field", () => {
    const eventName = "PendingFeeDistributionReallocated";
    const topic = toEventSelector("PendingFeeDistributionReallocated(bytes32,address,uint256,uint256)");
    const topics = [topic, poolId, padHex(currency)] as const;
    const data = encodeAbiParameters(parseAbiParameters("uint256, uint256"), [0n, holderTreasuryFallback]);

    for (const abi of [staticsBasketHookAbi, staticsSwapFeeHookAbi]) {
      expect(encodeEventTopics({ abi, eventName, args: { poolId, currency } })).toEqual(topics);
      expect(decodeEventLog({ abi, eventName, data, topics: [...topics] })).toEqual({
        eventName,
        args: { poolId, currency, basketStakerToPol: 0n, basketStakerToTreasury: holderTreasuryFallback },
      });
    }
  });

  it("encodes the amount-aware holder eligibility read through both Diamond ABIs", () => {
    const functionName = "canAccrueBasketCurrencyRewards";
    const amount = (1n << 200n) + 19n;
    const expectedCall = concatHex([
      toFunctionSelector("canAccrueBasketCurrencyRewards(bytes32,address,uint256)"),
      encodeAbiParameters(parseAbiParameters("bytes32, address, uint256"), [poolId, currency, amount]),
    ]);
    const data = encodeAbiParameters(parseAbiParameters("bool"), [false]);

    for (const abi of [staticsBasketSettlementAbi, staticsAbi]) {
      expect(encodeFunctionData({ abi, functionName, args: [poolId, currency, amount] })).toBe(expectedCall);
      expect(decodeFunctionResult({ abi, functionName, data })).toBe(false);
    }
  });
});
