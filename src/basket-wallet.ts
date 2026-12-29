import {
  decodeFunctionResult, encodeFunctionData, parseAbi, parseEventLogs,
  type Address, type ContractFunctionReturnType, type Hex, type Log, type PublicClient,
} from "viem";
import { staticsBasketWalletBalanceAbi } from "./basket-conversion.js";
import { MAX_BASKET_CONSTITUENTS, packBasketAmounts } from "./packed-basket-amounts.js";

const creditFeeAllocationError = "error InvalidBasketCreditFeeAllocation(uint16 basketHolderShareBps, uint16 staticsStakerShareBps)";

export const staticsWalletCreditAbi = parseAbi([
  "function basketCreditFeeAllocation() view returns (uint16 basketHolderShareBps, uint16 staticsStakerShareBps)",
  "function setBasketCreditFeeAllocation(uint16 basketHolderShareBps, uint16 staticsStakerShareBps)",
  creditFeeAllocationError,
  "event BasketCreditFeeAllocationSet(uint16 previousBasketHolderShareBps, uint16 previousStaticsStakerShareBps, uint16 basketHolderShareBps, uint16 staticsStakerShareBps)",
  "event BasketCreditFeeDistributed(uint256 indexed loanId, uint256 indexed basketId, address indexed asset, uint8 kind, uint256 grossFee, uint256 basketHolderAmount, uint256 staticsStakerAmount, uint256 treasuryAmount)",
  "function borrow(uint256 basketId, uint256 sharesIn, address receiver) returns (uint256 loanId, uint256[] principals)",
  "function extend(uint256 loanId, bytes packedGrossAmountsIn) returns (uint256[] receivedAmounts)",
  "function loan(uint256 loanId) view returns ((address borrower, uint256 basketId, uint256 collateralShares, uint256 feeShares, uint256 debtShares, uint256 penaltyShares, uint40 maturity, address[] assets, uint256[] principals))",
  "function outstandingPrincipal(uint256 basketId, address asset) view returns (uint256)",
  "function quoteBorrow(uint256 basketId, uint256 sharesIn) view returns ((uint256 feeShares, uint256 collateralShares, uint256 debtShares, uint256 penaltyShares, address[] assets, uint256[] principals) result)",
  "function quoteExtension(uint256 loanId) view returns (address[] assets, uint256[] requiredFees)",
  "function quoteRecovery(uint256 loanId) view returns ((uint256 recoverableAt, uint256 burnShares, uint256 unlockedShares, address[] assets, uint256[] callerAmounts, uint256[] protocolAmounts) result)",
  "function recover(uint256 loanId)",
  "function recoveryGracePeriod() pure returns (uint256)",
  "function repay(uint256 loanId)",
  "event LoanExtended(uint256 indexed loanId, uint40 maturity)",
  "event LoanExtensionFeePaid(uint256 indexed loanId, address indexed asset, uint256 requiredFee, uint256 receivedFee)",
  "event LoanImpairedPrincipalWrittenOff(uint256 indexed loanId, uint256 indexed basketId, address indexed asset, uint256 principal)",
  "event LoanOriginated(uint256 indexed loanId, address indexed borrower, uint256 indexed basketId, address receiver, uint256 sharesIn, uint256 feeShares, uint256 collateralShares, uint256 debtShares, uint256 penaltyShares, uint40 maturity)",
  "event LoanRecovered(uint256 indexed loanId, address indexed borrower, address indexed caller, uint256 burnedShares, uint256 unlockedShares)",
  "event LoanRepaid(uint256 indexed loanId, address indexed borrower, address indexed payer)",
  "event RecoveryPenaltyDistributed(uint256 indexed loanId, address indexed asset, uint256 callerAmount, uint256 callerReceived, uint256 protocolAmount)",
  "function borrowAndProvideLiquidity(uint256 basketId, uint256 sharesIn, (address asset, int24 tickLower, int24 tickUpper, uint256 liquidity, uint256 amount0Max, uint256 amount1Max, uint256 deadline)[] pools, address lpRecipient) returns (uint256 loanId, uint256[] v4TokenIds)",
  "event BorrowedLiquidityPositionMinted(uint256 indexed loanId, uint256 indexed basketId, address indexed asset, uint256 v4TokenId, address recipient, uint256 liquidity, uint256 spent0, uint256 spent1, uint256 refund0, uint256 refund1)",
  "event BorrowedLiquidityProvided(uint256 indexed loanId, address indexed borrower, uint256 indexed basketId, address lpRecipient, uint256 sharesIn, uint256 basketSharesMinted, uint256[] v4TokenIds)",
]);

export const staticsLendingErrorAbi = parseAbi([
  creditFeeAllocationError,
  "error BasketNotFound(uint256 basketId)",
  "error LoanNotFound(uint256 loanId)",
  "error UnauthorizedBorrower(uint256 loanId,address caller)",
  "error InvalidReceiver()",
  "error InvalidShares()",
  "error ZeroPrincipal()",
  "error ActionPaused(uint256 action)",
  "error InsufficientVaultBalance(address asset,uint256 required,uint256 available)",
  "error LoanExpired(uint256 loanId,uint40 maturity)",
  "error LoanNotRecoverable(uint256 loanId,uint256 recoverableAt)",
  "error MaturityOverflow()",
  "error InsufficientTransferReceived(address asset,uint256 required,uint256 received)",
  "error InvalidPackedAmounts()",
]);

export const staticsBasketHolderRewardsAbi = parseAbi([
  "function basketHolderEarned(uint256 basketId, address account, address asset) view returns (uint256 amount)",
  "function basketHolderRewardReserve(uint256 basketId, address asset) view returns (uint256 amount)",
  "function basketHolderThirdPartyClaimsAllowed(address account) view returns (bool)",
  "function claimBasketHolderRewards(uint256 basketId, uint32 assetMask) returns (uint256[] paid)",
  "error InvalidBasketHolderRewardAssetMask(uint32 assetMask)",
  "function claimBasketHolderRewardFor(uint256 basketId, address account, address asset) returns (uint256 paid)",
  "function claimForMany(uint256 basketId, address asset, address[] accounts) returns (uint256 totalPaid)",
  "function fundBasketHolderRewards(uint256 basketId, address asset, uint256 amount) returns (uint256 received)",
  "function setBasketHolderThirdPartyClaimsAllowed(bool allowed)",
  "function syncBasketHolderRewardDust(uint256 basketId, address asset) returns (uint256 amount)",
  "event BasketHolderRewardClaimed(uint256 indexed basketId, address indexed asset, address indexed account, uint256 amount)",
  "event BasketHolderRewardDustRouted(uint256 indexed basketId, address indexed asset, uint256 amount)",
  "event BasketHolderRewardsFunded(uint256 indexed basketId, address indexed asset, address indexed funder, uint256 amount)",
  "event BasketHolderThirdPartyClaimsPreferenceSet(address indexed account, bool allowed)",
]);

export const staticsBasketSettlementAbi = parseAbi([
  "function canAccrueBasketCurrencyRewards(bytes32 poolId, address asset, uint256 amount) view returns (bool)",
]);

export const staticsBasketRewardLedgerAbi = parseAbi([
  "function basketToken() view returns (address)",
  "function canAccrueReserved(address asset, uint256 amount) view returns (bool)",
  "function earned(address account, address asset) view returns (uint256)",
  "function effectiveEligibleShares() view returns (uint256)",
  "function isExcluded(address account) view returns (bool)",
  "function isRewardAsset(address asset) view returns (bool)",
  "function poolManager() view returns (address)",
  "function protocol() view returns (address)",
  "function rewardTermsHash() view returns (bytes32)",
  "function treasuryDust(address asset) view returns (uint256)",
  "function walletEligibility(address account) view returns (uint256 eligible, uint256 pending, uint40 pendingStart, uint40 eligibleAt)",
]);

export const staticsBasketWalletTokenAbi = [
  ...staticsBasketWalletBalanceAbi,
  ...parseAbi([
    "function rewardLedger() view returns (address)",
    "error InsufficientSpendableBalance(address account,uint256 requested,uint256 available)",
    "error InvalidCreditLock(address account,uint256 lockedShares,uint256 burnedShares)",
  ]),
] as const;

export type WalletLoanView = ContractFunctionReturnType<typeof staticsWalletCreditAbi, "view", "loan">;
export type LiquidityParams = Readonly<{
  asset: Address;
  tickLower: number;
  tickUpper: number;
  liquidity: bigint;
  amount0Max: bigint;
  amount1Max: bigint;
  deadline: bigint;
}>;

export const MAX_BASKET_HOLDER_CLAIM_BATCH = 20;

export const BasketCreditFeeKind = {
  Origination: 0,
  Extension: 1,
  Recovery: 2,
} as const;

export type BasketCreditFeeAllocation = Readonly<{
  basketHolderShareBps: number;
  staticsStakerShareBps: number;
}>;

export function buildBasketCreditFeeAllocationCall(): Hex {
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "basketCreditFeeAllocation" });
}

/** Set the allocation for future basket credit fees. */
export function buildSetBasketCreditFeeAllocationCall(
  basketHolderShareBps: number, staticsStakerShareBps: number,
): Hex {
  if (!Number.isInteger(basketHolderShareBps) || !Number.isInteger(staticsStakerShareBps) ||
      basketHolderShareBps < 0 || staticsStakerShareBps < 0 || basketHolderShareBps + staticsStakerShareBps > 10_000) {
    throw new Error("Basket credit fee shares must be non-negative integer basis points totaling at most 10000.");
  }
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "setBasketCreditFeeAllocation",
    args: [basketHolderShareBps, staticsStakerShareBps],
  });
}

export function decodeBasketCreditFeeAllocationResult(data: Hex): BasketCreditFeeAllocation {
  const [basketHolderShareBps, staticsStakerShareBps] = decodeFunctionResult({
    abi: staticsWalletCreditAbi, functionName: "basketCreditFeeAllocation", data,
  });
  return { basketHolderShareBps, staticsStakerShareBps };
}

/** Return the realized constituent fee allocations emitted by the supplied Diamond. */
export function decodeBasketCreditFeeDistributions(diamond: Address, logs: readonly Log[]) {
  const emitter = diamond.toLowerCase();
  return parseEventLogs({
    abi: staticsWalletCreditAbi,
    eventName: "BasketCreditFeeDistributed",
    strict: true,
    logs: logs.filter(log => log.address.toLowerCase() === emitter),
  }).map(({ args }) => args);
}

export function buildBorrowCall(basketId: bigint, sharesIn: bigint, receiver: Address): Hex {
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "borrow", args: [basketId, sharesIn, receiver],
  });
}

export function buildBorrowAndProvideLiquidityCall(
  basketId: bigint, sharesIn: bigint, pools: readonly LiquidityParams[], lpRecipient: Address,
): Hex {
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "borrowAndProvideLiquidity",
    args: [basketId, sharesIn, pools, lpRecipient],
  });
}

export function buildRepayCall(loanId: bigint): Hex {
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "repay", args: [loanId] });
}

export function buildExtendCall(loanId: bigint, grossAmountsIn: readonly bigint[]): Hex {
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "extend", args: [loanId, packBasketAmounts(grossAmountsIn)] });
}

export function buildRecoverCall(loanId: bigint): Hex {
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "recover", args: [loanId] });
}

export function buildFundBasketHolderRewardsCall(basketId: bigint, asset: Address, amount: bigint): Hex {
  return encodeFunctionData({
    abi: staticsBasketHolderRewardsAbi, functionName: "fundBasketHolderRewards", args: [basketId, asset, amount],
  });
}

function rewardAssetCount(constituentCount: number): number {
  if (!Number.isInteger(constituentCount) || constituentCount < 1 || constituentCount > MAX_BASKET_CONSTITUENTS) {
    throw new Error("invalid basket constituent count");
  }
  return constituentCount + 1;
}

/** Bit 0 selects the BasketToken, and bits 1 through N select constituents in order. */
export function buildBasketHolderRewardMask(
  positions: readonly number[], constituentCount: number,
): number {
  const count = rewardAssetCount(constituentCount);
  let mask = 0;
  for (const position of positions) {
    if (!Number.isInteger(position) || position < 0 || position >= count) {
      throw new Error("invalid basket reward asset position");
    }
    mask |= 1 << position;
  }
  if (mask === 0) throw new Error("invalid basket reward asset mask");
  return mask;
}

/** The claim returns N+1 amounts in bit order, with zero for each unselected asset. */
export function buildClaimBasketHolderRewardsCall(basketId: bigint, assetMask: number, constituentCount: number): Hex {
  const count = rewardAssetCount(constituentCount);
  if (!Number.isInteger(assetMask) || assetMask < 1 || assetMask >= 2 ** count) {
    throw new Error("invalid basket reward asset mask");
  }
  return encodeFunctionData({
    abi: staticsBasketHolderRewardsAbi, functionName: "claimBasketHolderRewards", args: [basketId, assetMask],
  });
}

export function buildClaimBasketHolderRewardForCall(basketId: bigint, account: Address, asset: Address): Hex {
  return encodeFunctionData({
    abi: staticsBasketHolderRewardsAbi, functionName: "claimBasketHolderRewardFor", args: [basketId, account, asset],
  });
}

export function buildClaimForManyBasketHolderRewardsCall(basketId: bigint, asset: Address, accounts: readonly Address[]): Hex {
  if (accounts.length > MAX_BASKET_HOLDER_CLAIM_BATCH) throw new Error("basket holder claim batch exceeds 20 wallets");
  return encodeFunctionData({
    abi: staticsBasketHolderRewardsAbi, functionName: "claimForMany", args: [basketId, asset, accounts],
  });
}

export function buildSetBasketHolderThirdPartyClaimsAllowedCall(allowed: boolean): Hex {
  return encodeFunctionData({
    abi: staticsBasketHolderRewardsAbi, functionName: "setBasketHolderThirdPartyClaimsAllowed", args: [allowed],
  });
}

/** Discover live wallet loans from the Diamond's indexed borrower events over a caller-selected block range. */
export async function discoverWalletLoanIds(
  client: PublicClient, diamond: Address, borrower: Address, fromBlock: bigint, toBlock: bigint,
) {
  if (fromBlock < 0n || toBlock < fromBlock) throw new Error("invalid loan discovery block range");
  const [originations, repayments, recoveries] = await Promise.all([
    client.getContractEvents({ address: diamond, abi: staticsWalletCreditAbi, eventName: "LoanOriginated",
      args: { borrower }, fromBlock, toBlock, strict: true }),
    client.getContractEvents({ address: diamond, abi: staticsWalletCreditAbi, eventName: "LoanRepaid",
      args: { borrower }, fromBlock, toBlock, strict: true }),
    client.getContractEvents({ address: diamond, abi: staticsWalletCreditAbi, eventName: "LoanRecovered",
      args: { borrower }, fromBlock, toBlock, strict: true }),
  ]);
  const closed = new Set([...repayments, ...recoveries].map((log) => log.args.loanId));
  return [...new Set(originations.map((log) => log.args.loanId))].filter((loanId) => !closed.has(loanId));
}

export const staticsPositionPortfolioAbi = parseAbi([
  "function positionPortfolioCounts(uint256 positionId) view returns ((uint256 globalRewardAssetCount,uint256 riskSeriesCount,uint256 morphoMarketCount) counts)",
  "function globalRewardAssetsOfPosition(uint256 positionId,uint256 cursor,uint256 limit) view returns (address[] assets,uint256 nextCursor)",
  "function riskSeriesIdsOfPosition(uint256 positionId,uint256 cursor,uint256 limit) view returns (uint256[] seriesIds,uint256 nextCursor)",
  "function morphoMarketIdsOfPosition(uint256 positionId,uint256 cursor,uint256 limit) view returns (bytes32[] marketIds,uint256 nextCursor)",
]);
