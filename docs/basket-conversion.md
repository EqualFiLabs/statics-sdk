# Basket conversion

Conversion markets use one shared hook, zap and router. Discover identities with
`discoverBasketConversionMarkets` over an explicit block range, or read a known
PoolId with `readBasketConversionMarket`. Read the Diamond's configuration before
constructing calls. A conversion market has no LP, gauge or POL; the ordinary
basket markets retain those features.

Use `quoteBasketConversion` for a wallet buy or sell. Pass the trusted chain ID,
Diamond, v4 quoter and USDG address, along with the market PoolId, payer, exact
shares and slippage in basis points. Select `execution: { kind: "zap" }` for direct
execution or `execution: { kind: "router" }` for typed-router execution. A zap can
also take a receiver. The router always pays the payer.

Pass one caller-supplied route per constituent in Diamond order, or omit
`routes` to quote the onchain preset for that direction. Inspect the priced paths
in `quote.constituents[index].route`. Inline quotes send the paths with a zero
`expectedPresetHash`. Preset quotes send the commitment and an empty path array.
A missing preset fails quoting. Execution fails if the preset is cleared or
its commitment changes after the quote. Each path is specified
quote-to-constituent and can contain up to four v4 hops. USDG itself uses a
one-currency, zero-hop path. Each hop includes the PoolKey and hook data.
BasketTokens, native currency, cycles and conversion hooks cannot appear inside
these routes. Use WETH when native exposure is required.

The quote pins reads to one block and returns the exact shares, estimated USDG
amount, per-constituent amounts and in-kind fees, per-route and aggregate bounds,
and deadline. The backing amounts reflect aggregate supply rounding, and a
redemption fee cannot exceed the backing released for that constituent. The USDG
estimate includes the underlying swaps. Gas is an additional wallet cost.

A sell checks the wallet's spendable shares. If it exceeds that balance,
`InsufficientBasketConversionSharesError` reports the requested, spendable and
locked shares before the SDK prepares transaction calldata. Approve only the
returned allowance. Zap buys use USDG allowance to the zap. Zap sells use
BasketToken allowance to the zap and require basket-scoped distributor
authorization. Router buys use USDG allowance to the router. Router sells use
BasketToken allowance to the Diamond for the exact shares prefunded.

After any approval confirms, use `simulateBasketConversionQuote` from the real
payer immediately before sending `quote.transaction`. Leg quotes are estimates
because legs can share liquidity and state can change between quote and
execution. The simulation checks the full prepared call with current liquidity,
allowance, spendable shares and execution bounds. Request a new quote after
expiry or a change in execution terms.

Encode custom requests with `encodeBasketConversionRequest` and
`buildBasketConversionZapCall`. Use `packBasketAmounts` from the SDK root for
`routeLimits`, with one quote-denominated bound per constituent. Buying sets
maximum quote input for an exact basket output. Selling sets minimum quote
output for an exact basket input.

```ts
import { packBasketAmounts } from "@statics-protocol/sdk";
import { buildBasketConversionZapCall, hashBasketConversionRoutes } from "@statics-protocol/sdk/basket-conversion";

const request = {
  deadline, limit: maxQuoteIn, routeLimits: packBasketAmounts(maxQuoteInByConstituent),
  expectedPresetHash: hashBasketConversionRoutes(reviewedPresetPaths), routes: [],
};
const data = buildBasketConversionZapCall("buy", poolId, shares, receiver, request);
```

For explicit execution, set `expectedPresetHash` to the zero bytes32 and pass
the ordered paths in `routes`. The hash helper matches
`keccak256(abi.encode(paths))` from the hook's preset event. A 16-constituent
preset buy with route bounds of 100,000,000 raw quote units uses 452 calldata
bytes.

`buildBasketConversionRouterCall` accepts one conversion PoolId and one to four
same-pair typed steps, including conversion. A mint→AMM sale or AMM purchase→redeem
cycle fits in one unlock. There is no arbitrary external-call facility.

Run `simulateBasketConversionZap` or `simulateBasketConversionRouter` from the real
payer immediately before submission. Simulation checks current approval, depth,
fee rounding, impairment, pause and quarantine state. Marked baskets reject
conversion; their explicit healthy-asset forfeiture exits remain separate actions.

Registration and calldata helpers do not imply Uniswap UI or aggregator support.

## Wallet credit in USDG

Use `quoteBasketCreditConversion` from `@statics-protocol/sdk/basket-credit-conversion`
with the trusted chain ID, Diamond, v4 quoter and USDG address. Pass the payer,
conversion market PoolId, basket ID, and slippage in basis points. The SDK pins
market identity, loan terms, impairment, routes and swap quotes to one block.
Robinhood mainnet quotes require the USDG address from the chain manifest.

- `operation: "borrow"` takes `draw`, with selected constituent amounts,
  `maxLockedShares` for the resulting wallet lock, and optional
  `maxReleasedBackingUsed` per constituent. Set `draw.increase` to `true`
  and supply `draw.loanId` to increase an existing loan. The SDK checks the
  supplied limits against the current preview and sells only net proceeds.
  The caller receives the USDG.
- `operation: "extend"` takes `loanId` and prepares an exact-output purchase
  of the constituent fees. The quote shows the current and next maturity.
  Only the borrower can extend, up to and including maturity.
- `operation: "repay"` takes `loanId` and `amounts`, an array of
  `{ asset, amount }` entries in raw units. Use the current healthy principal
  for full repayment. Any payer can repay, even after maturity.

```ts
const payment = await quoteBasketCreditConversion(client, {
  chainId, diamond, quoter, payer, quote: usdg, poolId, basketId,
  slippageBps: 100n,
  operation: "repay",
  loanId,
  amounts: [{ asset: constituent, amount: 2_000n }],
});
```

Omit `routes` to use the onchain preset for the operation's direction. Pass
`expectedPresetHash` to confirm a reviewed preset. For inline routes, supply
paths in immutable basket order, leaving empty entries for skipped legs.
Selected paths may use unselected healthy constituents as intermediates and
must avoid impaired currencies. A selected USDG constituent uses a zero-hop
path and contributes its exact amount. Skipped legs carry zero limits.
Repayment can use an active market for an active, quarantined, or exit-only
basket with permitted routes. Borrowing and extension require an active,
healthy basket. Direct repayment remains available when conversion is unavailable.

`quote.quoteAmount` estimates the USDG receipt or spend. `quote.request.limit`
sets the aggregate minimum receipt for a borrow or maximum spend for a payment.
`quote.constituents` includes the in-kind amounts, route estimates, and per-leg
USDG bounds. Origination fees are withheld from the gross draw in each selected
asset. Extension fees are paid in constituents. The v4 quote reflects pool
fees, applicable hook fees, and price impact. Separate leg quotes can diverge
from full execution when routes share pools. The quoter does not itemize the
trading fee or price impact. Gas is a separate cost.

For a nonzero repayment or extension, `quote.approval` describes the USDG
allowance to the configured conversion zap. If `quote.approval.transaction`
is present, submit it and wait for confirmation. Then call
`simulateBasketCreditConversionQuote` and use its full-call settlement amount
for the final preview. If you simulate via your wallet flow, pass the call's
return data to `decodeBasketCreditConversionSimulationResult`. Submit
`quote.transaction` from the original payer before the deadline. Request a
fresh quote if the preset, loan state, allowance or execution bounds change.

Use `validateBasketCreditConversionReceipt` to verify the Diamond's conversion
settlement and standard loan events before reporting the actual USDG amount,
loan ID, or new maturity. A receipt mismatch requires checking the confirmed
transaction and re-reading the loan. The receipt helper checks the quoted
maturity for extensions, so it can reject an extension that settled after
another extension of the same loan.

Use `buildBorrowToQuoteCall`, `buildRepayWithQuoteCall` or
`buildExtendWithQuoteCall` to encode custom compact requests. The raw calldata
builders require callers to resolve and verify the market and routes, simulate
execution, and verify the confirmed settlement. Pass the basket's immutable
asset order to the borrow and repayment builders.

## Basket credit fee allocation

Read the Diamond's `basketCreditFeeAllocation()` using
`buildBasketCreditFeeAllocationCall` and `decodeBasketCreditFeeAllocationResult`.
The Diamond owner can use `buildSetBasketCreditFeeAllocationCall` with two
non-negative integer basis-point values that sum to at most 10,000. Either
share can be set to zero. Changes apply to future basket credit fees and emit
`BasketCreditFeeAllocationSet`. The global non-swap share is configured separately.

The defaults allocate 4,500 basis points each to eligible basket wallets and
eligible STATICS stakers. For each constituent the two amounts are calculated
on the same gross fee and rounded down to raw token units. Treasury receives
the remainder and each unavailable reward leg independently. The split applies
to the origination fee withheld from each gross draw, the constituent fee
received on extension, and the recovery penalty after the 20% caller share.

Use `decodeBasketCreditFeeDistributions(diamond, receipt.logs)` to read the actual
allocations for each constituent from `BasketCreditFeeDistributed`. The event
identifies the loan, basket, underlying asset, and fee kind (`Origination`,
`Extension`, or `Recovery`). Use this event alone to count basket credit revenue.
`GlobalFeeAccrued` entries for the same fee record the staker and Treasury
allocations in the global reward books.
