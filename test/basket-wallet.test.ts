import { describe, expect, it, vi } from "vitest";
import {
  decodeErrorResult, decodeFunctionData, encodeFunctionData, encodeFunctionResult, decodeFunctionResult, getAbiItem,
  type Abi, type AbiParameter, type Hex, type PublicClient,
} from "viem";
import { staticsAbi } from "../src/index.js";
import {
  buildBasketHolderRewardMask,
  buildBorrowAndProvideLiquidityCall,
  buildBorrowCall,
  buildClaimReleasedCall,
  buildCloseImpairedCall,
  buildExtendCall,
  buildOffsetCall,
  buildRecoverCall,
  buildRepayCall,
  buildSyncCreditLockCall,
  packBasketCreditDraw,
  quoteBorrow,
  quoteExtension,
  quoteRecovery,
  readOutstandingPrincipal,
  readRecoveryGracePeriod,
  readRequiredCreditLock,
  readWalletCredit,
  readWalletLoan,
  buildClaimBasketHolderRewardsCall,
  buildClaimBasketHolderRewardForCall,
  buildClaimForManyBasketHolderRewardsCall,
  discoverWalletLoanIds,
  staticsBasketHolderRewardsAbi,
  staticsBasketWalletTokenAbi,
  staticsWalletCreditAbi,
} from "../src/basket-wallet.js";

import lendingAbi from "./fixtures/basket-wallet-credit-abi.json";
import liquidityAbi from "./fixtures/borrow-and-provide-liquidity-abi.json";

const borrower = "0x0000000000000000000000000000000000000011";
const asset = "0x0000000000000000000000000000000000000022";

const assetB = "0x00000000000000000000000000000000000000AB";
const diamond = "0x0000000000000000000000000000000000000099";
const basketId = 2n;
const assets = [asset, assetB];
const payments = [{ asset: assetB, amount: 256n }, { asset, amount: 1n }];
const draw = { basketId, increase: true, loanId: 0n, gross: payments, maxLockedShares: 175n,
  maxReleasedBackingUsed: [{ asset: assetB, amount: 5n }] } as const;
const compiled = [...lendingAbi, ...liquidityAbi] as Abi;

function readAbiParameter(parameter: AbiParameter & { indexed?: boolean }): unknown {
  return {
    name: parameter.name ?? "",
    type: parameter.type,
    indexed: parameter.indexed ?? false,
    ...("components" in parameter ? { components: parameter.components.map(readAbiParameter) } : {}),
  };
}

describe("selective credit Solidity ABI", () => {
  it("matches the compiled ABI's function, tuple, event and error shapes", () => {
    for (const item of staticsWalletCreditAbi) {
      const match = getAbiItem({ abi: compiled, name: item.name });
      expect(match, item.name).toBeDefined();
      expect(match.type, item.name).toBe(item.type);
      expect(match.inputs.map(readAbiParameter), item.name).toEqual(item.inputs.map(readAbiParameter));
      if (item.type === "function" && match.type === "function") {
        expect(match.stateMutability, item.name).toBe(item.stateMutability);
        expect(match.outputs.map(readAbiParameter), item.name).toEqual(item.outputs.map(readAbiParameter));
      }
    }
  });

  it("exposes identical lock events for Diamond writes and token debits", () => {
    const name = "WalletCreditLockChanged";
    expect(getAbiItem({ abi: staticsBasketWalletTokenAbi, name })).toEqual(getAbiItem({ abi: staticsWalletCreditAbi, name }));
  });

  it("encodes opens, increases, repayments, offsets, extensions, recovery, claims, lock refresh and liquidity", () => {
    const pools = assets.map(asset => ({ asset, tickLower: -10, tickUpper: 10,
      liquidity: 100n, amount0Max: 40n, amount1Max: 50n, deadline: 1_000n }));
    const packed = { basketId, increase: true, loanId: 0n, gross: "0x0200010100", maxLockedShares: 175n,
      maxReleasedBackingUsed: "0x010005" };
    const writes: readonly [string, Hex, readonly unknown[]][] = [
      ["borrow", buildBorrowCall(assets, { ...draw, increase: false, maxReleasedBackingUsed: undefined }, borrower),
        [{ ...packed, increase: false, maxReleasedBackingUsed: "0x" }, borrower]],
      ["borrow", buildBorrowCall(assets, draw, borrower), [packed, borrower]],
      ["repay", buildRepayCall(0n, assets, payments), [0n, "0x0200010100"]],
      ["offset", buildOffsetCall(0n, assets, payments.slice(0, 1)), [0n, "0x0200000100"]],
      ["extend", buildExtendCall(0n, assets, []), [0n, "0x010000"]],
      ["recover", buildRecoverCall(0n), [0n]],
      ["closeImpaired", buildCloseImpairedCall(0n), [0n]],
      ["claimReleased", buildClaimReleasedCall(basketId, assetB, 5n), [basketId, assetB, 5n]],
      ["syncCreditLock", buildSyncCreditLockCall(basketId, borrower), [basketId, borrower]],
      ["borrowAndProvideLiquidity", buildBorrowAndProvideLiquidityCall(assets, draw, pools, borrower), [packed, pools, borrower]],
    ];
    for (const [functionName, prepared, args] of writes) {
      expect(prepared).toBe(encodeFunctionData({ abi: compiled, functionName, args }));
    }
  });

  it("rejects repeated and unknown assets, all-zero draws or payments and invalid amounts", () => {
    const alias = "0x00000000000000000000000000000000000000ab";
    expect(() => packBasketCreditDraw(assets, { ...draw, gross: [...payments, { asset: alias, amount: 4n }] }))
      .toThrow("duplicate basket asset");
    expect(() => packBasketCreditDraw(assets, { ...draw, maxReleasedBackingUsed: [{ asset: diamond, amount: 4n }] }))
      .toThrow("unknown basket asset");
    expect(() => buildRepayCall(0n, assets, [{ asset, amount: 0n }])).toThrow("positive amount");
    expect(() => buildOffsetCall(0n, assets, [{ asset, amount: -1n }])).toThrow("invalid constituent amount");
    expect(() => buildBorrowCall(assets, { ...draw, gross: [{ asset, amount: 1n << 256n }] }, borrower))
      .toThrow("invalid constituent amount");
    expect(() => buildExtendCall(0n, assets, [{ asset: diamond, amount: 1n }])).toThrow("unknown basket asset");
  });

  it("decodes compiled borrow, extension, recovery, loan and wallet views at the selected block", async () => {
    const returns = {
      quoteBorrow: { assets, gross: [1n, 256n], fees: [0n, 1n], net: [1n, 255n], principals: [1n, 256n], maturity: 700,
        creditIncrement: 1n, currentLockedShares: 5n, resultingLockedShares: 105n, releasedBackingUsed: [0n, 5n],
        recoveryBurnShares: 80n, maxRecoveryBurnShares: 110n },
      quoteExtension: [assets, [1n, 3n]],
      quoteRecovery: { recoverableAt: 4_300n, impairmentMask: 2n, burnShares: 12n, resultingLockedShares: 30n,
        unlockedShares: 63n, assets, callerAmounts: [1n, 0n], protocolAmounts: [4n, 0n], freeBacking: [3n, 0n] },
      loan: { loanId: 0n, borrower, basketId, maturity: 700, assets, principals: [1n, 0n],
        impairedPrincipals: [0n, 256n], recoverableAt: 4_300n },
      outstandingPrincipal: 1n,
      recoveryGracePeriod: 3600n,
      requiredCreditLock: 4n,
      walletCredit: { recordedLockedShares: 12n, requiredLockedShares: 4n, spendableShares: 50n, creditIncrement: 1n,
        assets, principals: [1n, 0n], requiredBacking: [5n, 0n], entitlement: [1n, 0n],
        committedBacking: [1n, 0n], freeBacking: [0n, 0n], frozenBacking: [0n, 17n] },
    };
    const readContract = vi.fn(async ({ abi, functionName }: { abi: Abi; functionName: keyof typeof returns; blockNumber: bigint }) =>
      decodeFunctionResult({ abi, functionName,
        data: encodeFunctionResult({ abi: compiled, functionName, result: returns[functionName] }) }));
    const client = { readContract } as unknown as PublicClient;
    const blockNumber = 450n;
    await expect(quoteBorrow(client, diamond, borrower, assets, draw, blockNumber)).resolves.toEqual(returns.quoteBorrow);
    await expect(quoteExtension(client, diamond, 0n, blockNumber)).resolves.toEqual(returns.quoteExtension);
    await expect(quoteRecovery(client, diamond, 0n, blockNumber)).resolves.toEqual(returns.quoteRecovery);
    await expect(readWalletLoan(client, diamond, 0n, blockNumber)).resolves.toEqual(returns.loan);
    await expect(readWalletCredit(client, diamond, basketId, borrower, blockNumber)).resolves.toEqual(returns.walletCredit);
    await expect(readOutstandingPrincipal(client, diamond, basketId, asset, blockNumber)).resolves.toBe(1n);
    await expect(readRecoveryGracePeriod(client, diamond, blockNumber)).resolves.toBe(3600n);
    await expect(readRequiredCreditLock(client, diamond, basketId, borrower, blockNumber)).resolves.toBe(4n);
    readContract.mockResolvedValueOnce({ ...returns.quoteBorrow, assets: [...assets].reverse() });
    await expect(quoteBorrow(client, diamond, borrower, assets, draw, blockNumber)).rejects.toThrow("constituent order");
    expect(readContract.mock.calls.every(([request]) => request.blockNumber === blockNumber)).toBe(true);
    expect(readContract.mock.calls[0][0]).toMatchObject({
      args: [borrower, { basketId, loanId: 0n, increase: true, gross: "0x0200010100", maxLockedShares: 0n,
        maxReleasedBackingUsed: "0x" }],
    });
  });
});

describe("wallet basket bindings", () => {
  it("exposes the borrower's loan and exact constituent debt", () => {
    const loan = { loanId: 0n, borrower, basketId: 2n, maturity: 100, assets: [asset],
      principals: [27n], impairedPrincipals: [0n], recoverableAt: 3_700n };
    const encoded = encodeFunctionResult({ abi: staticsWalletCreditAbi, functionName: "loan", result: loan });
    expect(decodeFunctionResult({ abi: staticsAbi, functionName: "loan", data: encoded })).toEqual(loan);
  });

  it("discovers open wallet loans from borrower-indexed lifecycle events", async () => {
    const getContractEvents = vi.fn(({ eventName }) => ({
      LoanDrawn: [
        { args: { loanId: 0n, increase: false } }, { args: { loanId: 1n, increase: false } },
        { args: { loanId: 0n, increase: true } }, { args: { loanId: 2n, increase: true } },
      ],
      LoanClosed: [{ args: { loanId: 1n } }],
    } as Record<string, unknown>)[eventName]);
    const client = { getContractEvents } as unknown as PublicClient;
    expect(await discoverWalletLoanIds(client, asset, borrower, 20n, 40n)).toEqual([0n]);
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
