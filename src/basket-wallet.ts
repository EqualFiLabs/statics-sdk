import {
  decodeFunctionResult, encodeFunctionData, isAddress, parseAbi, parseAbiParameters, parseEventLogs, zeroAddress,
  type Address, type ContractFunctionReturnType, type Hex, type Log, type PublicClient,
} from "viem";
import { staticsBasketWalletBalanceAbi } from "./basket-conversion.js";
import { uint } from "./basket-conversion-shared.js";
import { MAX_BASKET_CONSTITUENTS, packBasketAmounts } from "./packed-basket-amounts.js";

const creditFeeAllocationError = "error InvalidBasketCreditFeeAllocation(uint16 basketHolderShareBps, uint16 staticsStakerShareBps)";

const creditLockEvent = "event WalletCreditLockChanged(uint256 indexed basketId,address indexed borrower,uint256 previousLockedShares,uint256 lockedShares,uint256 burnedShares)";

const drawTuple = "(uint256 basketId,bool increase,uint256 loanId,bytes gross,uint256 maxLockedShares,bytes maxReleasedBackingUsed)";
export const basketCreditDrawParameter = parseAbiParameters(`${drawTuple} draw`)[0];

export const staticsWalletCreditAbi = parseAbi([
  "function basketCreditFeeAllocation() view returns (uint16 basketHolderShareBps, uint16 staticsStakerShareBps)",
  "function setBasketCreditFeeAllocation(uint16 basketHolderShareBps, uint16 staticsStakerShareBps)",
  creditFeeAllocationError,
  "event BasketCreditFeeAllocationSet(uint16 previousBasketHolderShareBps, uint16 previousStaticsStakerShareBps, uint16 basketHolderShareBps, uint16 staticsStakerShareBps)",
  "event BasketCreditFeeDistributed(uint256 indexed loanId, uint256 indexed basketId, address indexed asset, uint8 kind, uint256 grossFee, uint256 basketHolderAmount, uint256 staticsStakerAmount, uint256 treasuryAmount)",
  `function borrow(${drawTuple} draw,address receiver) returns (uint256 loanId,uint256[] net)`,
  "function repay(uint256 loanId,bytes amounts)",
  "function offset(uint256 loanId,bytes amounts)",
  "function extend(uint256 loanId,bytes grossFees) returns (uint256[] received)",
  "function recover(uint256 loanId)",
  "function closeImpaired(uint256 loanId)",
  "function claimReleased(uint256 basketId,address asset,uint256 amount)",
  "function syncCreditLock(uint256 basketId,address borrower) returns (uint256 locked)",
  `function quoteBorrow(address borrower,${drawTuple} draw) view returns ((address[] assets,uint256[] gross,uint256[] fees,uint256[] net,uint256[] principals,uint40 maturity,uint256 creditIncrement,uint256 currentLockedShares,uint256 resultingLockedShares,uint256[] releasedBackingUsed,uint256 recoveryBurnShares,uint256 maxRecoveryBurnShares) result)`,
  "function quoteRecovery(uint256 loanId) view returns ((uint256 recoverableAt,uint256 impairmentMask,uint256 burnShares,uint256 resultingLockedShares,uint256 unlockedShares,address[] assets,uint256[] callerAmounts,uint256[] protocolAmounts,uint256[] freeBacking) result)",
  "function quoteExtension(uint256 loanId) view returns (address[] assets,uint256[] fees)",
  "function loan(uint256 loanId) view returns ((uint256 loanId,address borrower,uint256 basketId,uint40 maturity,address[] assets,uint256[] principals,uint256[] impairedPrincipals,uint256 recoverableAt) result)",
  "function walletCredit(uint256 basketId,address borrower) view returns ((uint256 recordedLockedShares,uint256 requiredLockedShares,uint256 spendableShares,uint256 creditIncrement,address[] assets,uint256[] principals,uint256[] requiredBacking,uint256[] entitlement,uint256[] committedBacking,uint256[] freeBacking,uint256[] frozenBacking) result)",
  "function requiredCreditLock(uint256 basketId,address borrower) view returns (uint256 locked)",
  "function outstandingPrincipal(uint256 basketId,address asset) view returns (uint256 activeGross)",
  "function recoveryGracePeriod() pure returns (uint256)",
  "event LoanDrawn(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address receiver,bool increase,uint40 maturity)",
  "event LoanPrincipalChanged(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address asset,uint256 previousPrincipal,uint256 principal)",
  "event LoanRepaid(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address payer)",
  "event LoanOffset(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address asset,uint256 amount)",
  "event LoanExtended(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,uint40 maturity)",
  "event LoanExtensionFeePaid(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address asset,uint256 requiredFee,uint256 receivedFee)",
  "event LoanRecovered(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address caller,uint256 burnedShares,uint256 unlockedShares)",
  "event LoanClosed(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId)",
  "event LoanImpairedPrincipalWrittenOff(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address asset,uint256 principal)",
  "event RecoveryPenaltyDistributed(uint256 indexed loanId,address indexed borrower,uint256 indexed basketId,address asset,uint256 callerAmount,uint256 callerReceived,uint256 protocolAmount)",
  creditLockEvent,
  "event ReleasedBackingChanged(uint256 indexed basketId,address indexed borrower,address indexed asset,uint256 previousEntitlement,uint256 entitlement,uint256 previousReserve,uint256 reserve)",
  "event ReleasedBackingClaimed(uint256 indexed basketId,address indexed borrower,address indexed asset,uint256 amount)",
  `function borrowAndProvideLiquidity(${drawTuple} draw,(address asset,int24 tickLower,int24 tickUpper,uint256 liquidity,uint256 amount0Max,uint256 amount1Max,uint256 deadline)[] pools,address lpRecipient) returns (uint256 loanId,uint256[] v4TokenIds)`,
  "event BorrowedLiquidityPositionMinted(uint256 indexed loanId, uint256 indexed basketId, address indexed asset, uint256 v4TokenId, address recipient, uint256 liquidity, uint256 spent0, uint256 spent1, uint256 refund0, uint256 refund1)",
  "event BorrowedLiquidityProvided(uint256 indexed loanId, address indexed borrower, uint256 indexed basketId, address lpRecipient, uint256 resultingLockedShares, uint256 basketSharesMinted, uint256[] v4TokenIds)",
]);

export const staticsLendingErrorAbi = parseAbi([
  creditFeeAllocationError,
  "error BasketNotFound(uint256 basketId)",
  "error LoanNotFound(uint256 loanId)",
  "error UnauthorizedBorrower(uint256 loanId,address caller)",
  "error InvalidReceiver()",
  "error InvalidBorrower()",
  "error CreditDisabled()",
  "error InvalidOpenLoanId(uint256 loanId)",
  "error LoanBasketMismatch(uint256 loanId,uint256 expectedBasketId,uint256 suppliedBasketId)",
  "error ZeroDraw()",
  "error ImpairedCreditAsset(address asset)",
  "error ZeroNetProceeds(address asset,uint256 gross)",
  "error LockLimitExceeded(uint256 required,uint256 maximum)",
  "error InsufficientCreditBalance(uint256 required,uint256 balance)",
  "error ReleasedBackingLimitExceeded(address asset,uint256 required,uint256 maximum)",
  "error BackingCapacityOverflow(address asset)",
  "error EmptyLoanPayment()",
  "error LoanPaymentExceedsPrincipal(address asset,uint256 amount,uint256 principal)",
  "error InexactLoanPayment(address asset,uint256 required,uint256 received)",
  "error InvalidLoanPaymentLength(uint256 expected,uint256 actual)",
  "error InexactCreditDebit(address asset,uint256 required,uint256 spent)",
  "error InexactCreditTransfer(address asset,uint256 required,uint256 received)",
  "error InvalidWalletLockChange(uint256 previous,uint256 locked,uint256 burned)",
  "error CreditImpairmentChanged(uint256 basketId)",
  "error LoanHasHealthyPrincipal(uint256 loanId)",
  "error ZeroReleasedBackingClaim()",
  "error InsufficientReleasedBacking(address asset,uint256 required,uint256 available)",
  "error BasketNotActive(uint256 basketId,uint8 status)",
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
    creditLockEvent,
    "error InsufficientSpendableBalance(address account,uint256 requested,uint256 available)",
    "error InvalidCreditLock(address account,uint256 lockedShares,uint256 burnedShares)",
  ]),
] as const;

export type WalletLoanView = ContractFunctionReturnType<typeof staticsWalletCreditAbi, "view", "loan">;
export type BorrowQuote = ContractFunctionReturnType<typeof staticsWalletCreditAbi, "view", "quoteBorrow">;
export type RecoveryQuote = ContractFunctionReturnType<typeof staticsWalletCreditAbi, "view", "quoteRecovery">;
export type WalletCreditView = ContractFunctionReturnType<typeof staticsWalletCreditAbi, "view", "walletCredit">;

export type BasketCreditAmount = Readonly<{ asset: Address; amount: bigint }>;

export type BasketCreditDrawSelection = Readonly<{
  basketId: bigint;
  gross: readonly BasketCreditAmount[];
} & ({ increase: false; loanId?: 0n } | { increase: true; loanId: bigint })>;

export type BasketCreditDraw = BasketCreditDrawSelection & Readonly<{
  /** Cap on the wallet's total resulting lock, in BasketToken atoms. */
  maxLockedShares: bigint;
  /** Per-asset caps in raw units. Omitted assets have zero authority. */
  maxReleasedBackingUsed?: readonly BasketCreditAmount[];
}>;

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

/** Return the selected amounts in immutable basket order, with zero for unselected assets. */
export function orderBasketCreditAmounts(
  assets: readonly Address[], entries: readonly BasketCreditAmount[],
): bigint[] {
  if (assets.length < 1 || assets.length > MAX_BASKET_CONSTITUENTS) throw new Error("invalid basket constituent count");
  const positions = new Map<string, number>();
  for (const [index, asset] of assets.entries()) {
    if (!isAddress(asset, { strict: false }) || asset.toLowerCase() === zeroAddress) {
      throw new Error(`invalid basket asset ${asset}`);
    }
    const key = asset.toLowerCase();
    if (positions.has(key)) throw new Error(`duplicate basket asset ${asset}`);
    positions.set(key, index);
  }

  const amounts = Array<bigint>(assets.length).fill(0n);
  const seen = new Set<number>();
  for (const { asset, amount } of entries) {
    const index = positions.get(asset.toLowerCase());
    if (index === undefined) throw new Error(`unknown basket asset ${asset}`);
    if (seen.has(index)) throw new Error(`duplicate basket asset ${asset}`);
    seen.add(index);
    uint(amount, "constituent amount");
    amounts[index] = amount;
  }
  return amounts;
}

export function packBasketCreditAmounts(assets: readonly Address[], entries: readonly BasketCreditAmount[]): Hex {
  const amounts = orderBasketCreditAmounts(assets, entries);
  if (amounts.every(amount => amount === 0n)) throw new Error("credit amounts must include a positive amount");
  return packBasketAmounts(amounts);
}

/** Encode the execution limits supplied by the borrower without deriving authority from a quote. */
export function packBasketCreditDraw(assets: readonly Address[], draw: BasketCreditDraw) {
  uint(draw.basketId, "basket ID");
  uint(draw.maxLockedShares, "maximum credit lock");
  const loanId = draw.increase ? draw.loanId : draw.loanId ?? 0n;
  uint(loanId, "loan ID");
  if (!draw.increase && loanId !== 0n) throw new Error("opening credit requires a zero loan ID");
  return {
    basketId: draw.basketId,
    increase: draw.increase,
    loanId,
    gross: packBasketCreditAmounts(assets, draw.gross),
    maxLockedShares: draw.maxLockedShares,
    maxReleasedBackingUsed: draw.maxReleasedBackingUsed?.length
      ? packBasketAmounts(orderBasketCreditAmounts(assets, draw.maxReleasedBackingUsed)) : "0x" as const,
  };
}

export function buildBorrowCall(assets: readonly Address[], draw: BasketCreditDraw, receiver: Address): Hex {
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "borrow", args: [packBasketCreditDraw(assets, draw), receiver],
  });
}

export function buildBorrowAndProvideLiquidityCall(
  assets: readonly Address[], draw: BasketCreditDraw, pools: readonly LiquidityParams[], lpRecipient: Address,
): Hex {
  if (pools.length !== assets.length) throw new Error("one pool per constituent is required");
  orderBasketCreditAmounts(assets, pools.map(({ asset }) => ({ asset, amount: 0n })));
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "borrowAndProvideLiquidity",
    args: [packBasketCreditDraw(assets, draw), pools, lpRecipient],
  });
}

export function buildRepayCall(loanId: bigint, assets: readonly Address[], amounts: readonly BasketCreditAmount[]): Hex {
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "repay", args: [loanId, packBasketCreditAmounts(assets, amounts)],
  });
}

export function buildOffsetCall(loanId: bigint, assets: readonly Address[], amounts: readonly BasketCreditAmount[]): Hex {
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "offset", args: [loanId, packBasketCreditAmounts(assets, amounts)],
  });
}

export function buildExtendCall(loanId: bigint, assets: readonly Address[], grossFees: readonly BasketCreditAmount[]): Hex {
  return encodeFunctionData({
    abi: staticsWalletCreditAbi, functionName: "extend",
    args: [loanId, packBasketAmounts(orderBasketCreditAmounts(assets, grossFees))],
  });
}

export function buildRecoverCall(loanId: bigint): Hex {
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "recover", args: [loanId] });
}

export function buildCloseImpairedCall(loanId: bigint): Hex {
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "closeImpaired", args: [loanId] });
}

export function buildClaimReleasedCall(basketId: bigint, asset: Address, amount: bigint): Hex {
  if (amount <= 0n) throw new Error("released backing claim must be positive");
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "claimReleased", args: [basketId, asset, amount] });
}

export function buildSyncCreditLockCall(basketId: bigint, borrower: Address): Hex {
  return encodeFunctionData({ abi: staticsWalletCreditAbi, functionName: "syncCreditLock", args: [basketId, borrower] });
}

/** Preview the total lock, per-asset backing use and proceeds at the specified block. */
export async function quoteBorrow(
  client: PublicClient, diamond: Address, borrower: Address, assets: readonly Address[], draw: BasketCreditDrawSelection,
  blockNumber?: bigint,
): Promise<BorrowQuote> {
  const packed = packBasketCreditDraw(assets, { ...draw, maxLockedShares: 0n, maxReleasedBackingUsed: undefined });
  const quote = await client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "quoteBorrow",
    args: [borrower, packed], blockNumber,
  });
  if (quote.assets.length !== assets.length ||
      quote.assets.some((asset, index) => asset.toLowerCase() !== assets[index].toLowerCase())) {
    throw new Error("borrow quote does not match basket constituent order");
  }
  return quote;
}

export function quoteRecovery(
  client: PublicClient, diamond: Address, loanId: bigint, blockNumber?: bigint,
): Promise<RecoveryQuote> {
  return client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "quoteRecovery", args: [loanId], blockNumber,
  });
}

export function quoteExtension(client: PublicClient, diamond: Address, loanId: bigint, blockNumber?: bigint) {
  return client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "quoteExtension", args: [loanId], blockNumber,
  });
}

export function readWalletCredit(
  client: PublicClient, diamond: Address, basketId: bigint, borrower: Address, blockNumber?: bigint,
): Promise<WalletCreditView> {
  return client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "walletCredit", args: [basketId, borrower], blockNumber,
  });
}

export function readWalletLoan(
  client: PublicClient, diamond: Address, loanId: bigint, blockNumber?: bigint,
): Promise<WalletLoanView> {
  return client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "loan", args: [loanId], blockNumber,
  });
}

export function readRequiredCreditLock(
  client: PublicClient, diamond: Address, basketId: bigint, borrower: Address, blockNumber?: bigint,
): Promise<bigint> {
  return client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "requiredCreditLock", args: [basketId, borrower], blockNumber,
  });
}

export function readOutstandingPrincipal(
  client: PublicClient, diamond: Address, basketId: bigint, asset: Address, blockNumber?: bigint,
): Promise<bigint> {
  return client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "outstandingPrincipal", args: [basketId, asset], blockNumber,
  });
}

export function readRecoveryGracePeriod(client: PublicClient, diamond: Address, blockNumber?: bigint): Promise<bigint> {
  return client.readContract({
    address: diamond, abi: staticsWalletCreditAbi, functionName: "recoveryGracePeriod", blockNumber,
  });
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
  const [draws, closures] = await Promise.all([
    client.getContractEvents({ address: diamond, abi: staticsWalletCreditAbi, eventName: "LoanDrawn",
      args: { borrower }, fromBlock, toBlock, strict: true }),
    client.getContractEvents({ address: diamond, abi: staticsWalletCreditAbi, eventName: "LoanClosed",
      args: { borrower }, fromBlock, toBlock, strict: true }),
  ]);
  const closed = new Set(closures.map((log) => log.args.loanId));
  return [...new Set(draws.filter((log) => !log.args.increase).map((log) => log.args.loanId))].filter((loanId) => !closed.has(loanId));
}

export const staticsPositionPortfolioAbi = parseAbi([
  "function positionPortfolioCounts(uint256 positionId) view returns ((uint256 globalRewardAssetCount,uint256 riskSeriesCount,uint256 morphoMarketCount) counts)",
  "function globalRewardAssetsOfPosition(uint256 positionId,uint256 cursor,uint256 limit) view returns (address[] assets,uint256 nextCursor)",
  "function riskSeriesIdsOfPosition(uint256 positionId,uint256 cursor,uint256 limit) view returns (uint256[] seriesIds,uint256 nextCursor)",
  "function morphoMarketIdsOfPosition(uint256 positionId,uint256 cursor,uint256 limit) view returns (bytes32[] marketIds,uint256 nextCursor)",
]);
