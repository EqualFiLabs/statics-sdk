import { describe, expect, it } from "vitest";
import {
  decodeErrorResult, decodeEventLog, decodeFunctionData, encodeAbiParameters, encodeErrorResult, encodeEventTopics,
  encodeFunctionResult, getAbiItem, zeroHash, type Abi, type Log,
} from "viem";
import {
  BasketCreditFeeKind, buildBasketCreditFeeAllocationCall, buildSetBasketCreditFeeAllocationCall,
  decodeBasketCreditFeeAllocationResult, decodeBasketCreditFeeDistributions,
  staticsAbi, staticsLendingErrorAbi, staticsWalletCreditAbi,
} from "../src/index.js";
import solidityAbi from "./fixtures/basket-credit-fee-allocation-abi.json";

const diamond = "0x0000000000000000000000000000000000000011";
const asset = "0x0000000000000000000000000000000000000022";
const otherAsset = "0x0000000000000000000000000000000000000033";
const foreign = "0x0000000000000000000000000000000000000044";
const allocation = "basketCreditFeeAllocation";
const setter = "setBasketCreditFeeAllocation";
const changed = "BasketCreditFeeAllocationSet";
const distributed = "BasketCreditFeeDistributed";
const invalid = "InvalidBasketCreditFeeAllocation";
const compiled = solidityAbi as Abi;

function eventInput(name: typeof changed | typeof distributed) {
  const item = getAbiItem({ abi: compiled, name });
  if (item.type !== "event") throw new Error("expected a compiled event");
  return item.inputs.filter(input => !input.indexed);
}

function feeLog(feeAsset: typeof asset | typeof otherAsset, kind: number, amounts: readonly bigint[]): Log {
  return {
    address: diamond,
    topics: encodeEventTopics({ abi: compiled, eventName: distributed, args: { loanId: 0n, basketId: 2n, asset: feeAsset } }),
    data: encodeAbiParameters(eventInput(distributed), [kind, ...amounts]),
    blockHash: zeroHash, blockNumber: 8n, transactionHash: zeroHash, transactionIndex: 0, logIndex: 0, removed: false,
  } as Log;
}

describe("basket credit fee allocation", () => {
  it("exposes exactly one matching compiled ABI entry for each new method, event and error", () => {
    const normalize = (value: unknown) => JSON.parse(JSON.stringify(value, (key, child) =>
      key === "internalType" || key === "anonymous" || (key === "indexed" && child === false) ? undefined : child));
    const names = [allocation, setter, changed, distributed, invalid];
    for (const abi of [staticsWalletCreditAbi, staticsAbi]) {
      expect(normalize(abi.filter(item => names.includes(item.name))))
        .toEqual(expect.arrayContaining(normalize(compiled)));
      expect(abi.filter(item => names.includes(item.name))).toHaveLength(names.length);
    }
  });

  it("builds the getter and preserves explicit zero shares in setter calldata and readbacks", () => {
    expect(buildBasketCreditFeeAllocationCall()).toBe("0x9ebd0e8c");
    for (const shares of [[4500, 4500], [0, 0], [0, 10000], [10000, 0], [1, 9999]] as const) {
      const data = buildSetBasketCreditFeeAllocationCall(...shares);
      expect(data.slice(0, 10)).toBe("0xf234b152");
      expect(decodeFunctionData({ abi: compiled, data })).toEqual({ functionName: setter, args: [...shares] });
      const result = encodeFunctionResult({ abi: compiled, functionName: allocation, result: shares });
      expect(decodeBasketCreditFeeAllocationResult(result)).toEqual({
        basketHolderShareBps: shares[0], staticsStakerShareBps: shares[1],
      });
    }
  });

  it("rejects invalid basis points and decodes the compiled error in both lending and Diamond ABIs", () => {
    for (const [holders, stakers] of [[-1, 1], [2, -1], [0.5, 1], [3, 0.1], [10001, 0], [4500, 5501], [0, NaN], [Infinity, 0]]) {
      expect(() => buildSetBasketCreditFeeAllocationCall(holders, stakers)).toThrow("basis points");
    }
    const data = encodeErrorResult({ abi: compiled, errorName: invalid, args: [4500, 5501] });
    for (const abi of [staticsLendingErrorAbi, staticsWalletCreditAbi, staticsAbi]) {
      expect(decodeErrorResult({ abi, data })).toMatchObject({ errorName: invalid, args: [4500, 5501] });
    }
  });

  it("decodes changes to both configured shares", () => {
    const data = encodeAbiParameters(eventInput(changed), [4500, 4500, 0, 7500]);
    const topics = encodeEventTopics({ abi: compiled, eventName: changed });
    expect(decodeEventLog({ abi: staticsAbi, topics, data, strict: true })).toEqual({
      eventName: changed, args: {
        previousBasketHolderShareBps: 4500, previousStaticsStakerShareBps: 4500,
        basketHolderShareBps: 0, staticsStakerShareBps: 7500,
      },
    });
  });

  it("returns only the Diamond's constituent distributions without adding global fee accruals", () => {
    const log = feeLog(asset, BasketCreditFeeKind.Origination, [111n, 49n, 0n, 62n]);
    const global = {
      ...log,
      topics: encodeEventTopics({ abi: staticsAbi, eventName: "GlobalFeeAccrued", args: { asset } }),
      data: encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }, { type: "uint256" }],
        [62n, 0n, 62n, 0n]),
    } as Log;
    expect(decodeBasketCreditFeeDistributions(diamond, [
      global, { ...log, address: foreign }, log,
      feeLog(otherAsset, BasketCreditFeeKind.Extension, [100n, 0n, 45n, 55n]),
      feeLog(asset, BasketCreditFeeKind.Recovery, [2n, 0n, 0n, 2n]),
    ])).toEqual([
      { loanId: 0n, basketId: 2n, asset, kind: 0, grossFee: 111n,
        basketHolderAmount: 49n, staticsStakerAmount: 0n, treasuryAmount: 62n },
      { loanId: 0n, basketId: 2n, asset: otherAsset, kind: 1, grossFee: 100n,
        basketHolderAmount: 0n, staticsStakerAmount: 45n, treasuryAmount: 55n },
      { loanId: 0n, basketId: 2n, asset, kind: 2, grossFee: 2n,
        basketHolderAmount: 0n, staticsStakerAmount: 0n, treasuryAmount: 2n },
    ]);
    expect(decodeBasketCreditFeeDistributions(diamond, [global])).toEqual([]);
  });
});
