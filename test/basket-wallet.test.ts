import { describe, expect, it, vi } from "vitest";
import { decodeErrorResult, decodeFunctionData, encodeFunctionResult, decodeFunctionResult, type PublicClient } from "viem";
import { staticsAbi } from "../src/index.js";
import {
  buildBasketHolderRewardMask,
  buildClaimBasketHolderRewardsCall,
  buildClaimBasketHolderRewardForCall,
  buildClaimForManyBasketHolderRewardsCall,
  discoverWalletLoanIds,
  staticsBasketHolderRewardsAbi,
  staticsWalletCreditAbi,
} from "../src/basket-wallet.js";

const borrower = "0x0000000000000000000000000000000000000011";
const asset = "0x0000000000000000000000000000000000000022";

describe("wallet basket bindings", () => {
  it("exposes the borrower's loan and exact constituent debt", () => {
    const loan = { borrower, basketId: 2n, collateralShares: 30n, feeShares: 1n, debtShares: 25n,
      penaltyShares: 2n, maturity: 100, assets: [asset], principals: [27n] };
    const encoded = encodeFunctionResult({ abi: staticsWalletCreditAbi, functionName: "loan", result: loan });
    expect(decodeFunctionResult({ abi: staticsAbi, functionName: "loan", data: encoded })).toEqual(loan);
  });

  it("discovers open wallet loans from borrower-indexed lifecycle events", async () => {
    const getContractEvents = vi.fn(({ eventName }) => ({
      LoanOriginated: [{ args: { loanId: 1n } }, { args: { loanId: 2n } }, { args: { loanId: 3n } }],
      LoanRepaid: [{ args: { loanId: 1n } }],
      LoanRecovered: [{ args: { loanId: 2n } }],
    } as Record<string, unknown>)[eventName]);
    const client = { getContractEvents } as unknown as PublicClient;
    expect(await discoverWalletLoanIds(client, asset, borrower, 20n, 40n)).toEqual([3n]);
    expect(getContractEvents.mock.calls.every(([input]) =>
      input.address === asset && input.args.borrower === borrower &&
      input.fromBlock === 20n && input.toBlock === 40n
    )).toBe(true);
  });

  it("encodes self claims by bit position and decodes each payout independently", () => {
    const word = (value: number) => value.toString(16).padStart(64, "0");
    const mask = buildBasketHolderRewardMask([0, 16], 16);
    expect(mask).toBe(0x10001);
    expect(buildClaimBasketHolderRewardsCall(2n, mask, 16)).toBe("0x14fdd1c8" + word(2) + word(0x10001));
    expect(buildBasketHolderRewardMask(Array.from({ length: 17 }, (_, index) => index), 16)).toBe(0x1ffff);
    expect(buildBasketHolderRewardMask([1], 1)).toBe(2);
    const raw = `0x${word(32)}${word(17)}${word(7)}${word(0).repeat(15)}${word(11)}` as const;
    expect(decodeFunctionResult({ abi: staticsBasketHolderRewardsAbi, functionName: "claimBasketHolderRewards", data: raw }))
      .toEqual([7n, ...Array<bigint>(15).fill(0n), 11n]);
    const invalid = `0xe1a10d5c${word(0x20000)}` as const;
    expect(decodeErrorResult({ abi: staticsBasketHolderRewardsAbi, data: invalid }))
      .toMatchObject({ errorName: "InvalidBasketHolderRewardAssetMask", args: [0x20000] });
  });

  it("rejects invalid masks, positions, and basket sizes before encoding", () => {
    for (const value of [0, -1, 8, 2 ** 32, 1.5]) {
      expect(() => buildClaimBasketHolderRewardsCall(2n, value, 2)).toThrow("asset mask");
    }
    expect(() => buildClaimBasketHolderRewardsCall(2n, 0x20001, 16)).toThrow("asset mask");
    for (const count of [0, 17, 1.5]) {
      expect(() => buildClaimBasketHolderRewardsCall(2n, 1, count)).toThrow("constituent count");
    }
    for (const positions of [[], [-1], [17], [0.5]]) {
      expect(() => buildBasketHolderRewardMask(positions, 16)).toThrow(/asset (position|mask)/);
    }
  });

  it("builds fixed-recipient claims and caps batches including duplicate entries", () => {
    const claim = buildClaimBasketHolderRewardForCall(2n, borrower, asset);
    expect(decodeFunctionData({ abi: staticsBasketHolderRewardsAbi, data: claim })).toEqual({
      functionName: "claimBasketHolderRewardFor", args: [2n, borrower, asset],
    });
    const accounts = Array(20).fill(borrower);
    const batch = buildClaimForManyBasketHolderRewardsCall(2n, asset, accounts);
    expect(decodeFunctionData({ abi: staticsBasketHolderRewardsAbi, data: batch })).toEqual({
      functionName: "claimForMany", args: [2n, asset, accounts],
    });
    expect(() => buildClaimForManyBasketHolderRewardsCall(2n, asset, [...accounts, borrower])).toThrow("20 wallets");
  });

  it("omits PositionNFT basket and loan selectors", () => {
    const names = new Set(staticsAbi.map((entry) => entry.name));
    for (const name of [
      "createAndDepositBasketCollateral", "depositBasketCollateral", "withdrawBasketCollateral",
      "createAndMintBasketCollateral", "mintBasketCollateral", "redeemBasketCollateral", "basketCollateralPosition",
      "redeemImpairedBasketCollateral", "getBasketRewardAssets", "getBasketRewards", "claimBasketRewards",
      "basketRewardState", "basketIdsOfPosition", "loanIdsOfPosition", "claimBasketHolderReward",
    ]) expect(names.has(name as never)).toBe(false);
  });
});
