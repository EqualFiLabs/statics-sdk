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
`routes` to quote the onchain preset for that direction. The SDK includes the
paths it priced in the returned transaction. Each path is specified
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
`buildBasketConversionZapCall` to submit caller routes and bounds directly.
Preset requests omit routes and still carry fresh bounds. Buying means exact
basket output. Selling means exact basket input.

`buildBasketConversionRouterCall` accepts one conversion PoolId and one to four
same-pair typed steps, including conversion. A mint→AMM sale or AMM purchase→redeem
cycle fits in one unlock. There is no arbitrary external-call facility.

Run `simulateBasketConversionZap` or `simulateBasketConversionRouter` from the real
payer immediately before submission. Simulation checks current approval, depth,
fee rounding, impairment, pause and quarantine state. Marked baskets reject
conversion; their explicit healthy-asset forfeiture exits remain separate actions.

Registration and calldata helpers do not imply Uniswap UI or aggregator support.
