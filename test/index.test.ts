import {
  decodeAbiParameters,
  decodeErrorResult,
  decodeEventLog,
  decodeFunctionData,
  decodeFunctionResult,
  encodeAbiParameters,
  encodeErrorResult,
  encodeEventTopics,
  encodeFunctionData,
  encodeFunctionResult,
  getAbiItem,
  hashTypedData,
  keccak256,
  parseAbiParameters,
} from "viem";
import { describe, expect, it, vi } from "vitest";
import {
  allowsExposureIncrease,
  BasketStatus,
  DollarRecoveryClaimMode,
  buildAccrueGenesisLaunchRewardsCall,
  buildAccrueGenesisRewardsCall,
  buildBorrowAndProvideLiquidityCall,
  buildBorrowCall,
  buildFlashLoanAssetCall,
  buildFlashLoanCall,
  buildMaxFlashLoanCall,
  buildQuoteFlashLoanAssetCall,
  buildQuoteFlashLoanCall,
  buildClearProtocolPoolFeeRateCall,
  buildClaimRewardsCall,
  buildClaimBasketHolderRewardCall,
  buildClaimGenesisLaunchRewardsCall,
  buildClaimAllGenesisLaunchRewardsCall,
  buildClaimAllGenesisLaunchTreasuryRewardsCall,
  buildClaimAllGenesisRewardsCall,
  buildClaimAllGenesisTreasuryRewardsCall,
  buildClaimGenesisRewardsCall,
  buildClaimGenesisOwnerRewardsCall,
  buildClaimGenesisTreasuryRewardsCall,
  buildClaimOwnerGenesisLaunchRewardsCall,
  buildCreateAndStakeCall,
  buildCreatePositionCall,
  buildCreateBasketTransaction,
  buildBuyGenesisTransaction,
  buildDonateGenesisReserveTransaction,
  buildDecommissionBasketCall,
  buildDepositETHTransaction,
  buildDollarCoreRecombineCall,
  buildErc20PermitTypedData,
  buildMintPeggedAndRecombineCall,
  buildMintPeggedAndRecombineWithPermitCall,
  buildMintPeggedCall,
  buildMintPeggedWithPermitCall,
  buildMintV4PositionCall,
  buildQuoteMintPeggedAndRecombineCall,
  buildRegisterGenesisCall,
  buildRegisterGenesisRewardsCall,
  buildOptInRewardAssetsCall,
  buildOptOutRewardAssetsCall,
  buildPermit2ApproveCall,
  buildPermit2PermitTypedData,
  buildQuoteV4ExactInputSingleCall,
  buildApproveV4PositionCall,
  buildRedeemPeggedCall,
  buildRedeemGenesisCall,
  buildReleaseTreasuryGenesisCall,
  buildReleaseTreasuryStaticsCall,
  buildSweepTreasuryStaticsSurplusCall,
  buildRedeemPeggedWithPermitCall,
  buildRecoverCall,
  buildRepayCall,
  buildExtendCall,
  buildSetTreasuryWithdrawalRecipientCall,
  buildSetGenesisRewardShareBpsCall,
  buildSetPositionCreationFeeCall,
  buildSetSingleAssetFlashFeeBpsCall,
  buildSettlePublicSwapRewardsCall,
  buildActivateGenesisCall,
  buildCheckpointRewardAssetsCall,
  buildClaimCreatorRevenueCall,
  buildDistributePartnerRevenueCall,
  buildLinkGenesisCall,
  buildUnlinkGenesisCall,
  buildBorrowMorphoUsdCall,
  buildClaimMorphoSyncBountiesCall,
  buildDeployMorphoCollateralCall,
  buildMorphoSupplyCall,
  buildMorphoWithdrawCall,
  buildRecallMorphoCollateralCall,
  buildRecoverMorphoAccountTokenCall,
  buildRepayMorphoUsdCall,
  buildSyncMorphoCall,
  buildWithdrawUntrackedMorphoCollateralCall,
  buildQuotePoolCall,
  buildCreatePoolTransaction,
  buildInvalidatePoolCreationNonceCall,
  buildSetPoolCreationFeeCall,
  buildSetProtocolPoolFeeRateCall,
  buildSetDefaultProtocolPoolFeeRateCall,
  buildSetBasketFeeAllocationCall,
  buildSetGeneralFeeAllocationCall,
  buildBeginGeneralPoolDecommissionCall,
  buildFinalizeGeneralPoolDecommissionCall,
  buildSetProtocolPoolMaintenanceConfigCall,
  buildSettleProtocolPoolRevenueCall,
  buildActivateProtocolPoolPolTransaction,
  buildSetProtocolPoolPolShareCall,
  buildSettleProtocolPoolPolCall,
  buildCreatePoolAuthorizationTypedData,
  buildPermissionedPoolCreationTypedData,
  buildPermissionedPoolTermsTypedData,
  buildPermissionedControllerReplacementTypedData,
  computeCreatePoolAuthorizationDigest,
  computePermissionedEconomicsHash,
  computePermissionedPoolCreationDigest,
  computePermissionedPoolTermsDigest,
  computePermissionedControllerReplacementDigest,
  quoteProtocolPool,
  quotePermissionedProtocolPool,
  defaultPermissionedGeneralEconomics,
  buildQuotePermissionedPoolCall,
  buildCreatePermissionedPoolCall,
  buildInvalidatePermissionedAuthorizationNonceCall,
  buildApplyPermissionedPoolTermsCall,
  buildReplacePermissionedPoolControllerCall,
  buildInvalidatePermissionedConfigurationNonceCall,
  buildDecommissionPermissionedPoolCall,
  buildSetPermissionedTrustedPeripheryCall,
  buildAddRewardRestrictionCall,
  buildRemoveRewardRestrictionCall,
  sortPoolCurrencies,
  normalizeSqrtPriceBPerAX96,
  buildProtocolPoolKey,
  computePoolId,
  ProtocolPoolKind,
  MIN_SQRT_PRICE,
  MAX_SQRT_PRICE,
  buildReplaceLiquidityManagerCall,
  buildTestnetFaucetClaimCall,
  buildClaimPeggedProtocolRevenueCall,
  buildClaimReturnedRiskCall,
  buildPreviewExpiredRiskRecoveryCall,
  buildPreviewReturnedRiskClaimCall,
  buildReclaimReturnedRiskSharesCall,
  buildRecoverExpiredRiskCall,
  buildRecombineToWETHCall,
  buildRecombineToWETHWithPermitCall,
  buildRecombineToETHWithPermitCall,
  buildReturnRiskSharesCall,
  buildV4ExactInputSingleSwap,
  decodePositionInfo,
  cumulativeGenesisActivationCost,
  DOPPLER_OWNER_FEE_SHARE,
  dopplerERC20V1VestingAbi,
  DOPPLER_GENESIS_FIXTURE,
  effectiveCanonicalFees,
  encodeSqrtPriceBPerAX96,
  encodeSqrtPriceAssetPerBasketX96,
  getSqrtPriceAtTick,
  getDopplerGenesisModules,
  pendingLpFees,
  maximumLiquidityForAmounts,
  morphoBlueAbi,
  morphoBorrowAssets,
  morphoSupplyAssets,
  planMintUnderlyingRoutes,
  positionSalt,
  LOAN_RECOVERY_GRACE_PERIOD,
  GENESIS_COLLECTION_SIZE,
  GENESIS_FULL_BACKING,
  GENESIS_SUPPLY_RESIDUAL,
  GENESIS_VAULT_PRICE,
  GENESIS_RESERVE_DENOMINATOR,
  GENESIS_RESERVE_BUY_IN_DENOMINATOR,
  GENESIS_DEFAULT_NATIVE_ACQUISITION_FEE,
  GENESIS_MAX_NATIVE_ACQUISITION_FEE,
  TREASURY_GENESIS_BACKING,
  TREASURY_GENESIS_COUNT,
  TREASURY_GENESIS_FIRST_ID,
  TREASURY_GENESIS_LAST_ID,
  TREASURY_GENESIS_RELEASE_BATCH_CAP,
  TREASURY_STATICS_VESTING_PRINCIPAL,
  TREASURY_VESTING_DURATION,
  POSITION_PORTFOLIO_MAX_PAGE_SIZE,
  Q128,
  Q96,
  quoteBorrow,
  quoteBorrowAndProvideLiquidity,
  quoteRecovery,
  quoteExtension,
  quoteExactInputHookFee,
  quoteExactOutputHookFee,
  quoteMint,
  quoteMorphoHealth,
  quoteRangeAmounts,
  quoteRedeem,
  robinhoodChain,
  selectFeeShares,
  splitSwapFee,
  staticsAbi,
  genesisActivationRegistryAbi,
  genesisLaunchDistributorAbi,
  staticsGenesisVaultAbi,
  staticsTreasuryVestingAbi,
  STATICS_DOPPLER_INVENTORY,
  STATICS_FEE_RECEIVER_SHARE,
  STATICS_MAX_SUPPLY,
  STATICS_TREASURY_ALLOCATION,
  staticsBasketErrorAbi,
  staticsBasketWalletTokenAbi,
  staticsDollarCoreAbi,
  staticsDollarErrorAbi,
  staticsDollarPeripheryAbi,
  staticsDollarPeripheryErrorAbi,
  staticsDollarRiskTokenAbi,
  staticsDollarTokenAbi,
  staticsLendingErrorAbi,
  staticsMorphoErrorAbi,
  staticsLiquidityManagerAbi,
  staticsPositionErrorAbi,
  staticsPositionPortfolioAbi,
  staticsPositionPortfolioErrorAbi,
  staticsProtocolPoolErrorAbi,
  staticsRewardsErrorAbi,
  staticsSwapFeeHookAbi,
  staticsPermissionedSwapFeeHookAbi,
  staticsPermissionedRouterAbi,
  staticsPermissionedPositionManagerAbi,
  permissionedPositionClaimsAbi,
  defaultVenueControllerAbi,
  staticsGenesisAbi,
  staticsGenesisErrorAbi,
  staticsFlashAssetBorrowerAbi,
  staticsProtocolRevenueErrorAbi,
  staticsTokenAbi,
  staticsTestnetFaucetAbi,
  staticsTokenErrorAbi,
  permit2AllowanceAbi,
  universalRouterAbi,
  v4QuoterAbi,
  v4PoolId,
  v4PositionManagerReadAbi,
  type BasketSnapshot,
  type Permit2PermitSingle,
  type PermitSignature,
  type PositionPortfolioCounts,
  type UnderlyingLiquidityAdapter,
  STATICS_FLASH_ASSET_CALLBACK_SUCCESS,
  STATICS_FLASH_CALLBACK_SUCCESS,
} from "../src/index.js";

const assetA = "0x0000000000000000000000000000000000000001";
const assetB = "0x0000000000000000000000000000000000000002";
const basketToken = "0x0000000000000000000000000000000000000003";
const sourceToken = "0x0000000000000000000000000000000000000004";
const receiver = "0x0000000000000000000000000000000000000005";

// Encodes an event's topics and data from `staticsAbi`, then decodes the log back. This proves the
// event signature and indexed/non-indexed layout in the SDK matches the on-chain event.
function encodeEventArgs(eventName: string, args: Record<string, unknown>) {
  const item = getAbiItem({ abi: staticsAbi, name: eventName }) as {
    inputs: readonly { name?: string; type: string; indexed?: boolean }[];
  };
  const topics = encodeEventTopics({ abi: staticsAbi, eventName, args } as never);
  const dataInputs = item.inputs.filter((input) => !input.indexed);
  const data = dataInputs.length === 0
    ? "0x"
    : encodeAbiParameters(
      dataInputs.map((input) => ({ name: input.name, type: input.type })),
      dataInputs.map((input) => args[input.name as string]),
    );
  return decodeEventLog({ abi: staticsAbi, topics: topics as [`0x${string}`, ...`0x${string}`[]], data });
}

const snapshot: BasketSnapshot = {
  basketId: 0n,
  basketToken,
  status: BasketStatus.Active,
  totalSupply: 10n * 10n ** 18n,
  mintFeeTiers: [
    { minActionShares: 0n, feeShares: 5n * 10n ** 16n },
    { minActionShares: 1_000n * 10n ** 18n, feeShares: 10n ** 16n },
  ],
  redemptionFeeTiers: [{ minActionShares: 0n, feeShares: 5n * 10n ** 16n }],
  originationFeeBps: 100n,
  extensionFeeBps: 25n,
  ltvBps: 9_500n,
  recoveryPenaltyBps: 500n,
  constituents: [
    { asset: assetA, bundleAmount: 2n * 10n ** 18n, vaultBalance: 20n * 10n ** 18n },
    { asset: assetB, bundleAmount: 5n * 10n ** 18n, vaultBalance: 50n * 10n ** 18n },
  ],
};

describe("standalone Statics Genesis", () => {
  it("conserves the fixed token and paired Genesis supplies", () => {
    expect(STATICS_TREASURY_ALLOCATION + STATICS_DOPPLER_INVENTORY).toBe(STATICS_MAX_SUPPLY);
    expect(GENESIS_VAULT_PRICE).toBe(180_000n * 10n ** 18n);
    expect(GENESIS_FULL_BACKING).toBe(GENESIS_COLLECTION_SIZE * GENESIS_VAULT_PRICE);
    // 5,555 * 180,000 = 999,900,000 STATICS backing; the remaining 100,000 STATICS are unpaired
    // supply available for the public Doppler market and treasury, not a Genesis backing residual.
    expect(GENESIS_SUPPLY_RESIDUAL).toBe(STATICS_MAX_SUPPLY - GENESIS_FULL_BACKING);
    expect(GENESIS_SUPPLY_RESIDUAL).toBe(100_000n * 10n ** 18n);
  });

  it("exports the four-curve nonproduction Doppler fixture", () => {
    expect(DOPPLER_GENESIS_FIXTURE.productionApproved).toBe(false);
    expect(DOPPLER_GENESIS_FIXTURE.curves).toHaveLength(4);
    expect(DOPPLER_GENESIS_FIXTURE.curves.reduce((sum, curve) => sum + curve.shareWad, 0n)).toBe(10n ** 18n);
    expect(DOPPLER_GENESIS_FIXTURE.curves.reduce((sum, curve) => sum + curve.staticsAmount, 0n)).toBe(
      STATICS_DOPPLER_INVENTORY,
    );
    expect(DOPPLER_GENESIS_FIXTURE.curves.reduce((sum, curve) => sum + curve.numPositions, 0)).toBe(44);
  });

  it("selects only explicitly supported Doppler module sets", () => {
    expect(DOPPLER_OWNER_FEE_SHARE + STATICS_FEE_RECEIVER_SHARE).toBe(10n ** 18n);
    expect(STATICS_FEE_RECEIVER_SHARE).toBe(950_000_000_000_000_000n);
    expect(getDopplerGenesisModules(4_663).airlock.toLowerCase()).toBe(
      "0xeb7c034704ef8dcd2d32324c1545f62fb4ad0862",
    );
    expect(getDopplerGenesisModules(84_532).poolInitializer.toLowerCase()).toBe(
      "0xbdf938149ac6a781f94faa0ed45e6a0e984c6544",
    );
    expect(() => getDopplerGenesisModules(1)).toThrow("unsupported Doppler Genesis chain");
  });

  it("builds vault acquisition, donation, and redemption transactions", () => {
    const purchase = buildBuyGenesisTransaction(42n, receiver, 3_000_000_000_000_000n);
    expect(purchase.value).toBe(3_000_000_000_000_000n);
    expect(decodeFunctionData({ abi: staticsGenesisVaultAbi, data: purchase.data })).toEqual({
      functionName: "buyGenesis",
      args: [42n, receiver],
    });
    expect(decodeFunctionData({ abi: staticsGenesisVaultAbi, data: buildRedeemGenesisCall(42n, receiver) })).toEqual({
      functionName: "redeemGenesis",
      args: [42n, receiver],
    });
    const donation = buildDonateGenesisReserveTransaction(5n * 10n ** 17n);
    expect(donation.value).toBe(5n * 10n ** 17n);
    expect(decodeFunctionData({ abi: staticsGenesisVaultAbi, data: donation.data })).toEqual({
      functionName: "donate",
      args: undefined,
    });
    expect(() => buildBuyGenesisTransaction(42n, receiver, -1n)).toThrow("cannot be negative");
    expect(() => buildDonateGenesisReserveTransaction(0n)).toThrow("must be positive");
  });

  it("exposes the fixed reserve economics constants and activation bindings", () => {
    expect(GENESIS_RESERVE_DENOMINATOR).toBe(GENESIS_COLLECTION_SIZE);
    expect(GENESIS_RESERVE_BUY_IN_DENOMINATOR).toBe(GENESIS_COLLECTION_SIZE - 1n);
    expect(GENESIS_RESERVE_DENOMINATOR).toBe(5_555n);
    expect(GENESIS_RESERVE_BUY_IN_DENOMINATOR).toBe(5_554n);
    expect(GENESIS_DEFAULT_NATIVE_ACQUISITION_FEE).toBe(3n * 10n ** 15n);
    expect(GENESIS_MAX_NATIVE_ACQUISITION_FEE).toBe(10n * 10n ** 15n);
    expect(getAbiItem({ abi: genesisActivationRegistryAbi, name: "statics" })).toBeDefined();
    expect(getAbiItem({ abi: genesisActivationRegistryAbi, name: "treasury" })).toBeDefined();
  });

  it("exports the treasury Genesis backing and immutable vesting constants", () => {
    expect(TREASURY_GENESIS_COUNT).toBe(555n);
    expect(TREASURY_GENESIS_FIRST_ID).toBe(5_001n);
    expect(TREASURY_GENESIS_LAST_ID).toBe(5_555n);
    expect(TREASURY_GENESIS_LAST_ID - TREASURY_GENESIS_FIRST_ID + 1n).toBe(TREASURY_GENESIS_COUNT);
    expect(TREASURY_GENESIS_BACKING).toBe(TREASURY_GENESIS_COUNT * GENESIS_VAULT_PRICE);
    expect(TREASURY_GENESIS_BACKING + TREASURY_STATICS_VESTING_PRINCIPAL).toBe(
      STATICS_TREASURY_ALLOCATION,
    );
    expect(TREASURY_VESTING_DURATION).toBe(60n * 24n * 60n * 60n);
    expect(TREASURY_GENESIS_RELEASE_BATCH_CAP).toBe(50n);
    expect(getAbiItem({ abi: staticsGenesisAbi, name: "treasuryVesting" })).toBeDefined();
    expect(getAbiItem({ abi: staticsGenesisVaultAbi, name: "tokenBacking" })).toBeDefined();
    const vaultAccounting = getAbiItem({ abi: staticsGenesisVaultAbi, name: "vaultAccounting" });
    expect(vaultAccounting).toMatchObject({
      outputs: [{
        components: expect.arrayContaining([
          { name: "grossBacking", type: "uint256" },
          { name: "outstandingGenesisCredit", type: "uint256" },
        ]),
      }],
    });
    expect(getAbiItem({ abi: staticsTreasuryVestingAbi, name: "vestingComplete" })).toBeDefined();
    expect(getAbiItem({ abi: staticsTreasuryVestingAbi, name: "GenesisReleased" })).toBeDefined();
    expect(getAbiItem({ abi: staticsTreasuryVestingAbi, name: "StaticsSurplusSwept" })).toBeDefined();
    expect(getAbiItem({ abi: dopplerERC20V1VestingAbi, name: "releaseFor" })).toBeDefined();
  });

  it("builds permissionless treasury releases and recipient recovery", () => {
    expect(decodeFunctionData({
      abi: dopplerERC20V1VestingAbi,
      data: buildReleaseTreasuryStaticsCall(receiver),
    })).toEqual({ functionName: "releaseFor", args: [receiver, 0n, 0n] });
    expect(decodeFunctionData({
      abi: staticsTreasuryVestingAbi,
      data: buildSweepTreasuryStaticsSurplusCall(),
    })).toEqual({ functionName: "sweepStaticsSurplus", args: undefined });
    expect(decodeFunctionData({
      abi: staticsTreasuryVestingAbi,
      data: buildReleaseTreasuryGenesisCall(75n),
    })).toEqual({ functionName: "releaseGenesis", args: [75n] });
    expect(decodeFunctionData({
      abi: staticsTreasuryVestingAbi,
      data: buildSetTreasuryWithdrawalRecipientCall(receiver),
    })).toEqual({ functionName: "setWithdrawalRecipient", args: [receiver] });
    expect(() => buildReleaseTreasuryGenesisCall(0n)).toThrow("must be positive");
  });

  it("builds activation, registration, accrual, and launch claim calls", () => {
    expect(decodeFunctionData({ abi: genesisActivationRegistryAbi, data: buildActivateGenesisCall(42n, 3) })).toEqual({
      functionName: "activate",
      args: [42n, 3],
    });
    expect(decodeFunctionData({ abi: genesisLaunchDistributorAbi, data: buildRegisterGenesisCall(42n) })).toEqual({
      functionName: "registerGenesis",
      args: [42n],
    });
    expect(decodeFunctionData({ abi: genesisLaunchDistributorAbi, data: buildAccrueGenesisLaunchRewardsCall() })).toEqual({
      functionName: "accrue",
      args: undefined,
    });
    expect(decodeFunctionData({
      abi: genesisLaunchDistributorAbi,
      data: buildClaimGenesisLaunchRewardsCall(42n, assetA, receiver),
    })).toEqual({ functionName: "claimGenesis", args: [42n, assetA, receiver] });
    expect(decodeFunctionData({
      abi: genesisLaunchDistributorAbi,
      data: buildClaimOwnerGenesisLaunchRewardsCall(assetA, receiver),
    })).toEqual({ functionName: "claimOwnerRewards", args: [assetA, receiver] });
    expect(decodeFunctionData({
      abi: genesisLaunchDistributorAbi,
      data: buildClaimAllGenesisLaunchRewardsCall([41n, 42n], receiver),
    })).toEqual({ functionName: "claimAllGenesisRewards", args: [[41n, 42n], receiver] });
    expect(decodeFunctionData({
      abi: genesisLaunchDistributorAbi,
      data: buildClaimAllGenesisLaunchTreasuryRewardsCall(receiver),
    })).toEqual({ functionName: "claimAllGenesisTreasuryRewards", args: [receiver] });
  });

  it("sums sequential activation costs", () => {
    const costs = [0n, 10_000n, 20_000n, 30_000n, 40_000n];
    expect(cumulativeGenesisActivationCost(costs, 0, 4)).toBe(100_000n);
    expect(cumulativeGenesisActivationCost(costs, 2, 4)).toBe(70_000n);
    expect(() => cumulativeGenesisActivationCost(costs, 3, 3)).toThrow("above the current tier");
    expect(() => cumulativeGenesisActivationCost([0n, 1n], 0, 2)).toThrow("missing or invalid");
  });
});

describe("Statics static basket quotes", () => {
  it("splits fees across four configurable shares with the fixed creator carve and fallback routes", () => {
    const configuration = {
      inputFeePips: 25n,
      outputFeePips: 25n,
      polShareBps: 1_500n,
      basketStakerShareBps: 3_000n,
      staticsStakerShareBps: 3_000n,
      treasuryShareBps: 2_000n,
    };
    expect(splitSwapFee(101n, configuration, true, true)).toEqual({
      polAmount: 15n,
      basketStakerAmount: 30n,
      staticsStakerAmount: 30n,
      creatorAmount: 5n,
      treasuryAmount: 21n,
    });
    expect(splitSwapFee(101n, configuration, false, true)).toEqual({
      polAmount: 15n,
      basketStakerAmount: 0n,
      staticsStakerAmount: 30n,
      creatorAmount: 5n,
      treasuryAmount: 51n,
    });
    expect(splitSwapFee(101n, configuration, true, false)).toEqual({
      polAmount: 15n,
      basketStakerAmount: 30n,
      staticsStakerAmount: 0n,
      creatorAmount: 5n,
      treasuryAmount: 51n,
    });
  });

  it("routes an unavailable holder share to treasury when the effective POL share is zero", () => {
    const configuration = {
      inputFeePips: 25n,
      outputFeePips: 25n,
      polShareBps: 0n,
      basketStakerShareBps: 3_000n,
      staticsStakerShareBps: 3_000n,
      treasuryShareBps: 3_500n,
    };
    expect(splitSwapFee(101n, configuration, false, true)).toEqual({
      polAmount: 0n,
      basketStakerAmount: 0n,
      staticsStakerAmount: 30n,
      creatorAmount: 5n,
      treasuryAmount: 66n,
    });
    expect(splitSwapFee(101n, configuration, false, false)).toEqual({
      polAmount: 0n,
      basketStakerAmount: 0n,
      staticsStakerAmount: 0n,
      creatorAmount: 5n,
      treasuryAmount: 96n,
    });
  });

  it("rejects swap fee splits whose configurable shares do not total 9500 BPS", () => {
    expect(() => splitSwapFee(100n, {
      inputFeePips: 25n,
      outputFeePips: 25n,
      polShareBps: 1_500n,
      basketStakerShareBps: 3_000n,
      staticsStakerShareBps: 3_000n,
      treasuryShareBps: 1_999n,
    }, true, true)).toThrow("invalid swap fee split");
    expect(() => splitSwapFee(100n, {
      inputFeePips: 25n,
      outputFeePips: 25n,
      polShareBps: -1_000n,
      basketStakerShareBps: 500n,
      staticsStakerShareBps: 500n,
      treasuryShareBps: 9_500n,
    }, true, true)).toThrow("invalid swap fee split");
  });

  it("uses the greatest qualifying threshold for a flat fee", () => {
    expect(selectFeeShares(snapshot.mintFeeTiers, 1n)).toBe(5n * 10n ** 16n);
    expect(selectFeeShares(snapshot.mintFeeTiers, 1_000n * 10n ** 18n)).toBe(10n ** 16n);
  });

  it("quotes static backing plus the selected mint fee without historical buy-in", () => {
    const quote = quoteMint(snapshot, 10n * 10n ** 18n);
    expect(quote[0]?.baseAmount).toBe(20n * 10n ** 18n);
    expect(quote[0]?.feeAmount).toBe(10n ** 17n);
    expect(quote[0]?.amountIn).toBe(20_100_000_000_000_000_000n);
  });

  it("quotes static backing less the selected redemption fee", () => {
    const quote = quoteRedeem(snapshot, snapshot.totalSupply);
    expect(quote[0]?.baseAmount).toBe(20n * 10n ** 18n);
    expect(quote[0]?.feeAmount).toBe(10n ** 17n);
    expect(quote[0]?.amountOut).toBe(19_900_000_000_000_000_000n);
  });

  it("applies origination fees and the basket LTV to proportional principal", () => {
    const quote = quoteBorrow(snapshot, 5n * 10n ** 18n);
    expect(quote.feeShares).toBe(5n * 10n ** 16n);
    expect(quote.collateralShares).toBe(4_950_000_000_000_000_000n);
    expect(quote.debtShares).toBe(4_702_500_000_000_000_000n);
    expect(quote.penaltyShares).toBe(235_125_000_000_000_000n);
    expect(quote.principals[0]?.amount).toBe(9_405_000_000_000_000_000n);
  });

  it("quotes proportional recovery and unlocks collateral beyond debt plus penalty", () => {
    const borrow = quoteBorrow(snapshot, 5n * 10n ** 18n);
    const recovery = quoteRecovery(snapshot, {
      borrower: receiver,
      basketId: snapshot.basketId,
      collateralShares: borrow.collateralShares,
      feeShares: borrow.feeShares,
      debtShares: borrow.debtShares,
      penaltyShares: borrow.penaltyShares,
      maturity: 10_000n,
      assets: borrow.principals.map(({ asset }) => asset),
      principals: borrow.principals.map(({ amount }) => amount),
    });
    expect(recovery.recoverableAt).toBe(13_600n);
    expect(recovery.burnShares).toBe(4_937_625_000_000_000_000n);
    expect(recovery.unlockedShares).toBe(12_375_000_000_000_000n);
    expect(recovery.callerAmounts[0]).toBe(94_050_000_000_000_000n);
    expect(recovery.protocolAmounts[0]).toBe(376_200_000_000_000_000n);
  });

  it("quotes extension fees from stored underlying principals", () => {
    const principals = quoteBorrow(snapshot, 5n * 10n ** 18n).principals;
    const fees = quoteExtension(snapshot, principals);
    expect(fees[0]).toEqual({ asset: assetA, amount: 23_512_500_000_000_000n });
    expect(fees[1]).toEqual({ asset: assetB, amount: 58_781_250_000_000_000n });
  });

  it("routes only constituent tokens during mint preparation", async () => {
    const quote = quoteMint(snapshot, 1n * 10n ** 18n);
    const quoteExactOutput = vi.fn(async () => ({
      maxAmountIn: 123n,
      execution: { target: sourceToken, calldata: "0x" as const, value: 0n },
    }));
    const adapter: UnderlyingLiquidityAdapter = {
      quoteExactOutput,
      quoteExactInput: vi.fn(),
    };

    const routes = await planMintUnderlyingRoutes(sourceToken, quote, adapter);
    expect(routes).toHaveLength(2);
    expect(quoteExactOutput).toHaveBeenCalledTimes(2);
    expect(quoteExactOutput).not.toHaveBeenCalledWith(expect.objectContaining({ tokenOut: basketToken }));
  });

  it("quotes exact-input and exact-output bilateral fees with native LP fees", () => {
    expect(effectiveCanonicalFees(50n, 25n, 25n)).toEqual({ lpFeePips: 50n, inputFeePips: 25n, outputFeePips: 25n });
    expect(quoteExactInputHookFee(1n, 1n)).toBe(1n);
    expect(quoteExactInputHookFee(1_000_001n, 1n)).toBe(2n);
    expect(quoteExactOutputHookFee(10_000n, 100n)).toBe(2n);
    expect(effectiveCanonicalFees(3_000n, 25n, 25n)).toEqual({
      lpFeePips: 3_000n,
      inputFeePips: 25n,
      outputFeePips: 25n,
    });
    expect(effectiveCanonicalFees(3_001n, 25n, 25n).lpFeePips).toBe(3_001n);
    expect(() => effectiveCanonicalFees(1_000_000n, 25n, 25n))
      .toThrow("native LP fee outside protocol bounds");
  });

  it("encodes permissionless protocol pool creation, administration and generic manager calls", () => {
    const poolId = `0x${"11".repeat(32)}` as const;
    const manager = "0x0000000000000000000000000000000000000006";
    const feeRate = { inputFeePips: 40n, outputFeePips: 60n };
    const createParams = {
      tokenA: assetA,
      tokenB: assetB,
      lpFee: 500,
      tickSpacing: 60,
      sqrtPriceBPerAX96: encodeSqrtPriceBPerAX96(1n, 1n),
      initialFeeRate: feeRate,
      creator: receiver,
      activateManagedPol: true,
      nonce: 7n,
      deadline: 7_200n,
    };
    expect(createParams.sqrtPriceBPerAX96).toBe(Q96);
    expect(decodeFunctionData({ abi: staticsAbi, data: buildQuotePoolCall(createParams) }).functionName)
      .toBe("quotePool");
    const createTransaction = buildCreatePoolTransaction(createParams, 1_000n, "0xabcd");
    expect(createTransaction.value).toBe(1_000n);
    const createData = decodeFunctionData({
      abi: staticsAbi,
      data: createTransaction.data,
    });
    expect(createData.functionName).toBe("createPool");
    expect(createData.args?.[0]).toMatchObject({
      initialFeeRate: { inputFeePips: 40, outputFeePips: 60 },
    });
    expect(createData.args?.[1]).toBe("0xabcd");
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildCreatePoolTransaction(createParams, 0n).data,
    }).args?.[1]).toBe("0x");

    expect(() => buildCreatePoolTransaction({ ...createParams, lpFee: 1_000_000 }, 0n))
      .toThrow("native LP fee outside protocol bounds");
    expect(() => buildCreatePoolTransaction({ ...createParams, tickSpacing: 0 }, 0n))
      .toThrow("tick spacing outside protocol bounds");
    expect(() => buildCreatePoolTransaction({ ...createParams, tickSpacing: 32_768 }, 0n))
      .toThrow("tick spacing outside protocol bounds");
    expect(() => buildCreatePoolTransaction({
      ...createParams,
      initialFeeRate: { inputFeePips: 10_000n, outputFeePips: 10_001n },
    }, 0n)).toThrow("combined pool fee rate exceeds 20000 pips");
    expect(() => buildCreatePoolTransaction({
      ...createParams,
      initialFeeRate: { inputFeePips: 9n, outputFeePips: 10n },
    }, 0n)).toThrow("creator hook fee must be at least 10 pips per leg");
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildCreatePoolTransaction({
        ...createParams,
        initialFeeRate: { inputFeePips: 10n, outputFeePips: 10n },
      }, 0n).data,
    }).functionName).toBe("createPool");
    expect(() => buildCreatePoolTransaction(createParams, -1n)).toThrow("totalNativeFee exceeds uint256");

    expect(decodeFunctionData({ abi: staticsAbi, data: buildInvalidatePoolCreationNonceCall(9n) }))
      .toEqual({ functionName: "invalidatePoolCreationNonce", args: [9n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetPoolCreationFeeCall(1_000n) }))
      .toEqual({ functionName: "setPoolCreationFee", args: [1_000n] });

    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetProtocolPoolFeeRateCall(poolId, feeRate) }))
      .toEqual({ functionName: "setProtocolPoolFeeRate", args: [poolId, { inputFeePips: 40, outputFeePips: 60 }] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetDefaultProtocolPoolFeeRateCall(feeRate) }))
      .toEqual({ functionName: "setDefaultProtocolPoolFeeRate", args: [{ inputFeePips: 40, outputFeePips: 60 }] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClearProtocolPoolFeeRateCall(poolId) }))
      .toEqual({ functionName: "clearProtocolPoolFeeRate", args: [poolId] });
    expect(() => buildSetProtocolPoolFeeRateCall(poolId, { inputFeePips: 15_000n, outputFeePips: 6_000n }))
      .toThrow("combined pool fee rate exceeds 20000 pips");

    const basketAllocation = {
      polShareBps: 1_500n,
      basketStakerShareBps: 3_000n,
      staticsStakerShareBps: 3_000n,
      treasuryShareBps: 2_000n,
    };
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetBasketFeeAllocationCall(basketAllocation) }))
      .toEqual({
        functionName: "setBasketFeeAllocation",
        args: [{
          polShareBps: 1_500,
          basketStakerShareBps: 3_000,
          staticsStakerShareBps: 3_000,
          treasuryShareBps: 2_000,
        }],
      });
    expect(() => buildSetBasketFeeAllocationCall({ ...basketAllocation, treasuryShareBps: 1_999n }))
      .toThrow("basket fee allocation must sum to 9500 BPS");

    const generalAllocation = {
      polShareBps: 4_000n,
      staticsStakerShareBps: 3_500n,
      treasuryShareBps: 2_000n,
    };
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetGeneralFeeAllocationCall(generalAllocation) }))
      .toEqual({
        functionName: "setGeneralFeeAllocation",
        args: [{
          polShareBps: 4_000,
          staticsStakerShareBps: 3_500,
          treasuryShareBps: 2_000,
        }],
      });
    expect(() => buildSetGeneralFeeAllocationCall({ ...generalAllocation, treasuryShareBps: 2_001n }))
      .toThrow("general fee allocation must sum to 9500 BPS");

    expect(decodeFunctionData({ abi: staticsAbi, data: buildBeginGeneralPoolDecommissionCall(poolId) }).functionName)
      .toBe("beginGeneralPoolDecommission");
    expect(decodeFunctionData({ abi: staticsAbi, data: buildFinalizeGeneralPoolDecommissionCall(poolId) }).functionName)
      .toBe("finalizeGeneralPoolDecommission");
    const maintenance = {
      revenueTipBps: 500n,
    };
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildSetProtocolPoolMaintenanceConfigCall(maintenance),
    })).toEqual({
      functionName: "setProtocolPoolMaintenanceConfig",
      args: [{ revenueTipBps: 500 }],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSettleProtocolPoolRevenueCall(poolId, assetA) }))
      .toEqual({ functionName: "settleProtocolPoolRevenue", args: [poolId, assetA] });
    expect(buildActivateProtocolPoolPolTransaction(poolId, 123n).value).toBe(123n);
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetProtocolPoolPolShareCall(poolId, 4_000n) }))
      .toEqual({ functionName: "setProtocolPoolPolShare", args: [poolId, 4_000] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSettleProtocolPoolPolCall(poolId, assetA, 10n) }))
      .toEqual({ functionName: "settleProtocolPoolPol", args: [poolId, assetA, 10n] });
    expect(() => buildSetProtocolPoolMaintenanceConfigCall({ ...maintenance, revenueTipBps: 2_001n }))
      .toThrow("revenue maintenance tip exceeds 2000 BPS");
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClaimCreatorRevenueCall(poolId, assetA, receiver, 5n) }))
      .toEqual({ functionName: "claimCreatorRevenue", args: [poolId, assetA, receiver, 5n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildReplaceLiquidityManagerCall(manager) }).functionName)
      .toBe("replaceLiquidityManager");

    const managerData = encodeFunctionData({
      abi: staticsLiquidityManagerAbi,
      functionName: "mintUserPosition",
      args: [{
        poolKey: { currency0: assetA, currency1: assetB, fee: 3_000, tickSpacing: 10, hooks: receiver },
        tickLower: -887_270,
        tickUpper: 887_270,
        liquidity: 1n,
        amount0Limit: 10n,
        amount1Limit: 10n,
        deadline: 7_200n,
      }, receiver, receiver],
    });
    expect(decodeFunctionData({ abi: staticsLiquidityManagerAbi, data: managerData }).functionName)
      .toBe("mintUserPosition");
  });

  it("quotes and encodes permissioned pool creation and SLA terms", () => {
    const diamond = "0x0000000000000000000000000000000000000006";
    const hook = "0x0000000000000000000000000000000000000007";
    const controller = "0x0000000000000000000000000000000000000008";
    const agreementHash = keccak256("0x1234");
    const economics = defaultPermissionedGeneralEconomics(100n, 1);
    const params = {
      tokenA: assetA,
      tokenB: assetB,
      lpFee: 3_000,
      tickSpacing: 10,
      sqrtPriceBPerAX96: Q96,
      creator: receiver,
      controller,
      economics,
      authorizationNonce: 9n,
      deadline: 7_200n,
      agreementHash,
    };
    const quote = quotePermissionedProtocolPool(4_663, diamond, hook, params);
    const economicsHash = computePermissionedEconomicsHash(economics);
    const creationMessage = {
      poolId: quote.poolId,
      sqrtPriceX96: quote.sqrtPriceX96,
      creator: receiver,
      controller,
      economicsHash,
      authorizationNonce: 9n,
      deadline: 7_200n,
      agreementHash,
    };
    expect(hashTypedData(buildPermissionedPoolCreationTypedData(4_663, diamond, creationMessage)))
      .toBe(computePermissionedPoolCreationDigest(4_663, diamond, creationMessage));
    expect(quote.authorizationDigest).toBe(computePermissionedPoolCreationDigest(4_663, diamond, creationMessage));
    expect(quote.key.hooks).toBe(hook);
    expect(ProtocolPoolKind.PermissionedGeneral).toBe(3);

    expect(decodeFunctionData({ abi: staticsAbi, data: buildQuotePermissionedPoolCall(params) }).functionName)
      .toBe("quotePermissionedPool");
    const create = decodeFunctionData({
      abi: staticsAbi,
      data: buildCreatePermissionedPoolCall(params, "0xabcd"),
    });
    expect(create.functionName).toBe("createPermissionedPool");
    expect(create.args?.[1]).toBe("0xabcd");
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildInvalidatePermissionedAuthorizationNonceCall(9n),
    })).toEqual({ functionName: "invalidatePermissionedAuthorizationNonce", args: [9n] });

    const changed = {
      ...defaultPermissionedGeneralEconomics(250n),
      allocation: {
        creatorShareBps: 7_000n,
        treasuryShareBps: 1_000n,
        staticsStakerShareBps: 2_000n,
        basketStakerShareBps: 0n,
      },
    };
    const termsMessage = {
      poolId: quote.poolId,
      economicsHash: computePermissionedEconomicsHash(changed),
      nonce: 0n,
      deadline: 8_000n,
      agreementHash,
    };
    expect(hashTypedData(buildPermissionedPoolTermsTypedData(4_663, diamond, termsMessage)))
      .toBe(computePermissionedPoolTermsDigest(4_663, diamond, termsMessage));
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildApplyPermissionedPoolTermsCall(
        quote.poolId,
        changed,
        0n,
        8_000n,
        agreementHash,
        "0xabcd",
      ),
    }).functionName).toBe("applyPermissionedPoolTerms");
    const replacement = {
      poolId: quote.poolId,
      currentController: controller,
      newController: hook,
      nonce: 1n,
      deadline: 9_000n,
      agreementHash,
    };
    expect(hashTypedData(buildPermissionedControllerReplacementTypedData(4_663, diamond, replacement)))
      .toBe(computePermissionedControllerReplacementDigest(4_663, diamond, replacement));
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildReplacePermissionedPoolControllerCall(replacement, "0xabcd"),
    }).functionName).toBe("replacePermissionedPoolController");
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildInvalidatePermissionedConfigurationNonceCall(quote.poolId, 0n),
    }).functionName).toBe("invalidatePermissionedConfigurationNonce");
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildDecommissionPermissionedPoolCall(quote.poolId),
    }).functionName).toBe("decommissionPermissionedPool");
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildSetPermissionedTrustedPeripheryCall(hook, true),
    })).toEqual({ functionName: "setPermissionedTrustedPeriphery", args: [hook, true] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildAddRewardRestrictionCall(assetA) }))
      .toEqual({ functionName: "addRewardRestriction", args: [assetA] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildRemoveRewardRestrictionCall(assetA) }))
      .toEqual({ functionName: "removeRewardRestriction", args: [assetA] });

    expect(() => computePermissionedEconomicsHash({
      ...economics,
      allocation: { ...economics.allocation, basketStakerShareBps: 1n },
    })).toThrow("permissioned fee allocation must sum to 10000 BPS");
    expect(() => defaultPermissionedGeneralEconomics(100n, 4))
      .toThrow("additionalRewardRestrictedMask exceeds two currency bits");
  });

  it("exposes the permissioned hook, router, position and claims bindings", () => {
    expect(staticsPermissionedSwapFeeHookAbi.some((item) => item.type === "function" && item.name === "poolEconomics"))
      .toBe(true);
    expect(staticsPermissionedSwapFeeHookAbi.some((item) => item.type === "function" && item.name === "setPoolController"))
      .toBe(true);
    expect(staticsPermissionedRouterAbi.some((item) => item.type === "function" && item.name === "swapExactInputSingle"))
      .toBe(true);
    expect(staticsPermissionedPositionManagerAbi.some((item) => item.type === "function" && item.name === "forceUnwind"))
      .toBe(false);
    expect(permissionedPositionClaimsAbi.some((item) => item.type === "function" && item.name === "forceUnwind"))
      .toBe(true);
    expect(permissionedPositionClaimsAbi.some((item) => item.type === "function" && item.name === "creditOf"))
      .toBe(true);
    expect(defaultVenueControllerAbi.some((item) => item.type === "function" && item.name === "setPermissions"))
      .toBe(true);
  });

  it("decodes permissionless protocol pool errors", () => {
    const poolId = `0x${"22".repeat(32)}` as const;
    const registered = encodeErrorResult({
      abi: staticsProtocolPoolErrorAbi,
      errorName: "ProtocolPoolAlreadyRegistered",
      args: [poolId, 2],
    });
    expect(decodeErrorResult({ abi: staticsProtocolPoolErrorAbi, data: registered })).toMatchObject({
      errorName: "ProtocolPoolAlreadyRegistered",
      args: [poolId, 2],
    });

    const nonce = encodeErrorResult({
      abi: staticsProtocolPoolErrorAbi,
      errorName: "PoolCreationNonceAlreadyUsed",
      args: [receiver, 7n],
    });
    expect(decodeErrorResult({ abi: staticsProtocolPoolErrorAbi, data: nonce })).toMatchObject({
      errorName: "PoolCreationNonceAlreadyUsed",
      args: [receiver, 7n],
    });

    const auth = encodeErrorResult({
      abi: staticsProtocolPoolErrorAbi,
      errorName: "InvalidCreatorAuthorization",
      args: [receiver],
    });
    expect(decodeErrorResult({ abi: staticsProtocolPoolErrorAbi, data: auth })).toMatchObject({
      errorName: "InvalidCreatorAuthorization",
      args: [receiver],
    });
  });

  it("sorts pool currencies and normalizes reciprocal B-per-A sqrt price", () => {
    // tokenA (0x..01) < tokenB (0x..02): tokenA is currency0, price used directly.
    const forward = sortPoolCurrencies(assetA, assetB);
    expect(forward).toEqual({ currency0: assetA, currency1: assetB, tokenAIsCurrency0: true });
    expect(normalizeSqrtPriceBPerAX96(assetA, assetB, Q96)).toBe(Q96);

    // Reversed order: tokenB sorts first, so price reciprocates to Q96*Q96/price.
    const reversed = sortPoolCurrencies(assetB, assetA);
    expect(reversed).toEqual({ currency0: assetA, currency1: assetB, tokenAIsCurrency0: false });
    const raw = 2n * Q96;
    expect(normalizeSqrtPriceBPerAX96(assetB, assetA, raw)).toBe((Q96 * Q96) / raw);

    expect(() => sortPoolCurrencies(assetA, assetA)).toThrow("identical pool tokens");
    expect(() => normalizeSqrtPriceBPerAX96(assetA, assetB, 0n)).toThrow("invalid pool price");
    // Below MIN_SQRT_PRICE.
    expect(() => normalizeSqrtPriceBPerAX96(assetA, assetB, MIN_SQRT_PRICE - 1n)).toThrow("invalid pool price");
    // At/above MAX_SQRT_PRICE.
    expect(() => normalizeSqrtPriceBPerAX96(assetA, assetB, MAX_SQRT_PRICE)).toThrow("invalid pool price");
  });

  it("computes the sorted PoolKey and PoolId with v4 encoding semantics", () => {
    const hook = "0x0000000000000000000000000000000000000abc" as const;
    const key = buildProtocolPoolKey(assetB, assetA, 60, hook, 3_000);
    expect(key).toEqual({ currency0: assetA, currency1: assetB, fee: 3_000, tickSpacing: 60, hooks: hook });

    // PoolId equals keccak256(abi.encode(poolKey)) — struct field order matches PoolKey.
    const expected = keccak256(
      encodeAbiParameters(
        parseAbiParameters("address,address,uint24,int24,address"),
        [assetA, assetB, 3_000, 60, hook],
      ),
    );
    expect(computePoolId(key)).toBe(expected);

    // Distinct tick spacing or configured native fee yields a distinct PoolId.
    expect(computePoolId(buildProtocolPoolKey(assetA, assetB, 61, hook, 3_000))).not.toBe(expected);
    expect(buildProtocolPoolKey(assetA, assetB, 1, hook, 3_000).fee).toBe(3_000);
    expect(() => buildProtocolPoolKey(assetA, assetB, 1, hook, 1_000_000))
      .toThrow("native LP fee outside protocol bounds");
  });

  it("derives the CreatePool EIP-712 digest matching the Solidity domain and struct", () => {
    const chainId = 46_630;
    const diamond = "0x00000000000000000000000000000000000d1a30" as const;
    const key = buildProtocolPoolKey(assetA, assetB, 60, "0x0000000000000000000000000000000000000abc", 3_000);
    const poolId = computePoolId(key);
    const message = {
      poolId,
      sqrtPriceX96: Q96,
      inputFeePips: 40n,
      outputFeePips: 60n,
      creator: receiver,
      activateManagedPol: true,
      nonce: 7n,
      deadline: 7_200n,
    };

    const typedData = buildCreatePoolAuthorizationTypedData(chainId, diamond, message);
    expect(typedData.domain).toEqual({
      name: "Statics Protocol Pools",
      version: "5",
      chainId,
      verifyingContract: diamond,
    });
    expect(typedData.primaryType).toBe("CreatePool");
    expect(typedData.types.CreatePool.map((f) => f.name)).toEqual([
      "poolId",
      "sqrtPriceX96",
      "inputFeePips",
      "outputFeePips",
      "creator",
      "activateManagedPol",
      "nonce",
      "deadline",
    ]);

    // Manual digest must equal viem's hashTypedData over the same domain/types/message.
    const manual = computeCreatePoolAuthorizationDigest(chainId, diamond, message);
    expect(manual).toBe(hashTypedData(typedData));

    // The off-chain quote reproduces the same digest, price, PoolId and key.
    const quote = quoteProtocolPool(
      chainId,
      diamond,
      "0x0000000000000000000000000000000000000abc",
      {
        tokenA: assetA,
        tokenB: assetB,
        lpFee: 3_000,
        tickSpacing: 60,
        sqrtPriceBPerAX96: Q96,
        initialFeeRate: { inputFeePips: 40n, outputFeePips: 60n },
        creator: receiver,
        activateManagedPol: true,
        nonce: 7n,
        deadline: 7_200n,
      },
      1_000n,
      250n,
    );
    expect(quote.poolId).toBe(poolId);
    expect(quote.key).toEqual(key);
    expect(quote.sqrtPriceX96).toBe(Q96);
    expect(quote.creationFee).toBe(1_000n);
    expect(quote.polActivationFee).toBe(250n);
    expect(quote.totalNativeFee).toBe(1_250n);
    expect(quote.authorizationDigest).toBe(manual);
  });

  it("changing the domain, price, fee rate, or nonce changes the CreatePool digest", () => {
    const diamond = "0x00000000000000000000000000000000000d1a30" as const;
    const base = {
      poolId: `0x${"11".repeat(32)}` as const,
      sqrtPriceX96: Q96,
      inputFeePips: 40n,
      outputFeePips: 60n,
      creator: receiver,
      activateManagedPol: false,
      nonce: 1n,
      deadline: 7_200n,
    };
    const baseDigest = computeCreatePoolAuthorizationDigest(1, diamond, base);
    expect(computeCreatePoolAuthorizationDigest(2, diamond, base)).not.toBe(baseDigest);
    expect(
      computeCreatePoolAuthorizationDigest(1, "0x00000000000000000000000000000000000d1a31", base),
    ).not.toBe(baseDigest);
    expect(computeCreatePoolAuthorizationDigest(1, diamond, { ...base, nonce: 2n })).not.toBe(baseDigest);
    expect(computeCreatePoolAuthorizationDigest(1, diamond, { ...base, sqrtPriceX96: Q96 + 1n })).not.toBe(baseDigest);
    expect(computeCreatePoolAuthorizationDigest(1, diamond, { ...base, inputFeePips: 41n })).not.toBe(baseDigest);
    expect(computeCreatePoolAuthorizationDigest(1, diamond, { ...base, outputFeePips: 61n })).not.toBe(baseDigest);
  });

  it("decodes permissionless protocol pool and creator-revenue events", () => {
    const poolId = `0x${"33".repeat(32)}` as const;
    const created = encodeEventArgs("ProtocolPoolCreated", {
      poolId,
      creator: receiver,
      currency0: assetA,
      currency1: assetB,
      lpFee: 500,
      tickSpacing: 60,
      sqrtPriceX96: Q96,
      tick: 0,
    });
    expect(created.eventName).toBe("ProtocolPoolCreated");
    expect(created.args).toMatchObject({ poolId, creator: receiver, currency0: assetA, currency1: assetB });

    const invalidated = encodeEventArgs("PoolCreationNonceInvalidated", { creator: receiver, nonce: 7n });
    expect(invalidated.args).toMatchObject({ creator: receiver, nonce: 7n });

    const feeRateSet = encodeEventArgs("ProtocolPoolFeeRateSet", { poolId, inputFeePips: 40, outputFeePips: 60 });
    expect(feeRateSet.args).toMatchObject({ poolId, inputFeePips: 40, outputFeePips: 60 });

    const defaultSet = encodeEventArgs("DefaultProtocolPoolFeeRateSet", { inputFeePips: 25, outputFeePips: 25 });
    expect(defaultSet.args).toMatchObject({ inputFeePips: 25, outputFeePips: 25 });

    const feeRateCleared = encodeEventArgs("ProtocolPoolFeeRateCleared", { poolId });
    expect(feeRateCleared.args).toMatchObject({ poolId });

    const accrued = encodeEventArgs("CreatorRevenueAccrued", {
      poolId,
      creator: receiver,
      asset: assetA,
      amount: 500n,
    });
    expect(accrued.args).toMatchObject({ poolId, creator: receiver, asset: assetA, amount: 500n });

    const claimed = encodeEventArgs("CreatorRevenueClaimed", {
      poolId,
      creator: receiver,
      asset: assetA,
      receiver,
      amount: 500n,
      received: 500n,
    });
    expect(claimed.args).toMatchObject({ poolId, creator: receiver, asset: assetA, amount: 500n, received: 500n });
  });

  it("matches Solidity tick and range amount vectors", () => {
    expect(getSqrtPriceAtTick(0)).toBe(Q96);
    expect(getSqrtPriceAtTick(-887_270)).toBe(4_295_558_252n);
    expect(getSqrtPriceAtTick(887_270)).toBe(1_461_300_573_427_867_316_570_072_651_998_408_279_850_435_624_081n);
    expect(quoteRangeAmounts(Q96, -887_270, 887_270, 5n * 10n ** 18n)).toEqual({
      amount0: 5n * 10n ** 18n,
      amount1: 5n * 10n ** 18n,
    });
  });

  it("quotes the real combined borrow and full-range liquidity vector", () => {
    const oneAssetSnapshot: BasketSnapshot = {
      ...snapshot,
      totalSupply: 100n * 10n ** 18n,
      mintFeeTiers: [{ minActionShares: 0n, feeShares: 2n * 10n ** 17n }],
      constituents: [{ asset: assetA, bundleAmount: 1n * 10n ** 18n, vaultBalance: 100n * 10n ** 18n }],
    };
    const quote = quoteBorrowAndProvideLiquidity(oneAssetSnapshot, 20n * 10n ** 18n, [{
      asset: assetA,
      currency0: assetA,
      currency1: basketToken,
      sqrtPriceX96: Q96,
      tickLower: -887_270,
      tickUpper: 887_270,
      liquidity: 5n * 10n ** 18n,
      deadline: 7_201n,
    }]);
    expect(quote.borrow.principals[0]?.amount).toBe(18_810_000_000_000_000_000n);
    expect(quote.basketSharesMinted).toBe(5n * 10n ** 18n);
    expect(quote.totalPrincipalRequirements[0]).toEqual({
      asset: assetA,
      amount: 10_200_000_000_000_000_000n,
      refund: 8_610_000_000_000_000_000n,
    });
    expect(quote.pools[0]?.amount0Max).toBe(5n * 10n ** 18n);
    expect(quote.pools[0]?.amount1Max).toBe(5n * 10n ** 18n);

    const data = buildBorrowAndProvideLiquidityCall(4n, 20n * 10n ** 18n, quote.pools, receiver);
    expect(decodeFunctionData({ abi: staticsAbi, data }).functionName).toBe("borrowAndProvideLiquidity");
  });

  it("quotes pending PositionManager fees and decodes packed position metadata", () => {
    expect(pendingLpFees(2n, 3n * Q128, 5n * Q128, Q128, 2n * Q128)).toEqual({ amount0: 4n, amount1: 6n });
    const packed = (BigInt(120 & 0xff_ffff) << 32n) | (BigInt((-60) & 0xff_ffff) << 8n) | 1n;
    expect(decodePositionInfo(packed)).toEqual({ tickLower: -60, tickUpper: 120, hasSubscriber: true });
    expect(positionSalt(7n)).toBe(`0x${"0".repeat(63)}7`);
  });

  it("exports Robinhood addresses from the generated deployment binding", () => {
    expect(robinhoodChain.chainId).toBe(4_663);
    expect(robinhoodChain.inputFeePips).toBe(500);
    expect(robinhoodChain.outputFeePips).toBe(500);
    expect(robinhoodChain.hookPermissionMask).toBe("0x10ec");
    expect(robinhoodChain.liquidityCalibration.polShareBps).toBe(1_500);
    expect(robinhoodChain.liquidityCalibration.basketStakerShareBps).toBe(3_000);
    expect(robinhoodChain.liquidityCalibration.staticsStakerShareBps).toBe(3_000);
    expect(robinhoodChain.liquidityCalibration.treasuryShareBps).toBe(2_000);
    expect(robinhoodChain.liquidityCalibration.generalPolShareBps).toBe(4_000);
    expect(robinhoodChain.liquidityCalibration.generalStaticsStakerShareBps).toBe(3_500);
    expect(robinhoodChain.liquidityCalibration.generalTreasuryShareBps).toBe(2_000);
    expect(robinhoodChain.liquidityCalibration.hookPermissions).toEqual([
      "afterInitialize",
      "beforeSwap",
      "beforeSwapReturnDelta",
      "afterSwap",
      "afterSwapReturnDelta",
      "beforeDonate",
    ]);
    expect(robinhoodChain.contracts.poolManager.address.toLowerCase())
      .toBe("0x8366a39cc670b4001a1121b8f6a443a643e40951");
  });
});

describe("Statics unified calldata", () => {
  it("exports the Dollar read and approval surfaces used by clients", () => {
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: encodeFunctionData({
          abi: staticsDollarCoreAbi,
          functionName: "previewDeposit",
          args: [1n, 10n ** 18n],
        }),
      })
    ).toEqual({
      functionName: "previewDeposit",
      args: [1n, 10n ** 18n],
    });

    expect(
      decodeFunctionData({
        abi: staticsDollarTokenAbi,
        data: encodeFunctionData({
          abi: staticsDollarTokenAbi,
          functionName: "approve",
          args: [receiver, 12n],
        }),
      }).functionName
    ).toBe("approve");

    for (const name of ["coreTokenKind", "pool"]) {
      expect(staticsDollarTokenAbi.some((entry) => entry.type === "function" && entry.name === name), name)
        .toBe(true);
    }
    const minterError = encodeErrorResult({
      abi: staticsDollarTokenAbi,
      errorName: "NotMinter",
      args: [receiver],
    });
    expect(decodeErrorResult({ abi: staticsDollarTokenAbi, data: minterError })).toMatchObject({
      errorName: "NotMinter",
      args: [receiver],
    });

    expect(
      decodeFunctionData({
        abi: staticsDollarRiskTokenAbi,
        data: encodeFunctionData({
          abi: staticsDollarRiskTokenAbi,
          functionName: "setApprovalForAll",
          args: [receiver, true],
        }),
      }).functionName
    ).toBe("setApprovalForAll");

    const frozenCall = encodeFunctionData({
      abi: staticsDollarRiskTokenAbi,
      functionName: "transfersFrozen",
      args: [7n],
    });
    expect(
      decodeFunctionData({ abi: staticsDollarRiskTokenAbi, data: frozenCall }),
    ).toEqual({ functionName: "transfersFrozen", args: [7n] });
    expect(
      decodeFunctionResult({
        abi: staticsDollarRiskTokenAbi,
        functionName: "transfersFrozen",
        data: encodeFunctionResult({
          abi: staticsDollarRiskTokenAbi,
          functionName: "transfersFrozen",
          result: true,
        }),
      }),
    ).toBe(true);

    const freezeCall = encodeFunctionData({
      abi: staticsDollarRiskTokenAbi,
      functionName: "freezeTransfers",
      args: [7n],
    });
    expect(
      decodeFunctionData({ abi: staticsDollarRiskTokenAbi, data: freezeCall }),
    ).toEqual({ functionName: "freezeTransfers", args: [7n] });

    const frozenTopics = encodeEventTopics({
      abi: staticsDollarRiskTokenAbi,
      eventName: "SeriesTransfersFrozen",
      args: { seriesId: 7n },
    });
    expect(
      decodeEventLog({
        abi: staticsDollarRiskTokenAbi,
        topics: frozenTopics as [`0x${string}`, ...`0x${string}`[]],
        data: "0x",
      }),
    ).toMatchObject({ eventName: "SeriesTransfersFrozen", args: { seriesId: 7n } });

    const frozenError = encodeErrorResult({
      abi: staticsDollarRiskTokenAbi,
      errorName: "FrozenSeriesTransfer",
      args: [7n],
    });
    expect(
      decodeErrorResult({ abi: staticsDollarRiskTokenAbi, data: frozenError }),
    ).toMatchObject({ errorName: "FrozenSeriesTransfer", args: [7n] });

    for (const name of ["coreTokenKind", "pool"]) {
      expect(staticsDollarRiskTokenAbi.some((entry) => entry.type === "function" && entry.name === name), name)
        .toBe(true);
    }
    expect(staticsDollarRiskTokenAbi.some((entry) => entry.type === "error" && entry.name === "NotPool"))
      .toBe(true);
    expect(staticsDollarCoreAbi.some((entry) => entry.type === "function" && entry.name === "positionNFT"))
      .toBe(true);
  });

  it("encodes direct Core runoff and recovery calls", () => {
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: buildDollarCoreRecombineCall(7n, 100n, 101n, 99n, receiver),
      }),
    ).toEqual({
      functionName: "recombine",
      args: [7n, 100n, 101n, 99n, receiver],
    });
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: buildReturnRiskSharesCall(7n, 101n),
      }),
    ).toEqual({ functionName: "returnRiskShares", args: [7n, 101n] });
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: buildReclaimReturnedRiskSharesCall(7n, receiver),
      }),
    ).toEqual({
      functionName: "reclaimReturnedRiskShares",
      args: [7n, receiver],
    });
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: buildPreviewReturnedRiskClaimCall(
          receiver,
          7n,
          DollarRecoveryClaimMode.NAV,
        ),
      }),
    ).toEqual({
      functionName: "previewReturnedRiskClaim",
      args: [receiver, 7n, DollarRecoveryClaimMode.NAV],
    });
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: buildClaimReturnedRiskCall(
          7n,
          DollarRecoveryClaimMode.ExactUnits,
          11n,
          12n,
          13n,
          receiver,
        ),
      }),
    ).toEqual({
      functionName: "claimReturnedRisk",
      args: [
        7n,
        DollarRecoveryClaimMode.ExactUnits,
        11n,
        12n,
        13n,
        receiver,
      ],
    });
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: buildPreviewExpiredRiskRecoveryCall(
          receiver,
          7n,
          101n,
          DollarRecoveryClaimMode.CollateralOnly,
        ),
      }),
    ).toEqual({
      functionName: "previewExpiredRiskRecovery",
      args: [receiver, 7n, 101n, DollarRecoveryClaimMode.CollateralOnly],
    });
    expect(
      decodeFunctionData({
        abi: staticsDollarCoreAbi,
        data: buildRecoverExpiredRiskCall(
          receiver,
          7n,
          101n,
          DollarRecoveryClaimMode.CollateralOnly,
          5n,
        ),
      }),
    ).toEqual({
      functionName: "recoverExpiredRisk",
      args: [receiver, 7n, 101n, DollarRecoveryClaimMode.CollateralOnly, 5n],
    });

    const recombineResult = encodeFunctionResult({
      abi: staticsDollarCoreAbi,
      functionName: "recombine",
      result: [0, 99n],
    });
    expect(
      decodeFunctionResult({
        abi: staticsDollarCoreAbi,
        functionName: "recombine",
        data: recombineResult,
      }),
    ).toEqual([0, 99n]);

    const returnedPreview = {
      oldSeriesId: 7n,
      successorSeriesId: 8n,
      oldShares: 101n,
      juniorCollateral: 21n,
      collateralIn: 3n,
      collateralOut: 4n,
      successorPairs: 97n,
    };
    const returnedPreviewResult = encodeFunctionResult({
      abi: staticsDollarCoreAbi,
      functionName: "previewReturnedRiskClaim",
      result: returnedPreview,
    });
    expect(
      decodeFunctionResult({
        abi: staticsDollarCoreAbi,
        functionName: "previewReturnedRiskClaim",
        data: returnedPreviewResult,
      }),
    ).toEqual(returnedPreview);

    const claimResult = encodeFunctionResult({
      abi: staticsDollarCoreAbi,
      functionName: "claimReturnedRisk",
      result: [97n, 3n, 4n],
    });
    expect(
      decodeFunctionResult({
        abi: staticsDollarCoreAbi,
        functionName: "claimReturnedRisk",
        data: claimResult,
      }),
    ).toEqual([97n, 3n, 4n]);

    const expiredPreview = {
      oldSeriesId: 7n,
      successorSeriesId: 8n,
      sharesBurned: 101n,
      staticsDollarBurned: 95n,
      seniorCollateralOut: 12n,
      juniorCollateral: 21n,
      keeperBounty: 2n,
      holderCollateral: 19n,
      holderPairs: 4n,
      holderCollateralDust: 1n,
    };
    const expiredPreviewResult = encodeFunctionResult({
      abi: staticsDollarCoreAbi,
      functionName: "previewExpiredRiskRecovery",
      result: expiredPreview,
    });
    expect(
      decodeFunctionResult({
        abi: staticsDollarCoreAbi,
        functionName: "previewExpiredRiskRecovery",
        data: expiredPreviewResult,
      }),
    ).toEqual(expiredPreview);

    const recoverResult = encodeFunctionResult({
      abi: staticsDollarCoreAbi,
      functionName: "recoverExpiredRisk",
      result: [95n, 2n, 4n],
    });
    expect(
      decodeFunctionResult({
        abi: staticsDollarCoreAbi,
        functionName: "recoverExpiredRisk",
        data: recoverResult,
      }),
    ).toEqual([95n, 2n, 4n]);

    for (const name of [
      "Recombined",
      "CollateralExitDeferred",
      "RiskSharesReturned",
      "ReturnedRiskSharesReclaimed",
      "ReturnedRiskClaimed",
      "ExpiredRiskRecovered",
      "SeriesClosed",
    ]) {
      expect(staticsDollarCoreAbi.some((entry) => entry.type === "event" && entry.name === name), name).toBe(true);
    }
    const deferredTopics = encodeEventTopics({
      abi: staticsDollarCoreAbi,
      eventName: "CollateralExitDeferred",
      args: { caller: receiver, receiver: assetA, seriesId: 7n },
    });
    const deferredData = encodeAbiParameters(
      parseAbiParameters("uint8 status,uint256 unhealthyProfileBitmap"),
      [1, 4n],
    );
    expect(decodeEventLog({
      abi: staticsDollarCoreAbi,
      topics: deferredTopics as [`0x${string}`, ...`0x${string}`[]],
      data: deferredData,
    })).toMatchObject({
      eventName: "CollateralExitDeferred",
      args: { caller: receiver, receiver: assetA, seriesId: 7n, status: 1, unhealthyProfileBitmap: 4n },
    });
    const closedTopics = encodeEventTopics({
      abi: staticsDollarCoreAbi,
      eventName: "SeriesClosed",
      args: { profileId: 1n, seriesId: 7n },
    });
    expect(decodeEventLog({
      abi: staticsDollarCoreAbi,
      topics: closedTopics as [`0x${string}`, ...`0x${string}`[]],
      data: "0x",
    })).toMatchObject({ eventName: "SeriesClosed", args: { profileId: 1n, seriesId: 7n } });
    for (const name of [
      "InvalidShareAmount",
      "EmptyPool",
      "SeriesNotPending",
      "ReturnWindowClosed",
      "NoReturnedShares",
      "SeriesNotRecoverable",
      "SlippageExceeded",
      "InvalidRecoveryMode",
      "CollateralExitWorsensHealth",
      "Unauthorized",
      "PartialRecoveryNotAllowed",
    ]) {
      expect(staticsDollarErrorAbi.some((entry) => entry.type === "error" && entry.name === name), name).toBe(true);
    }
  });

  it("exports consumption-only Risk Share liquidity calls", () => {
    expect(
      decodeFunctionData({
        abi: staticsDollarPeripheryAbi,
        data: encodeFunctionData({
          abi: staticsDollarPeripheryAbi,
          functionName: "createAndStakeRiskShares",
          args: [1n, 25n, receiver],
        }),
      }),
    ).toEqual({
      functionName: "createAndStakeRiskShares",
      args: [1n, 25n, receiver],
    });

    for (const name of ["RiskLiquidityClosed", "RiskLiquidityDustCleared"]) {
      expect(staticsDollarPeripheryAbi.some((entry) => entry.type === "event" && entry.name === name), name)
        .toBe(true);
    }
    for (const name of ["UnexpectedRiskIngress", "RiskBatchIngressUnsupported"]) {
      expect(staticsDollarPeripheryErrorAbi.some((entry) => entry.type === "error" && entry.name === name), name)
        .toBe(true);
    }

    expect(
      decodeFunctionData({
        abi: staticsDollarPeripheryAbi,
        data: encodeFunctionData({
          abi: staticsDollarPeripheryAbi,
          functionName: "unstakeRiskShares",
          args: [7n, 1n, 10n, receiver],
        }),
      }).functionName,
    ).toBe("unstakeRiskShares");

    expect(
      staticsDollarPeripheryAbi.some(
        (entry) => entry.type === "function" && entry.name === "activateLeg",
      ),
    ).toBe(false);
    expect(
      staticsDollarPeripheryAbi.some(
        (entry) => entry.type === "function" && entry.name === "optIn",
      ),
    ).toBe(false);

    expect(
      decodeFunctionData({
        abi: staticsDollarPeripheryAbi,
        data: encodeFunctionData({
          abi: staticsDollarPeripheryAbi,
          functionName: "fundRiskStaticsIncentives",
          args: [1n, 100n],
        }),
      }),
    ).toEqual({
      functionName: "fundRiskStaticsIncentives",
      args: [1n, 100n],
    });
    expect(
      staticsDollarPeripheryAbi.some(
        (entry) => entry.type === "function" && entry.name === "fundRiskIncentives",
      ),
    ).toBe(false);

    const residueTopics = encodeEventTopics({
      abi: staticsDollarPeripheryAbi,
      eventName: "RiskProceedsResidueAssigned",
      args: { positionId: 7n, seriesId: 1n, epoch: 3n },
    });
    const residueData = encodeAbiParameters(
      parseAbiParameters("uint256 collateralAmount,uint256 staticsDollarAmount,uint256 staticsAmount"),
      [11n, 13n, 17n],
    );
    expect(
      decodeEventLog({
        abi: staticsDollarPeripheryAbi,
        topics: residueTopics as [`0x${string}`, ...`0x${string}`[]],
        data: residueData,
      }),
    ).toMatchObject({
      eventName: "RiskProceedsResidueAssigned",
      args: {
        positionId: 7n,
        seriesId: 1n,
        epoch: 3n,
        collateralAmount: 11n,
        staticsDollarAmount: 13n,
        staticsAmount: 17n,
      },
    });

    const transitionTopics = encodeEventTopics({
      abi: staticsDollarPeripheryAbi,
      eventName: "SeriesTransitionProcessed",
      args: { oldSeriesId: 1n, newSeriesId: 2n },
    });
    const transitionData = encodeAbiParameters(
      parseAbiParameters("uint256 oldPrincipal,uint256 newPrincipal,bool returnedDuringWindow"),
      [23n, 19n, true],
    );
    expect(
      decodeEventLog({
        abi: staticsDollarPeripheryAbi,
        topics: transitionTopics as [`0x${string}`, ...`0x${string}`[]],
        data: transitionData,
      }),
    ).toMatchObject({
      eventName: "SeriesTransitionProcessed",
      args: {
        oldSeriesId: 1n,
        newSeriesId: 2n,
        oldPrincipal: 23n,
        newPrincipal: 19n,
        returnedDuringWindow: true,
      },
    });

    const migrationTopics = encodeEventTopics({
      abi: staticsDollarPeripheryAbi,
      eventName: "PositionMigrationSettled",
      args: { positionId: 7n, oldSeriesId: 1n, newSeriesId: 2n },
    });
    const migrationData = encodeAbiParameters(
      parseAbiParameters(
        "uint256 oldPrincipal,uint256 newPrincipal,uint256 staticsDollarCredit,uint256 collateralCredit",
      ),
      [23n, 19n, 19n, 5n],
    );
    expect(
      decodeEventLog({
        abi: staticsDollarPeripheryAbi,
        topics: migrationTopics as [`0x${string}`, ...`0x${string}`[]],
        data: migrationData,
      }),
    ).toMatchObject({
      eventName: "PositionMigrationSettled",
      args: {
        positionId: 7n,
        oldSeriesId: 1n,
        newSeriesId: 2n,
        oldPrincipal: 23n,
        newPrincipal: 19n,
        staticsDollarCredit: 19n,
        collateralCredit: 5n,
      },
    });

    const writeOffTopics = encodeEventTopics({
      abi: staticsDollarPeripheryAbi,
      eventName: "MigrationRoundingWrittenOff",
      args: { positionId: 7n, oldSeriesId: 1n },
    });
    const writeOffData = encodeAbiParameters(
      parseAbiParameters("uint256 nominalPrincipal,uint256 settledPrincipal"),
      [23n, 22n],
    );
    expect(
      decodeEventLog({
        abi: staticsDollarPeripheryAbi,
        topics: writeOffTopics as [`0x${string}`, ...`0x${string}`[]],
        data: writeOffData,
      }),
    ).toMatchObject({
      eventName: "MigrationRoundingWrittenOff",
      args: {
        positionId: 7n,
        oldSeriesId: 1n,
        nominalPrincipal: 23n,
        settledPrincipal: 22n,
      },
    });
  });

  it("encodes typed pegged mint-and-recombine quote and execution calls", () => {
    const quoteData = buildQuoteMintPeggedAndRecombineCall(2n, 1n, 7n, 100n);
    expect(decodeFunctionData({ abi: staticsAbi, data: quoteData })).toEqual({
      functionName: "quoteMintPeggedAndRecombine",
      args: [2n, 1n, 7n, 100n],
    });

    const executionData = buildMintPeggedAndRecombineCall(2n, 1n, 7n, 100n, 101n, 99n, receiver);
    expect(decodeFunctionData({ abi: staticsAbi, data: executionData })).toEqual({
      functionName: "mintPeggedAndRecombine",
      args: [2n, 1n, 7n, 100n, 101n, 99n, receiver],
    });
    const executionAbi = staticsAbi.find(
      (entry) => entry.type === "function" && entry.name === "mintPeggedAndRecombine",
    );
    expect(executionAbi && "outputs" in executionAbi
      ? executionAbi.outputs.map((output) => output.type)
      : []).toEqual(["uint8", "uint256", "uint256"]);

    const permit: PermitSignature = {
      value: 101n,
      deadline: 1_700_000_000n,
      v: 27,
      r: `0x${"11".repeat(32)}`,
      s: `0x${"22".repeat(32)}`,
    };
    const permitData = buildMintPeggedAndRecombineWithPermitCall(
      2n,
      1n,
      7n,
      100n,
      101n,
      99n,
      receiver,
      permit,
    );
    expect(decodeFunctionData({ abi: staticsAbi, data: permitData })).toMatchObject({
      functionName: "mintPeggedAndRecombineWithPermit",
      args: [2n, 1n, 7n, 100n, 101n, 99n, receiver, permit],
    });
    expect(staticsAbi.some((entry) => entry.type === "event" && entry.name === "PeggedMintedAndRecombined"))
      .toBe(true);
    expect(staticsAbi.some((entry) => entry.type === "event" && entry.name === "PeggedMintAndRecombineDeferred"))
      .toBe(true);
  });

  it("decodes bounded-output Dollar failures for actionable clients", () => {
    const encoded = encodeErrorResult({
      abi: staticsDollarErrorAbi,
      errorName: "SharesAboveMaximum",
      args: [101n, 100n],
    });
    expect(decodeErrorResult({ abi: staticsDollarErrorAbi, data: encoded })).toMatchObject({
      errorName: "SharesAboveMaximum",
      args: [101n, 100n],
    });
  });

  it("encodes exact-fee basket creation with static fee tiers and LTV", () => {
    const transaction = buildCreateBasketTransaction(
      {
        name: "Static Basket",
        symbol: "STATIC",
        assets: [assetA, assetB],
        bundleAmounts: [2n * 10n ** 18n, 5n * 10n ** 18n],
        mintFeeTiers: [{ minActionShares: 0n, feeShares: 5n * 10n ** 16n }],
        redemptionFeeTiers: [{ minActionShares: 0n, feeShares: 5n * 10n ** 16n }],
        flashFeeBps: 10,
        originationFeeBps: 100,
        extensionFeeBps: 25,
        ltvBps: 9_500,
        recoveryPenaltyBps: 500,
        loanDuration: 7 * 24 * 60 * 60,
      },
      [
        { lpFee: 3_000, tickSpacing: 10, sqrtPriceAssetPerBasketX96: Q96, pairedAssetAmount: 1n * 10n ** 18n, activateManagedPol: true },
        { lpFee: 500, tickSpacing: 20, sqrtPriceAssetPerBasketX96: Q96, pairedAssetAmount: 2n * 10n ** 18n, activateManagedPol: true },
      ],
      [25n * 10n ** 18n, 60n * 10n ** 18n],
      1_900_000_000n,
      1n * 10n ** 18n,
      25n * 10n ** 15n,
    );

    const decoded = decodeFunctionData({ abi: staticsAbi, data: transaction.data });
    expect(decoded.functionName).toBe("createBasket");
    expect(decoded.args[1]).toEqual([
      { lpFee: 3_000, tickSpacing: 10, sqrtPriceAssetPerBasketX96: Q96, pairedAssetAmount: 1n * 10n ** 18n, activateManagedPol: true },
      { lpFee: 500, tickSpacing: 20, sqrtPriceAssetPerBasketX96: Q96, pairedAssetAmount: 2n * 10n ** 18n, activateManagedPol: true },
    ]);
    expect(decoded.args[2]).toEqual([25n * 10n ** 18n, 60n * 10n ** 18n]);
    expect(decoded.args[3]).toBe(1_900_000_000n);
    expect(transaction.value).toBe(105n * 10n ** 16n);
    const unseeded = buildCreateBasketTransaction(decoded.args[0],
      decoded.args[1].map((pool) => ({ ...pool, pairedAssetAmount: 0n, activateManagedPol: false })),
      [0n, 0n], 1_900_000_000n, 1n * 10n ** 18n, 25n * 10n ** 15n);
    expect(unseeded.value).toBe(1n * 10n ** 18n);
    expect(decodeFunctionData({ abi: staticsAbi, data: unseeded.data }).args[1])
      .toEqual(decoded.args[1].map((pool) => ({ ...pool, pairedAssetAmount: 0n, activateManagedPol: false })));
  });

  it("encodes semantic launch prices from raw token units", () => {
    expect(encodeSqrtPriceAssetPerBasketX96(10n ** 18n, 10n ** 18n)).toBe(Q96);
    expect(encodeSqrtPriceAssetPerBasketX96(10n ** 6n, 10n ** 18n)).toBe(Q96 / 1_000_000n);
    expect(encodeSqrtPriceAssetPerBasketX96(10n ** 8n, 10n ** 18n)).toBe(Q96 / 100_000n);
    expect(() => encodeSqrtPriceAssetPerBasketX96(0n, 1n)).toThrow("raw price amounts must be positive");
  });

  it("exposes authoritative basket reads, events, and errors", () => {
    const basketRead = encodeFunctionData({
      abi: staticsAbi,
      functionName: "basket",
      args: [7n],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: basketRead })).toMatchObject({
      functionName: "basket",
      args: [7n],
    });

    const encoded = encodeErrorResult({
      abi: staticsBasketErrorAbi,
      errorName: "MaximumInputExceeded",
      args: [assetA, 101n, 100n],
    });
    expect(decodeErrorResult({ abi: staticsBasketErrorAbi, data: encoded })).toMatchObject({
      errorName: "MaximumInputExceeded",
      args: [assetA, 101n, 100n],
    });

    expect(staticsAbi.some((entry) => entry.type === "event" && entry.name === "BasketCreated"))
      .toBe(true);
    expect(staticsAbi.some((entry) => entry.type === "event" && entry.name === "BasketLaunched"))
      .toBe(true);
  });

  it("borrows against shares held by the wallet", () => {
    const data = buildBorrowCall(4n, 5n * 10n ** 18n, receiver);
    const decoded = decodeFunctionData({ abi: staticsAbi, data });
    expect(decoded.functionName).toBe("borrow");
    expect(data.slice(0, 10)).toBe("0xd6bda0c0");
    expect(decoded.args).toEqual([4n, 5n * 10n ** 18n, receiver]);
  });

  it("exposes authoritative loan lifecycle reads, events, errors, and writes", () => {
    const loanRead = encodeFunctionData({
      abi: staticsAbi,
      functionName: "loan",
      args: [23n],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: loanRead })).toEqual({
      functionName: "loan",
      args: [23n],
    });

    for (const functionName of [
      "quoteBorrow",
      "quoteRecovery",
      "quoteExtension",
      "outstandingPrincipal",
    ]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "function" && entry.name === functionName,
        ),
      ).toBe(true);
    }
    for (const eventName of [
      "LoanOriginated",
      "LoanRepaid",
      "LoanExtended",
      "LoanExtensionFeePaid",
      "LoanRecovered",
      "RecoveryPenaltyDistributed",
    ]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "event" && entry.name === eventName,
        ),
      ).toBe(true);
    }

    const lendingError = encodeErrorResult({
      abi: staticsLendingErrorAbi,
      errorName: "LoanNotRecoverable",
      args: [23n, 1_700_000_000n],
    });
    expect(
      decodeErrorResult({ abi: staticsLendingErrorAbi, data: lendingError }),
    ).toMatchObject({
      errorName: "LoanNotRecoverable",
      args: [23n, 1_700_000_000n],
    });

    expect(LOAN_RECOVERY_GRACE_PERIOD).toBe(3_600n);
    expect(
      decodeFunctionData({ abi: staticsAbi, data: buildRepayCall(23n) }),
    ).toEqual({ functionName: "repay", args: [23n] });
    expect(
      decodeFunctionData({
        abi: staticsAbi,
        data: buildExtendCall(23n, [3n, 5n]),
      }),
    ).toEqual({ functionName: "extend", args: [23n, [3n, 5n]] });
    expect(
      decodeFunctionData({ abi: staticsAbi, data: buildRecoverCall(23n) }),
    ).toEqual({ functionName: "recover", args: [23n] });
  });

  it("exposes basket-vector and dedicated single-asset flash bindings", () => {
    const basketFlash = buildFlashLoanCall(7n, 2n, receiver, "0x1234");
    expect(decodeFunctionData({ abi: staticsAbi, data: basketFlash })).toEqual({
      functionName: "flashLoan",
      args: [7n, 2n, receiver, "0x1234"],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildQuoteFlashLoanCall(7n, 2n) })).toEqual({
      functionName: "quoteFlashLoan",
      args: [7n, 2n],
    });

    const assetFlash = buildFlashLoanAssetCall(assetA, 10n, receiver, "0xabcd");
    expect(decodeFunctionData({ abi: staticsAbi, data: assetFlash })).toEqual({
      functionName: "flashLoanAsset",
      args: [assetA, 10n, receiver, "0xabcd"],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildQuoteFlashLoanAssetCall(assetA, 10n) })).toEqual({
      functionName: "quoteFlashLoanAsset",
      args: [assetA, 10n],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildMaxFlashLoanCall(assetA) })).toEqual({
      functionName: "maxFlashLoan",
      args: [assetA],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetSingleAssetFlashFeeBpsCall(25) })).toEqual({
      functionName: "setSingleAssetFlashFeeBps",
      args: [25],
    });

    for (const eventName of ["BasketFlashLoan", "AssetFlashLoan", "SingleAssetFlashFeeBpsUpdated"]) {
      expect(staticsAbi.some((entry) => entry.type === "event" && entry.name === eventName)).toBe(true);
    }
    expect(getAbiItem({ abi: staticsFlashAssetBorrowerAbi, name: "onStaticsFlashLoanAsset" })).toBeDefined();
    expect(STATICS_FLASH_CALLBACK_SUCCESS).toBe(
      keccak256(Buffer.from("IStaticsFlashBorrower.onStaticsFlashLoan")),
    );
    expect(STATICS_FLASH_ASSET_CALLBACK_SUCCESS).toBe(
      keccak256(Buffer.from("IStaticsFlashAssetBorrower.onStaticsFlashLoanAsset")),
    );
  });

  it("decodes wallet holder reward claims", () => {
    expect(encodeEventArgs("BasketHolderRewardClaimed", {
      account: receiver, basketId: 7n, asset: assetB, amount: 23n,
    })).toMatchObject({
      eventName: "BasketHolderRewardClaimed",
      args: { account: receiver, basketId: 7n, asset: assetB, amount: 23n },
    });
  });

  it("exposes position reward claims and terminal lifecycle calls", () => {
    expect(buildClaimRewardsCall(17n, [assetA, assetB], receiver, [0n, 0n])).toMatch(/^0x[0-9a-f]+$/);
    expect(
      decodeFunctionData({
        abi: staticsAbi,
        data: buildClaimBasketHolderRewardCall(7n, assetA),
      }),
    ).toEqual({
      functionName: "claimBasketHolderReward",
      args: [7n, assetA],
    });
    for (const functionName of [
      "basketHolderEarned",
      "basketHolderRewardReserve",
      "basketHolderThirdPartyClaimsAllowed",
      "rewardSelection",
      "rewardEligibilityDelay",
      "rewardEligibilityBucketSize",
      "unfundedSwapRewards",
      "fundedGlobalRewards",
      "outstandingGlobalRewardLiability",
    ]) {
      expect(
        staticsAbi.some((entry) => entry.type === "function" && entry.name === functionName),
      ).toBe(true);
    }
    const poolId = `0x${"11".repeat(32)}` as const;
    expect(
      decodeFunctionData({
        abi: staticsAbi,
        data: encodeFunctionData({
          abi: staticsAbi,
          functionName: "canAccrueBasketRewards",
          args: [poolId],
        }),
      }),
    ).toEqual({ functionName: "canAccrueBasketRewards", args: [poolId] });
    expect(
      decodeFunctionData({
        abi: staticsAbi,
        data: buildCreateAndStakeCall(10n ** 18n, receiver, [assetA, assetB]),
      }),
    ).toEqual({
      functionName: "createAndStake",
      args: [10n ** 18n, receiver, [assetA, assetB]],
    });
    expect(
      decodeFunctionData({ abi: staticsAbi, data: buildOptInRewardAssetsCall(17n, [assetA]) }).functionName,
    ).toBe("optInRewardAssets");
    expect(
      decodeFunctionData({ abi: staticsAbi, data: buildOptOutRewardAssetsCall(17n, [assetB]) }).functionName,
    ).toBe("optOutRewardAssets");
    expect(
      decodeFunctionData({ abi: staticsAbi, data: buildSettlePublicSwapRewardsCall(assetA, 25n) }),
    ).toEqual({ functionName: "settlePublicSwapRewards", args: [assetA, 25n] });
    for (const eventName of ["SwapRewardCrystallized", "SwapRewardFunded"]) {
      expect(staticsAbi.some((entry) => entry.type === "event" && entry.name === eventName)).toBe(true);
    }
    expect(allowsExposureIncrease(BasketStatus.Active)).toBe(true);
    expect(allowsExposureIncrease(BasketStatus.Quarantined)).toBe(false);
    expect(allowsExposureIncrease(BasketStatus.ExitOnly)).toBe(false);
    expect(buildDecommissionBasketCall(7n)).toMatch(/^0x[0-9a-f]+$/);
  });

  it("exposes authoritative PositionNFT, collateral, and selected-reward interfaces", () => {
    const ownerRead = encodeFunctionData({
      abi: staticsAbi,
      functionName: "ownerOf",
      args: [17n],
    });
    expect(decodeFunctionData({ abi: staticsAbi, data: ownerRead })).toEqual({
      functionName: "ownerOf",
      args: [17n],
    });
    expect(
      decodeFunctionData({ abi: staticsAbi, data: buildCreatePositionCall(receiver) }),
    ).toEqual({ functionName: "createPosition", args: [receiver] });
    expect(
      staticsAbi.find(
        (entry) => entry.type === "function" && entry.name === "createPosition",
      ),
    ).toMatchObject({ stateMutability: "payable" });
    for (const functionName of [
      "createAndStake",
    ]) {
      expect(
        staticsAbi.find(
          (entry) => entry.type === "function" && entry.name === functionName,
        ),
      ).toMatchObject({ stateMutability: "payable" });
    }
    expect(
      staticsDollarPeripheryAbi.find(
        (entry) => entry.type === "function" && entry.name === "createAndStakeRiskShares",
      ),
    ).toMatchObject({ stateMutability: "payable" });
    expect(
      decodeFunctionData({
        abi: staticsAbi,
        data: buildSetPositionCreationFeeCall(10n ** 15n),
      }),
    ).toEqual({ functionName: "setPositionCreationFee", args: [10n ** 15n] });
    expect(
      staticsAbi.some(
        (entry) => entry.type === "function" && entry.name === "positionCreationFee",
      ),
    ).toBe(true);
    expect(
      staticsAbi.some(
        (entry) => entry.type === "event" && entry.name === "PositionCreated",
      ),
    ).toBe(true);
    expect(
      staticsAbi.some(
        (entry) => entry.type === "event" && entry.name === "PositionCreationFeePaid",
      ),
    ).toBe(true);
    for (const functionName of ["positionState", "isLegActive", "isPositionClosable"]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "function" && entry.name === functionName,
        ),
      ).toBe(true);
    }
    for (const functionName of [
      "positionPortfolioCounts",
      "globalRewardAssetsOfPosition",
      "riskSeriesIdsOfPosition",
      "morphoMarketIdsOfPosition",
    ]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "function" && entry.name === functionName,
        ),
      ).toBe(true);
      expect(
        staticsPositionPortfolioAbi.some(
          (entry) => entry.type === "function" && entry.name === functionName,
        ),
      ).toBe(true);
    }
    expect(POSITION_PORTFOLIO_MAX_PAGE_SIZE).toBe(100n);
    expect(
      staticsPositionPortfolioAbi.every((entry) => entry.type === "function"),
    ).toBe(true);
    const portfolioPageError = encodeErrorResult({
      abi: staticsPositionPortfolioErrorAbi,
      errorName: "InvalidPortfolioPageSize",
      args: [101n, POSITION_PORTFOLIO_MAX_PAGE_SIZE],
    });
    expect(
      decodeErrorResult({
        abi: staticsPositionPortfolioErrorAbi,
        data: portfolioPageError,
      }),
    ).toMatchObject({
      errorName: "InvalidPortfolioPageSize",
      args: [101n, POSITION_PORTFOLIO_MAX_PAGE_SIZE],
    });
    expect(
      staticsAbi.some(
        (entry) => entry.type === "function" && entry.name === "recoveryGracePeriod",
      ),
    ).toBe(true);
    for (const functionName of [
      "positionCount",
      "positionsOfOwner",
      "syncPositionOwnerIndex",
    ]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "function" && entry.name === functionName,
        ),
      ).toBe(true);
    }
    expect(
      decodeFunctionData({
        abi: staticsAbi,
        data: encodeFunctionData({
          abi: staticsAbi,
          functionName: "syncPositionOwnerIndex",
          args: [17n],
        }),
      }),
    ).toEqual({ functionName: "syncPositionOwnerIndex", args: [17n] });
    for (const eventName of ["PositionLegAttached", "PositionLegDetached", "PositionStateChanged"]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "event" && entry.name === eventName,
        ),
      ).toBe(true);
    }
    for (const eventName of ["PositionOwnerIndexSynced"]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "event" && entry.name === eventName,
        ),
      ).toBe(true);
    }
    for (const eventName of ["MetadataUpdate", "BatchMetadataUpdate"]) {
      expect(
        staticsAbi.some(
          (entry) => entry.type === "event" && entry.name === eventName,
        ),
      ).toBe(false);
    }
    expect(
      staticsAbi.some(
        (entry) => entry.type === "function" && entry.name === "positionKey",
      ),
    ).toBe(false);
    expect(
      staticsAbi.some(
        (entry) =>
          entry.type === "event" && entry.name === "BasketHolderRewardClaimed",
      ),
    ).toBe(true);

    const positionError = encodeErrorResult({
      abi: staticsPositionErrorAbi,
      errorName: "PositionHasActiveLegs",
      args: [17n, 2n],
    });
    expect(
      decodeErrorResult({ abi: staticsPositionErrorAbi, data: positionError }),
    ).toMatchObject({
      errorName: "PositionHasActiveLegs",
      args: [17n, 2n],
    });

    const feeError = encodeErrorResult({
      abi: staticsPositionErrorAbi,
      errorName: "IncorrectPositionCreationFee",
      args: [10n ** 15n, 0n],
    });
    expect(
      decodeErrorResult({ abi: staticsPositionErrorAbi, data: feeError }),
    ).toMatchObject({
      errorName: "IncorrectPositionCreationFee",
      args: [10n ** 15n, 0n],
    });

    const spendableError = encodeErrorResult({
      abi: staticsBasketWalletTokenAbi,
      errorName: "InsufficientSpendableBalance",
      args: [receiver, 10n, 8n],
    });
    expect(spendableError.slice(0, 10)).toBe("0x6b61c097");
    expect(decodeErrorResult({
      abi: staticsBasketWalletTokenAbi,
      data: spendableError,
    })).toMatchObject({ errorName: "InsufficientSpendableBalance", args: [receiver, 10n, 8n] });

    const lockError = encodeErrorResult({
      abi: staticsBasketWalletTokenAbi,
      errorName: "InvalidCreditLock",
      args: [receiver, 8n, 10n],
    });
    expect(lockError.slice(0, 10)).toBe("0x0b720ffa");
    expect(decodeErrorResult({
      abi: staticsBasketWalletTokenAbi,
      data: lockError,
    })).toMatchObject({ errorName: "InvalidCreditLock", args: [receiver, 8n, 10n] });

    const borrowerError = encodeErrorResult({
      abi: staticsLendingErrorAbi,
      errorName: "UnauthorizedBorrower",
      args: [17n, receiver],
    });
    expect(borrowerError.slice(0, 10)).toBe("0x957fc45d");
    expect(decodeErrorResult({
      abi: staticsLendingErrorAbi,
      data: borrowerError,
    })).toMatchObject({ errorName: "UnauthorizedBorrower", args: [17n, receiver] });

    const rewardError = encodeErrorResult({
      abi: staticsRewardsErrorAbi,
      errorName: "RewardAssetLimitExceeded",
      args: [17n],
    });
    expect(
      decodeErrorResult({ abi: staticsRewardsErrorAbi, data: rewardError }),
    ).toMatchObject({
      errorName: "RewardAssetLimitExceeded",
      args: [17n],
    });

    const tokenError = encodeErrorResult({
      abi: staticsTokenErrorAbi,
      errorName: "ERC20InsufficientAllowance",
      args: [receiver, 5n, 10n],
    });
    expect(
      decodeErrorResult({ abi: staticsTokenErrorAbi, data: tokenError }),
    ).toMatchObject({
      errorName: "ERC20InsufficientAllowance",
      args: [receiver, 5n, 10n],
    });
  });

  it("decodes the surviving position portfolio counts and Morpho market pages", () => {
    const counts: PositionPortfolioCounts = {
      globalRewardAssetCount: 3n,
      riskSeriesCount: 4n,
      morphoMarketCount: 5n,
    };
    for (const abi of [staticsAbi, staticsPositionPortfolioAbi]) {
      const encoded = encodeFunctionResult({
        abi,
        functionName: "positionPortfolioCounts",
        result: counts,
      });
      expect(decodeFunctionResult({
        abi,
        functionName: "positionPortfolioCounts",
        data: encoded,
      })).toEqual(counts);
    }

    const marketIds = [`0x${"11".repeat(32)}`, `0x${"22".repeat(32)}`] as const;
    const encodedPage = encodeFunctionResult({
      abi: staticsPositionPortfolioAbi,
      functionName: "morphoMarketIdsOfPosition",
      result: [marketIds, 2n],
    });
    expect(decodeFunctionResult({
      abi: staticsPositionPortfolioAbi,
      functionName: "morphoMarketIdsOfPosition",
      data: encodedPage,
    })).toEqual([marketIds, 2n]);
  });

  it("exposes canonical pools without a post-launch activation lifecycle", () => {
    expect(staticsAbi.some((entry) => entry.type === "function" && entry.name === "initializeCanonicalPool"))
      .toBe(false);
    expect(staticsAbi.some((entry) => entry.type === "function" && entry.name === "syncCanonicalPoolToManager"))
      .toBe(false);
    expect(staticsAbi.some((entry) => entry.type === "function" && entry.name === "checkpointCanonicalPool"))
      .toBe(false);
    expect(staticsAbi.some((entry) => entry.type === "function" && entry.name === "activateCanonicalPool"))
      .toBe(false);
  });

  it("exposes generic default and PoolId override fee administration", () => {
    expect(staticsAbi.some((item) => item.type === "function" && item.name === "defaultProtocolPoolFeeRate"))
      .toBe(true);
    expect(staticsAbi.some((item) => item.type === "function" && item.name === "clearProtocolPoolFeeRate"))
      .toBe(true);
    expect(staticsAbi.some((item) => item.type === "function" && item.name === "canonicalPoolFeeRate"))
      .toBe(false);
    expect(staticsAbi.some((item) => item.type === "function" && item.name === "setSwapFeeConfiguration"))
      .toBe(false);
    expect(staticsSwapFeeHookAbi.some((item) => item.type === "event" && item.name === "PoolFeeRateSet"))
      .toBe(true);
    expect(staticsSwapFeeHookAbi.some((item) => item.type === "function" && item.name === "permanentLiquidityMath"))
      .toBe(false);
  });

  it("encodes Genesis, checkpoint, creator, and partner actions", () => {
    expect(decodeFunctionData({ abi: staticsAbi, data: buildCheckpointRewardAssetsCall([assetA, assetB]) }))
      .toMatchObject({ functionName: "checkpointRewardAssets" });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildLinkGenesisCall(7n, 9n) }))
      .toEqual({ functionName: "linkGenesis", args: [7n, 9n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildUnlinkGenesisCall(7n, 9n) }))
      .toEqual({ functionName: "unlinkGenesis", args: [7n, 9n] });
    expect(decodeFunctionData({ abi: genesisActivationRegistryAbi, data: buildActivateGenesisCall(7n, 4) }))
      .toEqual({ functionName: "activate", args: [7n, 4] });
    expect(() => buildActivateGenesisCall(7n, 0)).toThrow("target Genesis tier");
    expect(decodeFunctionData({ abi: staticsAbi, data: buildRegisterGenesisRewardsCall(9n) }))
      .toEqual({ functionName: "registerGenesis", args: [9n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildAccrueGenesisRewardsCall() }))
      .toEqual({ functionName: "accrueGenesisRewards", args: undefined });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClaimGenesisRewardsCall(9n, assetA, receiver) }))
      .toEqual({ functionName: "claimGenesisRewards", args: [9n, assetA, receiver] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClaimGenesisOwnerRewardsCall(assetA, receiver) }))
      .toEqual({ functionName: "claimGenesisOwnerRewards", args: [assetA, receiver] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClaimGenesisTreasuryRewardsCall(assetA, receiver) }))
      .toEqual({ functionName: "claimGenesisTreasuryRewards", args: [assetA, receiver] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClaimAllGenesisRewardsCall([8n, 9n], receiver) }))
      .toEqual({ functionName: "claimAllGenesisRewards", args: [[8n, 9n], receiver] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClaimAllGenesisTreasuryRewardsCall(receiver) }))
      .toEqual({ functionName: "claimAllGenesisTreasuryRewards", args: [receiver] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSetGenesisRewardShareBpsCall(5_000) }))
      .toEqual({ functionName: "setGenesisRewardShareBps", args: [5_000] });
    expect(() => buildSetGenesisRewardShareBpsCall(10_001)).toThrow("0 through 10000 BPS");
    const revenuePoolId = `0x${"33".repeat(32)}` as const;
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildClaimCreatorRevenueCall(revenuePoolId, assetA, receiver, 5n),
    })).toEqual({ functionName: "claimCreatorRevenue", args: [revenuePoolId, assetA, receiver, 5n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildDistributePartnerRevenueCall(receiver, assetA) }))
      .toEqual({ functionName: "distributePartnerRevenue", args: [receiver, assetA] });
    expect(staticsGenesisAbi.some((entry) => entry.type === "event" && entry.name === "ConsecutiveTransfer"))
      .toBe(true);
    expect(staticsTokenAbi.some((entry) => entry.type === "function" && entry.name === "FIXED_SUPPLY"))
      .toBe(true);
    expect(decodeErrorResult({ abi: staticsGenesisErrorAbi, data: encodeErrorResult({ abi: staticsGenesisErrorAbi, errorName: "GenesisLinkMismatch", args: [7n, 9n] }) }).errorName)
      .toBe("GenesisLinkMismatch");
    expect(decodeErrorResult({ abi: staticsProtocolRevenueErrorAbi, data: encodeErrorResult({ abi: staticsProtocolRevenueErrorAbi, errorName: "NoCreatorRevenue", args: [receiver, assetA] }) }).errorName)
      .toBe("NoCreatorRevenue");
  });

  it("matches the current Statics Morpho interface surface", () => {
    const functionNames = [
      "initializeMorphoIntegration",
      "registerMorphoMarket",
      "setMorphoMarketMode",
      "setMorphoSyncBountyBps",
      "setMorphoPerformanceFeeConfig",
      "deployMorphoCollateral",
      "recallMorphoCollateral",
      "withdrawUntrackedMorphoCollateral",
      "borrowMorphoUsd",
      "repayMorphoUsd",
      "syncMorpho",
      "syncMorphoForModule",
      "liquidateMorphoAndSync",
      "claimMorphoSyncBounties",
      "recoverMorphoAccountToken",
      "routeMorphoPerformanceFee",
      "quoteMorphoPerformanceFee",
      "morpho",
      "morphoUsdStx",
      "morphoAccount",
      "morphoMarket",
      "morphoPositionMarket",
      "morphoMarketIdsOfPosition",
      "enforceMorphoAccountEmpty",
      "morphoSyncBountyBps",
      "morphoSyncBounty",
      "morphoPerformanceFeeConfig",
    ];
    const eventNames = [
      "MorphoIntegrationInitialized",
      "MorphoMarketRegistered",
      "MorphoMarketModeChanged",
      "MorphoAccountDeployed",
      "MorphoAccountTokenRecovered",
      "MorphoCollateralDeployed",
      "MorphoCollateralRecalled",
      "MorphoSurplusWithdrawn",
      "MorphoBorrowed",
      "MorphoRepaid",
      "MorphoSynchronized",
      "MorphoLiquidatedAndSynchronized",
      "MorphoSyncBountyUpdated",
      "MorphoSyncBountyClaimed",
      "MorphoPerformanceFeeConfigured",
      "MorphoPerformanceFeeRouted",
    ];
    for (const name of functionNames) {
      expect(staticsAbi.some((entry) => entry.type === "function" && entry.name === name), name).toBe(true);
    }
    for (const name of eventNames) {
      expect(staticsAbi.some((entry) => entry.type === "event" && entry.name === name), name).toBe(true);
    }
    const beneficiaryError = encodeErrorResult({
      abi: staticsMorphoErrorAbi,
      errorName: "NotMorphoRecoveryBeneficiary",
      args: [7n, sourceToken, receiver],
    });
    expect(decodeErrorResult({ abi: staticsMorphoErrorAbi, data: beneficiaryError })).toMatchObject({
      errorName: "NotMorphoRecoveryBeneficiary",
      args: [7n, sourceToken, receiver],
    });
    for (const name of [
      "InvalidAmount",
      "InvalidReceiver",
      "InsufficientUntrackedCollateral",
      "IncompatibleTokenTransfer",
      "MorphoAccountNotDeployed",
      "MinimumRecoveryNotMet",
      "MorphoNotInitialized",
      "InvalidMarket",
    ]) {
      expect(staticsMorphoErrorAbi.some((entry) => entry.type === "error" && entry.name === name), name).toBe(true);
    }
  });

  it("encodes PNFT Morpho borrower and direct lender actions", () => {
    const marketId = `0x${"11".repeat(32)}` as const;
    const params = { loanToken: assetA, collateralToken: basketToken, oracle: assetB, irm: receiver, lltv: 770_000_000_000_000_000n };
    expect(decodeFunctionData({ abi: staticsAbi, data: buildDeployMorphoCollateralCall(7n, marketId, 10n) }))
      .toEqual({ functionName: "deployMorphoCollateral", args: [7n, marketId, 10n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildRecallMorphoCollateralCall(7n, marketId, 4n) }))
      .toEqual({ functionName: "recallMorphoCollateral", args: [7n, marketId, 4n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildWithdrawUntrackedMorphoCollateralCall(7n, marketId, 2n, receiver) }))
      .toEqual({ functionName: "withdrawUntrackedMorphoCollateral", args: [7n, marketId, 2n, receiver] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildBorrowMorphoUsdCall(7n, marketId, 5n, 6n, receiver) }))
      .toEqual({ functionName: "borrowMorphoUsd", args: [7n, marketId, 5n, 6n, receiver] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildRepayMorphoUsdCall(7n, marketId, 0n, 6n, 7n) }))
      .toEqual({ functionName: "repayMorphoUsd", args: [7n, marketId, 0n, 6n, 7n] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildSyncMorphoCall(7n, marketId) }))
      .toEqual({ functionName: "syncMorpho", args: [7n, marketId] });
    expect(decodeFunctionData({ abi: staticsAbi, data: buildClaimMorphoSyncBountiesCall([assetA], receiver) }))
      .toEqual({ functionName: "claimMorphoSyncBounties", args: [[assetA], receiver] });
    expect(decodeFunctionData({
      abi: staticsAbi,
      data: buildRecoverMorphoAccountTokenCall(7n, sourceToken, 8n, receiver, 7n),
    })).toEqual({
      functionName: "recoverMorphoAccountToken",
      args: [7n, sourceToken, 8n, receiver, 7n],
    });
    const encodedRecoveryResult = encodeFunctionResult({
      abi: staticsAbi,
      functionName: "recoverMorphoAccountToken",
      result: 7n,
    });
    expect(decodeFunctionResult({
      abi: staticsAbi,
      functionName: "recoverMorphoAccountToken",
      data: encodedRecoveryResult,
    })).toBe(7n);
    expect(() => buildRecoverMorphoAccountTokenCall(7n, sourceToken, 8n, receiver, 0n)).not.toThrow();
    const recovered = encodeEventArgs("MorphoAccountTokenRecovered", {
      positionId: 7n,
      token: sourceToken,
      receiver,
      amount: 8n,
      received: 7n,
    });
    expect(recovered.args).toMatchObject({
      positionId: 7n,
      token: sourceToken,
      receiver,
      amount: 8n,
      received: 7n,
    });
    expect(decodeFunctionData({ abi: morphoBlueAbi, data: buildMorphoSupplyCall(params, 100n, 0n, receiver) }))
      .toEqual({ functionName: "supply", args: [params, 100n, 0n, receiver, "0x"] });
    expect(decodeFunctionData({ abi: morphoBlueAbi, data: buildMorphoWithdrawCall(params, 0n, 90n, receiver, receiver) }))
      .toEqual({ functionName: "withdraw", args: [params, 0n, 90n, receiver, receiver] });
    expect(() => buildRepayMorphoUsdCall(7n, marketId, 1n, 1n, 1n)).toThrow("repay assets or shares");
    expect(() => buildRepayMorphoUsdCall(7n, marketId, -1n, 0n, 1n)).toThrow("cannot be negative");
    expect(() => buildRepayMorphoUsdCall(7n, marketId, 0n, -1n, 1n)).toThrow("cannot be negative");
    expect(() => buildRecoverMorphoAccountTokenCall(7n, sourceToken, 0n, receiver, 0n))
      .toThrow("recovery amount must be positive");
    expect(() => buildRecoverMorphoAccountTokenCall(7n, sourceToken, 1n, receiver, -1n))
      .toThrow("recovery minimum cannot be negative");
    expect(() => buildMorphoSupplyCall(params, 0n, 0n, receiver)).toThrow("supply assets or shares");
    expect(() => buildMorphoWithdrawCall(params, 0n, 0n, receiver, receiver))
      .toThrow("withdraw assets or shares");
  });

  it("quotes Morpho balances and health with conservative rounding", () => {
    const market = {
      totalSupplyAssets: 1_000n,
      totalSupplyShares: 1_000_000_000n,
      totalBorrowAssets: 401n,
      totalBorrowShares: 400_000_000n,
      lastUpdate: 1n,
      fee: 0n,
    };
    const position = { supplyShares: 100_000_000n, borrowShares: 100_000_000n, collateral: 500n };
    expect(morphoSupplyAssets(position, market)).toBe(100n);
    expect(morphoBorrowAssets(position, market)).toBe(101n);
    expect(() => morphoBorrowAssets(position, { ...market, totalBorrowAssets: 0n }))
      .toThrow("borrow totals must be positive when borrow shares are nonzero");
    expect(() => morphoBorrowAssets(position, { ...market, totalBorrowShares: 0n }))
      .toThrow("borrow totals must be positive when borrow shares are nonzero");
    expect(morphoBorrowAssets({ borrowShares: 0n }, { ...market, totalBorrowAssets: 0n, totalBorrowShares: 0n }))
      .toBe(0n);
    const youngMarket = {
      ...market,
      totalSupplyAssets: 10n,
      totalSupplyShares: 10_000_000n,
      totalBorrowAssets: 3n,
      totalBorrowShares: 1_000_000n,
    };
    const youngPosition = { supplyShares: 0n, borrowShares: 1_000_000n, collateral: 10n };
    expect(morphoBorrowAssets(youngPosition, youngMarket)).toBe(2n);
    expect(quoteMorphoHealth({
      position: youngPosition,
      market: youngMarket,
      oraclePrice: 10n ** 36n,
      lltv: 500_000_000_000_000_000n,
    })).toMatchObject({
      borrowedAssets: 2n,
      borrowHeadroomAssets: 3n,
      healthFactorWad: 2_500_000_000_000_000_000n,
    });
    expect(quoteMorphoHealth({
      position,
      market,
      oraclePrice: 10n ** 36n,
      lltv: 770_000_000_000_000_000n,
    })).toEqual({
      suppliedAssets: 100n,
      borrowedAssets: 101n,
      availableLiquidity: 599n,
      utilizationWad: 401_000_000_000_000_000n,
      maximumBorrowAssets: 385n,
      borrowHeadroomAssets: 284n,
      healthFactorWad: 3_811_881_188_118_811_881n,
    });
  });

  it("quotes and encodes bounded wallet-funded v4 position creation", () => {
    const liquidity = maximumLiquidityForAmounts(Q96, -887_270, 887_270, 100n, 100n);
    expect(liquidity).toBeGreaterThan(0n);
    const quoted = quoteRangeAmounts(Q96, -887_270, 887_270, liquidity);
    expect(quoted.amount0).toBeLessThanOrEqual(100n);
    expect(quoted.amount1).toBeLessThanOrEqual(100n);

    const approval = buildApproveV4PositionCall(receiver, 23n);
    expect(decodeFunctionData({ abi: v4PositionManagerReadAbi, data: approval }).functionName)
      .toBe("approve");
    const permit2Approval = buildPermit2ApproveCall(assetA, receiver, 100n, 1_700_003_600);
    expect(decodeFunctionData({ abi: permit2AllowanceAbi, data: permit2Approval }).functionName)
      .toBe("approve");
    const mint = buildMintV4PositionCall({
      poolKey: {
        currency0: assetA,
        currency1: basketToken,
        fee: 0,
        tickSpacing: 10,
        hooks: receiver,
      },
      tickLower: -887_270,
      tickUpper: 887_270,
      liquidity,
      amount0Max: 100n,
      amount1Max: 100n,
      recipient: receiver,
      deadline: 1_700_003_600n,
    });
    expect(decodeFunctionData({ abi: v4PositionManagerReadAbi, data: mint }).functionName)
      .toBe("modifyLiquidities");
  });

  it("builds canonical v4 quotes and Permit2-backed exact-input swaps", () => {
    const poolKey = {
      currency0: assetA,
      currency1: basketToken,
      fee: 0,
      tickSpacing: 10,
      hooks: receiver,
    };
    const quote = buildQuoteV4ExactInputSingleCall(poolKey, true, 100n);
    expect(decodeFunctionData({ abi: v4QuoterAbi, data: quote })).toEqual({
      functionName: "quoteExactInputSingle",
      args: [{ poolKey, zeroForOne: true, exactAmount: 100n, hookData: "0x" }],
    });

    const permitSingle: Permit2PermitSingle = {
      details: {
        token: assetA,
        amount: 100n,
        expiration: 1_700_001_200,
        nonce: 3,
      },
      spender: receiver,
      sigDeadline: 1_700_001_200n,
    };
    const permitTypedData = buildPermit2PermitTypedData(46630, robinhoodChain.contracts.permit2.address, permitSingle);
    expect(hashTypedData(permitTypedData)).toMatch(/^0x[0-9a-f]{64}$/);

    const execution = buildV4ExactInputSingleSwap({
      router: receiver,
      poolKey,
      zeroForOne: true,
      amountIn: 100n,
      amountOutMinimum: 95n,
      deadline: 1_700_001_200n,
      permit: {
        permitSingle,
        signature: `0x${"11".repeat(65)}`,
      },
    });
    expect(execution.target).toBe(receiver);
    expect(execution.value).toBe(0n);

    const decoded = decodeFunctionData({ abi: universalRouterAbi, data: execution.calldata });
    expect(decoded.functionName).toBe("execute");
    expect(decoded.args[0]).toBe("0x0a10");
    expect(decoded.args[2]).toBe(1_700_001_200n);

    const [decodedPermit] = decodeAbiParameters(
      parseAbiParameters(
        "((address token,uint160 amount,uint48 expiration,uint48 nonce) details,address spender,uint256 sigDeadline) permitSingle,bytes signature",
      ),
      decoded.args[1][0],
    );
    expect(decodedPermit).toEqual(permitSingle);

    const [actions, actionParams] = decodeAbiParameters(
      parseAbiParameters("bytes actions,bytes[] params"),
      decoded.args[1][1],
    );
    expect(actions).toBe("0x060c0f");

    const [swapParams] = decodeAbiParameters(
      parseAbiParameters(
        "((address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) poolKey,bool zeroForOne,uint128 amountIn,uint128 amountOutMinimum,uint256 minHopPriceX36,bytes hookData)",
      ),
      actionParams[0],
    );
    expect(swapParams).toEqual({
      poolKey,
      zeroForOne: true,
      amountIn: 100n,
      amountOutMinimum: 95n,
      minHopPriceX36: 0n,
      hookData: "0x",
    });
    expect(decodeAbiParameters(
      parseAbiParameters("address currency,uint256 amount"),
      actionParams[1],
    )).toEqual([assetA, 100n]);
    expect(decodeAbiParameters(
      parseAbiParameters("address currency,uint256 minimumAmount"),
      actionParams[2],
    )).toEqual([basketToken, 95n]);
  });

  it("builds reviewed native-input and native-output router plans", () => {
    const poolKey = {
      currency0: assetA,
      currency1: basketToken,
      fee: 3_000,
      tickSpacing: 100,
      hooks: receiver,
    };
    expect(v4PoolId(poolKey)).toMatch(/^0x[0-9a-f]{64}$/);

    const nativeInput = buildV4ExactInputSingleSwap({
      router: receiver,
      poolKey,
      zeroForOne: true,
      amountIn: 100n,
      amountOutMinimum: 95n,
      deadline: 1_700_001_200n,
      settlement: { input: "native", output: "erc20", wrappedNative: assetA },
    });
    expect(nativeInput.value).toBe(100n);
    const decodedInput = decodeFunctionData({ abi: universalRouterAbi, data: nativeInput.calldata });
    expect(decodedInput.args[0]).toBe("0x0b10");
    expect(decodeAbiParameters(
      parseAbiParameters("address recipient,uint256 amount"),
      decodedInput.args[1][0],
    )).toEqual(["0x0000000000000000000000000000000000000002", 100n]);
    const [inputActions, inputParams] = decodeAbiParameters(
      parseAbiParameters("bytes actions,bytes[] params"),
      decodedInput.args[1][1],
    );
    expect(inputActions).toBe("0x060b0f");
    expect(decodeAbiParameters(
      parseAbiParameters("address currency,uint256 amount,bool payerIsUser"),
      inputParams[1],
    )).toEqual([assetA, 100n, false]);

    const nativeOutput = buildV4ExactInputSingleSwap({
      router: receiver,
      poolKey,
      zeroForOne: false,
      amountIn: 100n,
      amountOutMinimum: 95n,
      deadline: 1_700_001_200n,
      settlement: { input: "erc20", output: "native", wrappedNative: assetA },
    });
    expect(nativeOutput.value).toBe(0n);
    const decodedOutput = decodeFunctionData({ abi: universalRouterAbi, data: nativeOutput.calldata });
    expect(decodedOutput.args[0]).toBe("0x100c");
    const [outputActions, outputParams] = decodeAbiParameters(
      parseAbiParameters("bytes actions,bytes[] params"),
      decodedOutput.args[1][0],
    );
    expect(outputActions).toBe("0x060c0e");
    expect(decodeAbiParameters(
      parseAbiParameters("address currency,address recipient,uint256 amount"),
      outputParams[2],
    )).toEqual([assetA, "0x0000000000000000000000000000000000000002", 0n]);
    expect(decodeAbiParameters(
      parseAbiParameters("address recipient,uint256 amountMinimum"),
      decodedOutput.args[1][1],
    )).toEqual(["0x0000000000000000000000000000000000000001", 95n]);

    expect(() => buildV4ExactInputSingleSwap({
      router: receiver,
      poolKey,
      zeroForOne: true,
      amountIn: 100n,
      amountOutMinimum: 95n,
      deadline: 1_700_001_200n,
      settlement: { input: "native", output: "erc20", wrappedNative: basketToken },
    })).toThrow("native input must be the configured wrapped-native pool currency");
  });

  it("rejects a Permit2 signature for a different swap authority", () => {
    expect(() => buildV4ExactInputSingleSwap({
      router: receiver,
      poolKey: {
        currency0: assetA,
        currency1: basketToken,
        fee: 0,
        tickSpacing: 10,
        hooks: receiver,
      },
      zeroForOne: true,
      amountIn: 100n,
      amountOutMinimum: 95n,
      deadline: 1_700_001_200n,
      permit: {
        permitSingle: {
          details: {
            token: assetA,
            amount: 100n,
            expiration: 1_700_001_200,
            nonce: 3,
          },
          spender: assetB,
          sigDeadline: 1_700_001_200n,
        },
        signature: `0x${"11".repeat(65)}`,
      },
    })).toThrow("Permit2 spender must be the Universal Router");
  });

  it("encodes the typed Statics Dollar ETH and ordinary exit paths", () => {
    const deposit = buildDepositETHTransaction(2n * 10n ** 18n, receiver, receiver, 1n, 1n);
    const depositDecoded = decodeFunctionData({ abi: staticsAbi, data: deposit.data });
    expect(depositDecoded.functionName).toBe("depositETH");
    expect(deposit.data.slice(0, 10)).toBe("0xbe1a35f6");
    expect(deposit.value).toBe(2n * 10n ** 18n);

    const recombine = buildRecombineToWETHCall(3n, 100n, 101n, receiver, 99n);
    const recombineDecoded = decodeFunctionData({ abi: staticsAbi, data: recombine });
    expect(recombineDecoded.functionName).toBe("recombineToWETH");
    expect(recombine.slice(0, 10)).toBe("0xa9824eaa");
    expect(recombineDecoded.args).toEqual([3n, 100n, 101n, receiver, 99n]);

    const permitSignature: PermitSignature = {
      value: 100n,
      deadline: 1_700_003_600n,
      v: 27,
      r: "0x1111111111111111111111111111111111111111111111111111111111111111",
      s: "0x2222222222222222222222222222222222222222222222222222222222222222",
    };
    const permitRecombine = buildRecombineToWETHWithPermitCall(
      3n,
      100n,
      101n,
      receiver,
      99n,
      permitSignature,
    );
    const permitDecoded = decodeFunctionData({ abi: staticsAbi, data: permitRecombine });
    expect(permitDecoded.functionName).toBe("recombineToWETHWithPermit");
    expect(permitDecoded.args).toEqual([3n, 100n, 101n, receiver, 99n, permitSignature]);

    const permitEthRecombine = buildRecombineToETHWithPermitCall(
      3n,
      100n,
      101n,
      receiver,
      99n,
      permitSignature,
    );
    expect(decodeFunctionData({ abi: staticsAbi, data: permitEthRecombine }).functionName)
      .toBe("recombineToETHWithPermit");
  });

  it("encodes pegged wrapper and protocol revenue paths", () => {
    const mint = buildMintPeggedCall(2n, 100n, 101n, receiver);
    const mintDecoded = decodeFunctionData({ abi: staticsAbi, data: mint });
    expect(mintDecoded.functionName).toBe("mintPegged");
    expect(mint.slice(0, 10)).toBe("0x8a27ba67");
    expect(mintDecoded.args).toEqual([2n, 100n, 101n, receiver]);

    const permitSignature: PermitSignature = {
      value: 101n,
      deadline: 1_700_003_600n,
      v: 27,
      r: "0x1111111111111111111111111111111111111111111111111111111111111111",
      s: "0x2222222222222222222222222222222222222222222222222222222222222222",
    };
    const permitTypedData = buildErc20PermitTypedData({
      tokenName: "USDG",
      chainId: 46630,
      token: assetA,
      owner: receiver,
      spender: basketToken,
      value: 101n,
      nonce: 4n,
      deadline: permitSignature.deadline,
    });
    expect(hashTypedData(permitTypedData)).toMatch(/^0x[0-9a-f]{64}$/);

    const permitMint = buildMintPeggedWithPermitCall(2n, 100n, 101n, receiver, permitSignature);
    expect(decodeFunctionData({ abi: staticsAbi, data: permitMint })).toEqual({
      functionName: "mintPeggedWithPermit",
      args: [2n, 100n, 101n, receiver, permitSignature],
    });

    const redeem = buildRedeemPeggedCall(2n, 100n, 99n, receiver);
    const redeemDecoded = decodeFunctionData({ abi: staticsAbi, data: redeem });
    expect(redeemDecoded.functionName).toBe("redeemPegged");
    expect(redeem.slice(0, 10)).toBe("0x7f6636e2");
    expect(redeemDecoded.args).toEqual([2n, 100n, 99n, receiver]);

    const permitRedeem = buildRedeemPeggedWithPermitCall(2n, 100n, 99n, receiver, permitSignature);
    expect(decodeFunctionData({ abi: staticsAbi, data: permitRedeem })).toEqual({
      functionName: "redeemPeggedWithPermit",
      args: [2n, 100n, 99n, receiver, permitSignature],
    });

    const claim = buildClaimPeggedProtocolRevenueCall(2n, 7n, receiver);
    const claimDecoded = decodeFunctionData({ abi: staticsAbi, data: claim });
    expect(claimDecoded.functionName).toBe("claimPeggedProtocolRevenue");
    expect(claimDecoded.args).toEqual([2n, 7n, receiver]);
  });

  it("encodes the fixed testnet faucet claim", () => {
    expect(
      decodeFunctionData({
        abi: staticsTestnetFaucetAbi,
        data: buildTestnetFaucetClaimCall(),
      }),
    ).toEqual({ functionName: "claim", args: undefined });
  });
});
