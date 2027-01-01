# Statics SDK

This package mirrors Statics static-basket rounding, builds calldata for the
single user-facing `StaticsDiamond`, and defines an adapter for sourcing or
selling basket constituents.

## Check ABI parity

In a clean Statics protocol checkout, initialize the contract dependencies and
run `forge build` with the repository's Foundry toolchain. The baseline for this
check is protocol commit `eed7bc8a9daf2c9e27869c37686291a8c7470b94`. From the SDK
checkout with Node.js 22, point `STATICS_PROTOCOL_OUT` at the resulting Foundry
`out` directory and run:

```sh
npm ci --ignore-scripts
npm run build
npm run test:abi-parity -- "$STATICS_PROTOCOL_OUT"
```

The check compares the SDK's curated ABI exports with compiled Diamond,
facet, and selected contract artifacts. It checks function inputs and
outputs, tuple fields, mutability, and event indexing. Standalone parameter
labels can differ. It verifies the swap callback in both directions and
takes the manually emitted gauge allocation event from its Solidity interface.
The check covers ABI declarations, with deployment selectors and live
compatibility outside its scope.

## Standalone Genesis launch

The SDK also exposes the standalone Genesis contracts that launch before the
full Diamond: the fixed 1 billion-supply Doppler ERC-20, the 5,555-token Genesis
collection and fixed-price vault, the permanent activation registry and fee
receiver, and the temporary launch reward distributor. The exported calldata
builders cover Genesis acquisition, redemption, activation, registration, and
both NFT-owned and crystallized previous-owner reward claims.

After the full-protocol handoff, use the Diamond builders ending in
`GenesisRewardsCall` for the permanent reward interval. Launch-era claims stay
on `GenesisLaunchDistributor`; they are not migrated. Permanent registration
follows the Genesis token across transfer, while activation resets to Tier 0
and prior-owner rewards crystallize separately.

The claim-all builders accept the Genesis IDs currently owned by the caller and
claim their attached rewards plus all crystallized prior-owner credits across
STATICS and WETH. The contracts harvest once before settlement and transfer
each nonzero asset once. Use an empty Genesis ID list for an owner-credit-only
claim. Launch and permanent claim-all calls remain separate after handoff.

The stock Doppler Multicurve initializer assigns 5% of fees earned by its
launch positions to the Doppler/Airlock owner and 95% to the permanent Statics
fee receiver. The exported share constants and module bindings describe that
standard beneficiary path; no separate post-swap fee module is involved.
Receiver attribution is monotonic, allowing an NFT transfer to checkpoint fees
already harvested for the distributor without moving or calling either reward
token inside the ERC-721 transfer hook.

`DOPPLER_GENESIS_FIXTURE` is deliberately marked `productionApproved: false`.
Its four curves allocate 50%, 25%, 24%, and 1% of the 800 million-token public
inventory across 44 Multicurve positions. It exists for fork testing and launch
simulation; it is not an approved production price curve. The exported Doppler
module addresses are integration dependencies, not deployed Statics contract
addresses. Production Statics addresses must come from a finalized deployment
manifest.

The fixed accounting constants distinguish the 200 million-token treasury
allocation from the 800 million-token Doppler inventory. All 5,555 Genesis NFTs
start in the vault, each representing a fixed 180,000 STATICS redemption claim
plus, after the immutable Genesis Epoch, a 1/5,555 share of a permanent native
ETH reserve. The 5,555 * 180,000 = 999,900,000-STATICS full backing leaves the
remaining 100,000 STATICS as unpaired supply for the public Doppler market and
treasury, not a Genesis backing residual.

During the Genesis Epoch (`block.timestamp < genesisEpochEnd`) a buy costs
exactly 180,000 STATICS plus the native acquisition fee. The reserve buy-in is
waived, the fee permanently enters the reserve, and redemption returns exactly
180,000 STATICS with zero native value. After the epoch a buy additionally
charges a reserve buy-in of `ceil(reserveETH / 5_554)`; the buy-in and native
acquisition fee both permanently enter the reserve, while redemption additionally
pays `floor(reserveETH / 5_555)`. `buildBuyGenesisTransaction`'s native `value`
is a maximum: the vault refunds any excess on-chain, so read
`quoteGenesisPurchase().requiredNative` immediately before building.
`buildDonateGenesisReserveTransaction` performs a permissionless, irreversible
reserve capitalization; the reserve has no withdrawal path. The fee receiver
splits a configurable `reserveShareBps` (0..10,000) of harvested WETH into the
reserve — unwrapping and donating atomically — and attributes all STATICS and
the WETH remainder to the active distributor. Activation forwards its exact
STATICS cost to the treasury and never burns STATICS.

`splitSwapFee` mirrors the bilateral swap-fee split across protocol-owned
liquidity, eligible BasketToken wallets, global Statics stakers, the fixed
5% pool creator, and treasury. The configurable class shares always total 9,500
basis points and the creator share is a fixed 500. Treasury receives division
dust. An unavailable wallet-holder allocation redirects to treasury.
An unavailable Statics-staker allocation redirects to treasury. The creator
share never falls back.

## Phase 2 baskets and conversion

`quoteMint` and `quoteRedeem` select the greatest qualifying static fee tier
and reproduce the aggregate-supply rounding used onchain. Use the Diamond's
quotes when building transactions against current supply. Pass constituent amounts
in basket order to `buildMintCall`, `buildRedeemCall`, and
`buildRedeemImpairedCall`. These builders and `buildExtendCall` take bigint
arrays and encode the contract's packed bytes. For direct ABI use,
`packBasketAmounts` writes one minimum width byte followed by 1–16 raw
unsigned big-endian amounts at that width. Quotes and return amounts are arrays.

Mint and redemption fees accrue in constituent assets. Governance sets one holder share per basket
with `buildSetBasketMintRedemptionStakerShareBpsCall`. That share defaults to
100%, with the remainder going to Treasury. Treasury receives the full fee
when the basket has no eligible wallet shares or the constituent cannot be rewarded.

Wallet reward reads and claim builders are available from `@statics-protocol/sdk/basket-wallet`.
Read `walletEligibility` from the BasketToken's reward ledger for pending shares
and their exact eligibility time. Use `basketHolderEarned` per asset, then
select the payouts in one self claim. Bit 0 selects the BasketToken and bit 1
selects the first constituent. The result contains the BasketToken payout
followed by each constituent payout in basket order, with zero for unselected
positions. Historical credits remain claimable after exit. Third-party and
batch claims continue to select a single asset for each call.

```ts
import { buildBasketHolderRewardMask, buildClaimBasketHolderRewardsCall } from "@statics-protocol/sdk/basket-wallet";

const mask = buildBasketHolderRewardMask([0, 1], basket.assets.length);
const data = buildClaimBasketHolderRewardsCall(basketId, mask, basket.assets.length);
```

Read `spendableBalanceOf` before borrowing, transferring, or redeeming.
Each credit draw selects constituent amounts in raw token units. Pass the
immutable `basket.assets` order to the SDK. An open uses `increase: false`.
Use `increase: true` with its `loanId` to add principal before maturity, including
when the loan ID is zero.

```ts
import { buildBorrowCall, buildRepayCall, quoteBorrow } from "@statics-protocol/sdk/basket-wallet";

const selection = {
  basketId,
  increase: false,
  gross: [{ asset: constituent, amount: 10_000n }],
} as const;
const preview = await quoteBorrow(client, diamond, borrower, basket.assets, selection);

// Obtain borrower consent for both limits after showing the preview.
const borrowData = buildBorrowCall(basket.assets, {
  ...selection,
  maxLockedShares: approvedTotalLock,
  maxReleasedBackingUsed: approvedAssetCaps,
}, borrower);

const repayData = buildRepayCall(loanId, basket.assets, [{ asset: constituent, amount: 2_000n }]);
```

`preview` shows gross and net amounts, in-kind fees, total resulting lock,
per-asset released backing use, and both current and maximum recovery burns.
Omitted backing caps authorize zero for those assets. Repayment can come from
any payer. For full repayment, use the current healthy `principals` vector
from `readWalletLoan` and pair it with the returned assets. A stale overpayment
reverts. Use `readWalletCredit` for recorded and required locks, spendable shares,
and released backing, `buildOffsetCall` to reduce a loan with matching backing,
and `buildClaimReleasedCall` to withdraw free backing. Index
`WalletCreditLockChanged` from both the Diamond and the BasketToken. The
BasketToken emits the lock reduction it performs during a debit after
impairment. Simulate the prepared calldata before submission.

Use `readBasketCreationConfigurationHash` to read the commitment from the Diamond,
then `buildPrepareBasketTokenCall` to prepare the token. After verifying the
token, finalize it with `buildCreatePreparedBasketTransaction`, or use
`buildCreateStagedBasketTransaction` and `buildContinueBasketLaunchTransaction`
for bounded batches. Only the first creation transaction pays the basket fee.
Each batch pays the POL activation fee only for the pools it activates.

Use `quoteBasketConversion` from `@statics-protocol/sdk/basket-conversion` to
prepare exact-share USDG buys or sells through the direct zap or typed router.
Pass caller-supplied v4 paths or load the onchain preset. Preset quotes commit
to the exact paths read for that market and direction. The quote includes the
paths, constituent fees, spending bounds, and any approval calldata. A
sale checks spendable shares against wallet credit locks. Simulate the prepared
call after approval and immediately before submission. See the
[basket conversion guide](docs/basket-conversion.md).

`quoteBasketCreditConversion` prepares USDG borrowing, repayment and extension
through the Diamond. It returns the constituent amounts, per-route and
aggregate USDG bounds, and any USDG approval. Use
`simulateBasketCreditConversionQuote` before submission and
`validateBasketCreditConversionReceipt` after mining. See the
[USDG wallet credit guide](docs/basket-conversion.md#wallet-credit-in-usdg).

`buildCreateBasketTransaction` returns basket creation calldata and the native `value` that must accompany it. Callers should read the current
`creationFee()` and `protocolPolActivationFee()` from the Diamond immediately
before preparing the transaction and pass both amounts to the builder. Its native
value includes one activation fee for each pool selecting `activateManagedPol`.
The creation parameters include flat mint and redemption fee tiers, a basket
LTV no greater than the immutable 9,500-basis-point protocol maximum, and a
recovery penalty that fits inside the collateral remaining at that LTV.
Callers also provide a launch deadline; use a short quote lifetime so stale
initial prices cannot be executed later.

PositionNFT builders cover global staking, multi-asset reward claims, and
Morpho collateral and debt. Basket credit uses wallet-locked shares and a
separate loan ID for each loan.

The Morpho bindings distinguish tracked protocol collateral from arbitrary raw
tokens held at a position's `StaticsMorphoAccount`.
`buildRecallMorphoCollateralCall` withdraws tracked collateral from Morpho back
into its original Diamond custody ledger, subject to market health. In contrast,
`buildRecoverMorphoAccountTokenCall` is a PositionNFT-authorized sweep of a raw
ERC-20 account balance to a receiver while the NFT exists. Closing a position
records its final owner as the permanent recovery beneficiary, who retains the
same sweep authority after the NFT is burned; other callers revert with
`NotMorphoRecoveryBeneficiary`. The call accepts a minimum received amount and
does not recall collateral supplied to Morpho. Position portfolio counts include
`morphoMarketCount`, and `morphoMarketIdsOfPosition` provides bounded enumeration
of the position's current tracked markets. Read all pages at one block because
entries are removed when empty and ordering is not stable.

Do not supply Morpho loan tokens on behalf of a PositionNFT account. Such
`supplyShares` are not part of the Statics position enumeration or close check
and the current Statics interface cannot withdraw them. Native assets and NFTs
sent to the account are likewise outside the recovery surface.

Read `positionCreationFee()` immediately before any direct or atomic Position
creation and attach that exact native `value` to the transaction. The payable
builders encode calldata only; transaction value remains an explicit wallet
request field. The fee applies only to a new Position. Zero means free Position creation.

`tokenURI(positionId)` returns minimal PositionNFT account metadata. Generated
SVG identity belongs to the separate 5,555-token Genesis collection, whose
`tokenURI` reflects its permanent token identity and current activation tier.

Global Statics stake has no withdrawal cooldown, but only the undeployed balance
is withdrawable: stake used as Morpho collateral must first be recalled, and
synchronization can record a collateral loss. A selected reward asset begins
with pending stake and becomes eligible at the next hourly boundary at least
24 hours later. A top-up merges with existing pending stake using weighted age;
mature stake remains eligible. Read `rewardSelection` for the exact timestamp
and pending/eligible split. The next fee or position
interaction rolls due buckets automatically, so integrations never submit a
separate activation transaction.

On upgraded diamonds, `buildPositionRewardSelectionWithTimingCall(positionId, asset)`
reads the same effective selection plus its weighted pending start in one RPC.
Decode with `decodePositionRewardSelectionWithTimingResult`; the result contains
`selection` and `pendingStartTime` (seconds). The start changes after pending
top-ups and is not necessarily the first deposit time. It is zero for unselected
assets or when no stake is effectively pending, even before a maturity bucket is
rolled by a transaction.

Check ERC-165 support for `STATICS_REWARD_SELECTION_TIMING_INTERFACE_ID` before
using this getter on an older deployment. The existing selection builder and
decoder are unchanged. To preview a top-up, cap elapsed pending age at the reward
eligibility delay, multiply by old pending stake and divide by total pending
stake with integer truncation, then round the new start plus the delay up to the
eligibility bucket. Read the selection and chain timestamp at the same block;
state changes before execution can change the final schedule.

Gauge routing has a separate governed cooldown. Every positive stake ingress
starts or extends the PositionNFT's allocation deadline. Existing PoolId
allocations continue earning and may be reduced or removed during that period,
but they cannot be increased or redirected and a new destination cannot be
added. Unallocated principal remains withdrawable.

Public-pool STATICS-staker ownership is indexed in the authenticated swap
callback, while the corresponding PoolManager claim may remain unsettled.
`unfundedSwapRewards`, `fundedGlobalRewards`, and
`outstandingGlobalRewardLiability` expose that separation. Any caller may use
`buildSettlePublicSwapRewardsCall` to fund up to the requested crystallized
amount; settlement changes liquidity timing, not historical ownership.

`stakePosition` distinguishes raw `stakedBalance` from the current
`rewardMultiplierBps`; reward-asset and selection reads expose both raw stake
and effective weight. `buildLinkGenesisCall(positionId, genesisId)` and
`buildUnlinkGenesisCall(positionId, genesisId)` use the exact Diamond ABI. A
linked pair cannot transfer independently, and linking moves neither NFT into
Diamond custody.

Statics Dollar builders cover the typed ETH/WETH deposit and ordinary
recombination gateway exposed by the same Diamond. Permit variants carry the
signed EIP-2612 allowance value independently from the operation amount, so
integrations can authorize an exact input or a reusable allowance in the same
transaction. Risk Shares still require ERC-1155 operator approval. Successful
transition finalization freezes ordinary transfers for the predecessor's
recoverable series; inspect `transfersFrozen(seriesId)`. Gateway builders
cannot pull that ID, but holders may still call direct Core recombination for
runoff or Core recovery for rollover. A series retired directly with its
profile remains transferable and ordinary-recombinable via Core (and the
gateway for profile 1) during runoff. The builders do not expose the Core's
managed pairing-only recombination selector.
`buildDollarCoreRecombineCall`, `buildReturnRiskSharesCall`,
`buildReclaimReturnedRiskSharesCall`, the returned-risk preview and claim
builders, and the expired-risk preview and recovery builders encode those
direct Core paths.
Pegged USDG minting and USDstx redemption have the same atomic permit path via
`buildMintPeggedWithPermitCall` and `buildRedeemPeggedWithPermitCall`.
`buildErc20PermitTypedData` supplies the matching EIP-712 message; integrations
must read the token name and current owner nonce immediately before signing.

For an atomic pegged-collateral exit, decode
`quoteMintPeggedAndRecombine` as `PeggedMintAndRecombineQuote`, require an
eligible, available quote, and refresh it before submission. Use
`buildQuoteMintPeggedAndRecombineCall`, `buildMintPeggedAndRecombineCall`, or
`buildMintPeggedAndRecombineWithPermitCall`. The caller authorizes pegged
collateral and Risk Shares; temporary Statics Dollar is
minted directly to the Diamond and requires no user allowance. The route accepts
only an active series belonging to the selected volatile profile and uses
ordinary recombination, never recovery or arbitrary external execution. Bound
the call with `maximumPeggedCollateralIn` and
`minimumVolatileCollateralOut`; the permit builder authorizes only the pegged
ERC-20 and does not replace ERC-1155 operator approval. Execution returns
`(status, peggedCollateralIn, volatileCollateralOut)`. A non-available status
has zero amounts, consumes neither permit nor custody, and preserves the Core
health checkpoint; index `PeggedMintAndRecombineDeferred` for those attempts.

The routing interface intentionally supports only underlying tokens. It does
not require initial BasketToken liquidity. A caller can source constituents,
mint at the Diamond, and deliver the resulting BasketToken to any external
venue or counterparty. Redemption works in reverse: redeem first, then route
only the received constituents.

The SDK never selects a venue, hardcodes a router, or submits transactions.
Lifecycle helpers expose quarantine, release, and permanent decommissioning;
`allowsExposureIncrease` maps the basket status to user-facing action gating.

Basket flash loans continue to derive their complete constituent vector and
fee from the selected basket, but `maxFlashLoan(asset)` and the dedicated
`flashLoanAsset` path use the Diamond's full physical ERC-20 balance. Use
`buildQuoteFlashLoanCall`/`buildFlashLoanCall` for basket vectors and
`buildQuoteFlashLoanAssetCall`/`buildFlashLoanAssetCall` for one asset. A
single-asset receiver implements the exported `staticsFlashAssetBorrowerAbi`
callback and returns `STATICS_FLASH_ASSET_CALLBACK_SUCCESS`; it must approve
the quoted principal plus fee for collection before returning. Single-asset
fees are protocol-wide, ceil-rounded, and governed independently from each
basket's `flashFeeBps`.

## Protocol liquidity

The package exports the Diamond liquidity and global-reward ABI plus hook,
manager, PositionManager, and StateView fragments.

### Public range gauges

`staticsRangeGaugeAbi` is the frozen Diamond interface for managed public-pool
PNFT liquidity. Its `RangeGauge*` types are deliberately separate from the
permissioned venue position-manager types. The public gauge owns reward
accounting while `StaticsLiquidityManager` holds the underlying Uniswap v4
position on behalf of the Diamond.

Use `buildPositionGaugePoolsCall` to page through every public PoolId attached
to a PositionNFT, then read each leg with `buildRangeGaugeLpLegCall` and reward
state with `buildPreviewRangeLpRewardsCall`. Read all pages at one block because
exit and final reward resolution remove entries. `decodeRangeGaugeLpLegResult`
adds a derived `claimOnly` flag when principal has exited but whole-token claims
or fractional reward remainder still keep the leg unresolved.

Pool reward funding is protected by the caller-selected
`minRemainingDuration` in `buildFundPoolRewardCall`. Integrations should refresh
the stream immediately before funding and choose the minimum remaining schedule
they are willing to accept. A zero value deliberately opts out of that
protection.

### Market telemetry

`staticsMarketTapeAbi` exposes canonical per-PoolId market counters and bounded
historical observations. Canonical volume, Statics fees, swap counts, final
tick, native LP fee, flags, and sequence are written inside the authenticated
swap callback. These counters are gapless while the pool can trade. Saturated
fields stop at `uint256.max` and are identified by the
`MARKET_SAT_*` bitmask constants.

`lastNativeLpFee` is the static fee rate in pips, not an exact cumulative
native LP fee amount. Uniswap position accounting remains authoritative for
native fee revenue.

Historical observations are a best-effort analytics layer. Use
`buildMarketObservationConfigCall` to inspect its cadence, retained capacity,
failed-write count, and last failed canonical sequence. A failed observation
does not revert an otherwise valid swap, so consumers must use the canonical
sequence and failure fields to detect gaps. Internal permissioned normalization
volume is accounted separately from external economic volume and does not
produce historical observations.

Governance can configure the bounded observation ring with
`buildSetMarketObservationConfigCall`. `recordMarketObservation` and
`afterStaticsPoolSwap` are included in the exported ABIs for interface fidelity
but are authenticated protocol callbacks, not integration entry points.

`buildCreateBasketTransaction` requires one semantic
constituent-per-BasketToken square-root price, creator-selected static native LP
fee, tick spacing, optional paired-asset amount, explicit POL activation choice,
and measured complete input cap per
constituent, plus a launch deadline. Prices are ratios of
raw smallest token units, not decimal-normalized display units. Use
`encodeSqrtPriceAssetPerBasketX96(assetAmountRaw, basketAmountRaw)` to construct
them. The creation transaction registers and initializes every canonical pool.
A zero paired amount initializes without a seed; supply starts at zero when all
pools are unseeded. Positive paired funding requires `activateManagedPol` and
backs and opens that pool's protocol-owned managed position. POL activation may
also be selected without a seed, or paid later by the creator through the existing
activation function. There is no standalone initialization
or manager-sync builder. Constituents must settle the exact Uniswap v4 transfer
amount; incompatible transfer-tax behavior reverts the complete launch.

When `poolCreationFee()` is nonzero, anyone can permissionlessly create an
unrelated protocol pool between any two compatible ERC-20s with
`buildCreatePoolTransaction` by paying that exact fee. A zero fee disables
permissionless creation and permits only the Diamond owner to create. Assemble
the `CreatePoolParams` with a static native `lpFee` from 0 through 999,999 pips
and a `tickSpacing` from 1 through 32,767, plus an `initialFeeRate` whose input
and output legs are each at least the current global default and whose combined
rate does not exceed 200 BPS,
by sorting the pair with `sortPoolCurrencies` and encoding the raw
token-B-per-token-A price with `encodeSqrtPriceBPerAX96`; the SDK normalizes it
to the sorted-currency orientation with `normalizeSqrtPriceBPerAX96`. Simulate
`quoteProtocolPool` (or `buildQuotePoolCall`) before submission to recover the
canonical `poolId` and the normalized `sqrtPriceX96`. When creation requires an
authorized creator, `buildCreatePoolAuthorizationTypedData` produces the
EIP-712 `CreatePool` payload under domain `Statics Protocol Pools`, version `4`,
the chain id, and the Diamond as `verifyingContract`. The signed message binds
the PoolId, normalized `sqrtPriceX96`, both initial hook-fee legs, and the
creator's managed-POL activation choice. The
`computeCreatePoolAuthorizationDigest` reproduces the exact digest the Diamond
verifies. Read `quotePool(params).totalNativeFee` immediately before calling
`buildCreatePoolTransaction(params, totalNativeFee, creatorAuthorization)`;
the returned transaction includes both the creation fee and any managed-POL
activation fee as `value`
(`buildSetPoolCreationFeeCall` administers it).
`buildInvalidatePoolCreationNonceCall` burns an unused creator nonce. General
pool creation requires no token approvals, no initial funding, and no mandatory
protocol-liquidity seed. Managed POL is disabled by default, so its would-be
share routes to Treasury without creating dormant inventory. A creator may pay
the governed activation fee at creation or later with
`buildActivateProtocolPoolPolTransaction`; activation is prospective and
permanent.

`protocolPool(poolId)` normalizes basket canonical, permissionless general, and
permissioned general pools, and `isProtocolPool`, `protocolPoolCreator`, `creatorRevenue`,
and `totalCreatorRevenue` cover discovery and revenue reads. Fee administration
uses `buildSetDefaultProtocolPoolFeeRateCall`,
`buildSetProtocolPoolFeeRateCall`, `buildClearProtocolPoolFeeRateCall`,
`buildSetBasketFeeAllocationCall`, and `buildSetGeneralFeeAllocationCall`.
The initial 5-BPS-per-side global default applies immediately to every
non-overridden public pool. A general-pool creator may select a higher rate only
at creation; the PoolId override builders remain governance-only and work for
basket and permissionless general pools. Anyone can collect general-pool revenue with
`buildClaimCreatorRevenueCall(poolId, asset, receiver, minReceived)`, and
`buildBeginGeneralPoolDecommissionCall` stops the venue and gauge. Protocol POL
positions are then closed explicitly before
`buildFinalizeGeneralPoolDecommissionCall` moves remaining protocol inventory
to Treasury. Neither stage touches user LP NFTs.

For public and permissioned general pools, every claim must pay the effective revenue
recipient returned by `buildPoolCreatorConfigurationCall` and
`decodePoolCreatorConfigurationResult`. The creator sets it with
`buildSetCreatorRevenueRecipientCall`; zero restores the current creator. A recipient
contract can collect and explicitly fund direct gauge incentives in one transaction.

Creator authority transfers through `buildProposePoolCreatorCall` followed by
`buildAcceptPoolCreatorCall`, sent by the proposed account. Zero cancels a proposal.
Acceptance transfers outstanding settled and unsettled creator revenue, clears the custom
recipient, and invalidates outstanding permissioned configuration signatures. Controller
authority is unchanged. Index `PoolCreatorTransferred` and `CreatorRevenueRecipientSet`
and re-read configuration before claiming. Decommissioned pools retain these controls for
remaining revenue. Basket canonical pools retain their existing creator-only claim behavior.

Canonical pools are usable immediately after atomic basket launch. Creators do
not configure hook fees during basket or general-pool creation. Basket and
general fee allocation remain separate global governance profiles and are never
supplied to a creation call or PoolId rate override.
Reward and treasury distribution,
retirement settlement, and post-`ExitOnly` unwind retain their permissionless
execution paths.

Permissioned general pools use the separate permissioned hook and periphery.
`defaultPermissionedGeneralEconomics` constructs the 80% creator, 10% treasury,
and 10% STATICS-staker allocation. `quotePermissionedProtocolPool` plus
`buildPermissionedPoolCreationTypedData` produces the creator authorization for
the exact controller, native LP fee, venue fee, allocation, restriction mask,
nonce, deadline, and agreement hash. Later economics changes use
`buildPermissionedPoolTermsTypedData` and
`buildApplyPermissionedPoolTermsCall`; creator authorization and timelocked
governance execution are both required. Reward-restriction and trusted-periphery
builders expose the corresponding Phase 1 governance calls. When both pool
currencies are reward-restricted, the hook overrides any configured allocation
with 80% creator and 20% treasury and creates no staker-reward liability.

Canonical single-pool browser swaps use `buildQuoteV4ExactInputSingleCall`
against Robinhood's v4 Quoter and `buildV4ExactInputSingleSwap` against its
Universal Router. The swap builder emits the deployed Robinhood router's
exact-input-single encoding, including the per-hop minimum-price field, and
settles only the exact input while requiring the configured minimum output.
After the wallet grants the one-time ERC-20 allowance to Permit2,
`buildPermit2PermitTypedData` and the optional Permit2 command make each router
allowance and swap atomic. The signed token, amount, and router are required to
match the swap exactly.

`quoteExactInputHookFee` charges `ceil(gross * bps / 10,000)`, while
`quoteExactOutputHookFee` gross-ups a requested net amount with
`ceil(net * bps / (10,000 - bps))`. `effectiveCanonicalFees` reports the
deployment-configured native LP fee in exact pips and the separate input/output hook rates;
the checked-in Robinhood defaults are 3,000 native-fee pips and 50 hook-fee
basis points on each leg. `splitSwapFee` carves the fixed 5% creator share first,
then applies the pool-class allocation among protocol-owned liquidity,
eligible BasketToken holders, global Statics stakers, and treasury. Treasury receives
unavailable holder and Statics-staker shares and absorbs rounding dust. The creator
share always goes to the pool creator. Activated POL shares accumulate
as claim-backed, PoolId-local inventory until permissionless settlement into
Diamond custody.

Use `staticsBasketHookAbi` for basket markets and `staticsSwapFeeHookAbi` for
public general markets. In the basket hook, `pendingFeeDistribution` includes
`holderTreasuryFallback` in the distribution tuple, and
`settleFeeDistribution` returns it separately alongside the four-field
distribution. The fallback is already included in `treasury`. The maintenance
tip is calculated on `treasury - holderTreasuryFallback`.
`PendingFeeDistributionReallocated` reports the rerouted holder share in
`basketStakerToTreasury` when it goes to treasury.

To check a proposed holder allocation, call
`canAccrueBasketCurrencyRewards(poolId, asset, amount)` on the Diamond using
`staticsBasketSettlementAbi` or `staticsAbi`. Use wrapped native as the reward
asset for a native pool currency. To mirror the basket hook's check for a new
fee, pass the existing pending `basketStaker` amount plus the new holder
share. Eligibility can change before settlement.

Managed POL positions are explicit PositionManager NFTs owned by the installed
`StaticsLiquidityManager` and bound as protocol positions in the Diamond.
Governance configures the strategy operator with
`buildSetProtocolPolOperatorCall`. The operator may open, increase, decrease,
collect, and close explicit positions, but every principal refund and output is
fixed to protocol custody. Native LP fees are harvested separately to Treasury
with `buildCollectProtocolPolFeesCall` and never become POL principal. Per-pool
funding overrides can reduce future funding to zero without closing the existing
portfolio. A later global profile change caps an older override to the current
POL-plus-Treasury bucket so fee allocation cannot block swaps.
The SDK preserves all valid native fee values below 1,000,000 pips without
rounding them to whole basis points.

Genesis builders activate tiers by paying the cumulative configured STATICS
cost — forwarded in full to the treasury, never burned — link one activated
Genesis NFT to one PositionNFT, and unlink it before
either NFT transfers. Activation resets on an ownership-changing Genesis
transfer. Reward reads distinguish actual stake from multiplier-adjusted
effective weight. Before a weight-changing action, clients should check each
selected asset with `rewardBookNeedsCheckpoint` and submit bounded
`checkpointRewardAssets` batches when required.

`quoteRangeAmounts` mirrors Uniswap v4 `TickMath` and `SqrtPriceMath` input
rounding. `quoteBorrowAndProvideLiquidity` combines range amounts with the net proceeds
from your onchain `quoteBorrow` and the ordinary basket mint calculation. The
net proceeds must cover the mint and every pool input in the same transaction.
Pass the same draw and the returned pool caps to `buildBorrowAndProvideLiquidityCall`.
The call sends each minted PositionManager NFT and excess proceeds to the LP
recipient. Re-read pool prices, basket supply, and credit terms before simulation
and submission.

`quoteRecovery` reports the current burn, resulting wallet lock, unlocked
unburned shares, per-asset penalty splits, and resulting free backing. The
caller receives 20% of each realized penalty, rounded down.

User-selected LP positions are ordinary PositionManager NFTs created by the
installed manager. The generic manager validates their exact PoolKey against
the Diamond's protocol-pool registry and mints directly to the selected
recipient. Their position state and native v4 LP fees can be read from
PositionManager and StateView. The Diamond does not custody user LP NFTs,
maintain a separate LP reward ledger, or expose a manager-controlled increase
path.
Protocol-owned liquidity is observed through `protocolPool`,
`protocolPolPosition`, `protocolPolPositionIds`, `pendingProtocolPol`, and the
PoolId-specific custody account. Protocol position IDs are independent of
PositionManager token IDs and remain bound across liquidity-manager replacement.
User v4 NFTs are discovered from PositionManager `Transfer` and manager
`UserPositionMinted` events. They belong to the selected LP recipient and
remain independent of wallet loan repayment, extension, and recovery.

`robinhoodChain` is generated from
`deployments/robinhood-chain-4663.json` before SDK builds and tests. It is the
only SDK address binding for Robinhood's PoolManager, PositionManager, StateView,
Quoter, Universal Router, Permit2, and WETH deployment.

## Phase 1 batch reward claims

The package root exports `staticsBatchRewardsAbi`, `BatchRewardClaims`,
`BatchGlobalRewardClaim`, `BatchPoolRewardClaim`, `BatchRewardClaimResult`,
`buildBatchClaimRewardsCall`, `decodeBatchClaimRewardsResult`,
`buildBatchClaimLimitsCall`, `decodeBatchClaimLimitsResult`, and
`splitBatchRewardClaims`. Both methods also appear in `staticsAbi`.

One batch atomically claims global staking rewards, LP gauge rewards/LP bribes,
and allocator bribes, in that category order and the submitted order within each
category. It returns three nested arrays in the same asset/slot order. A failed
claim rolls back every claim in that transaction. An entirely empty global
reward group still reverts with the protocol's `NoRewards`; omit such groups
after discovery rather than relying on a successful zero payout. LP and
allocator claims keep their existing zero-reward behavior.

The fixed input limits are `BATCH_REWARD_MAX_CLAIMS` (16 groups) and
`BATCH_REWARD_MAX_ENTRIES` (64 requested assets/slots). LP slots are 0–4;
allocator slots are 1–4. Duplicate groups in the same category and duplicate
assets/slots are rejected. Amounts and PositionNFT IDs must fit uint256 and pool
IDs must be bytes32. Pass the target Diamond as the optional second argument to
the builder/splitter to reject it as a receiver locally. Onchain validation
always rejects a zero or Diamond receiver.

```ts
import { splitBatchRewardClaims, staticsBatchRewardsAbi } from "@statics-protocol/sdk";

// Discovery supplies current IDs, assets/slots and reviewed minimum amounts.
const batches = splitBatchRewardClaims(claims, diamond);
for (const batch of batches) {
  const { request } = await publicClient.simulateContract({
    address: diamond,
    abi: staticsBatchRewardsAbi,
    functionName: "batchClaimRewards",
    args: [batch.globalClaims, batch.lpClaims, batch.allocatorClaims, batch.receiver],
    account: connectedAccount,
  });
  // Estimate gas for this complete batch, obtain signing approval, then submit.
  const hash = await walletClient.writeContract(request);
  await publicClient.waitForTransactionReceipt({ hash });
}
```

`splitBatchRewardClaims` is pure and deterministic. It copies inputs, splits
oversized global asset groups while keeping asset/minimum pairing, and packs
transactions within both limits without repeating a group in one transaction.
It preserves receiver and execution order and discards no entries. Multiple
transactions are independently atomic; the full split sequence is not atomic.
These limits do not promise gas availability for arbitrary tokens or expensive
settlement. Callers own discovery, account selection, gas estimation, additional
gas-based splitting and submission. Simulate each **complete** batch with the
connected account immediately before signing. Required bounded reward/gauge
checkpoints remain separate actions; the helper does not catch up or forfeit.

ABI parity fixtures come from `IStaticsBatchRewards` and
`test/rewards/BatchRewardsAbi.t.sol` in the companion protocol change. Regenerate
calldata/results with `WRITE_BATCH_REWARDS_FIXTURE=true forge test --match-path
test/rewards/BatchRewardsAbi.t.sol`, copy the resulting
`artifacts/diamond-manifests/batch-rewards-solidity.json`, and copy the interface
ABI from `out/IStaticsBatchRewards.sol/IStaticsBatchRewards.json` into the SDK
fixture directory. No package publication or production deployment is implied.

### Aggregated exact-transfer payouts

`staticsAggregatedBatchRewardsAbi`, `buildBatchClaimRewardsAggregatedCall` and
`decodeBatchClaimRewardsAggregatedResult` are additive root exports. The new
`batchClaimRewardsAggregated` method also appears in `staticsAbi`. It uses the
same `BatchRewardClaims` and result types, validation, 16-group/64-entry limits,
and `splitBatchRewardClaims` helper as the existing batch call.

Choose this method explicitly when each reward token transfers exactly the
requested amount: it settles each claim independently, then transfers each
positive token total once, in first-positive-occurrence order. Each result is
that entry's settled entitlement, and each minimum remains independent. Existing
claim events retain position/pool attribution and precede the final token
transfers; `AggregatedRewardPaid` identifies each combined transfer. The entire
batch reverts if either the diamond debit or receiver balance increase differs
from the requested total, including taxed receipts or excess sender debits.
Legacy individual and batch calls retain measured taxed-token payouts.

```ts
import {
  splitBatchRewardClaims,
  staticsAggregatedBatchRewardsAbi,
} from "@statics-protocol/sdk";

for (const batch of splitBatchRewardClaims(claims, diamond)) {
  const simulation = await publicClient.simulateContract({
    account: connectedAccount,
    address: diamond,
    abi: staticsAggregatedBatchRewardsAbi,
    functionName: "batchClaimRewardsAggregated",
    args: [batch.globalClaims, batch.lpClaims, batch.allocatorClaims, batch.receiver],
  });
  // Estimate gas for the complete batch, obtain signing approval, then submit.
  // Await a successful receipt before proceeding to the next batch.
  const hash = await walletClient.writeContract(simulation.request);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error("Reward claim reverted");
}
```

Simulate each complete batch with the connected account and reviewed minimums.
The input limits do not guarantee gas availability, particularly for all-distinct
tokens or heavy settlement. Discovery, gas estimation, additional splitting and
submission remain caller responsibilities. There is no token detection or
automatic retry through the legacy method.

Regenerate aggregated parity fixtures with
`WRITE_AGGREGATED_REWARDS_FIXTURE=true forge test --match-path test/rewards/BatchRewardsAbi.t.sol`
in the companion protocol repository. Copy
`artifacts/diamond-manifests/aggregated-rewards-solidity.json` and the ABI from
`out/IStaticsAggregatedBatchRewards.sol/IStaticsAggregatedBatchRewards.json`
into `test/fixtures/`.

## Non-swap revenue share

`buildNonSwapStakerShareBpsCall` reads the staker share in basis points.
Governance can use `buildSetNonSwapStakerShareBpsCall(shareBps)` to set a value
from 0 to 10,000; treasury receives the remainder. The default is 9,000.
Changes apply to future non-swap accrual only. Revenue still routes entirely to
treasury when the asset is restricted or has no eligible staking weight.
This setting is separate from basket credit allocation and pool swap fees.

For basket origination, extensions, and recovery, see
[Basket credit fee allocation](docs/basket-conversion.md#basket-credit-fee-allocation).

### Position statement events

Liquidity events carry `LiquidityStatementMovement`: liquidity before/after, the actual payer
and receiver, gross payer debits and actual recipient credits in PoolKey currency order.
Wallet refunds are separate from manager spending. Rebalance also carries
`RebalanceSettlement` for withdrawn proceeds received internally by the diamond and the
replacement mint's spend/return. Those internal amounts are not wallet payouts.
Decrease and exit outputs can include principal and trading fees together.

`ManagedLiquidityFeesCollected` identifies the Position NFT even when the result is zero.
`PositionGaugeAllocationsSet` contains the exact ordered replacement arrays.
`RewardClaimed` reports both custody debit and recipient credit, preserving taxed receipts
on legacy claims. Aggregated claims retain individual attribution and exact final transfers.

These event topics replace the prelaunch signatures; existing function calldata, return
values and interface IDs remain unchanged. Old logs do not contain the new fields. Consumers
must use the matching ABI and replay a deployment emitting these events rather than infer
missing amounts. Solidity fixtures in `test/fixtures/position-statement-*.json` include logs generated
by protocol `PositionStatementAbiTest` with `WRITE_STATEMENT_FIXTURES=true`. The ABI fixture
is extracted from the matching compiler interface artifacts (the eight event definitions only);
the decoding tests
compare their indexed topics and complete tuple payloads against this SDK.
