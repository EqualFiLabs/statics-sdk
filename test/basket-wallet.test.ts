import { describe, expect, it, vi } from "vitest";
import { decodeFunctionData, encodeFunctionResult, decodeFunctionResult, type PublicClient } from "viem";
import { staticsAbi } from "../src/index.js";
import {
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
      "basketRewardState", "basketIdsOfPosition", "loanIdsOfPosition",
    ]) expect(names.has(name as never)).toBe(false);
  });
});
