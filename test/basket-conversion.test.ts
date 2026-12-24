import { describe, expect, it, vi } from "vitest";
import { decodeAbiParameters, decodeErrorResult, decodeFunctionData, erc20Abi, zeroHash, zeroAddress, type Address, type Hex, type PublicClient } from "viem";
import { buildBasketConversionZapCall, encodeBasketConversionRequest, buildBasketConversionRouterCall,
  simulateBasketConversionZap, simulateBasketConversionRouter, staticsBasketConversionZapAbi,
  quoteReviewedBasketConversion, quoteBasketConversion, simulateBasketConversionQuote, staticsBasketDistributorAbi,
  hashBasketConversionRoutes, staticsBasketConversionErrorAbi, InsufficientBasketConversionSharesError,
  staticsBasketConversionRouterAbi, type BasketConversionQuoteOptions, type BasketConversionRequest } from "../src/basket-conversion.js";

import { packBasketAmounts, unpackBasketAmounts, v4PoolId } from "../src/index.js";

const a = "0x0000000000000000000000000000000000000011" as Address;
const b = "0x0000000000000000000000000000000000000022" as Address;
const poolId = `0x${"ab".repeat(32)}` as Hex;
const base: BasketConversionRequest = {
  deadline: 100n, limit: 10n, routeLimits: "0x010a", expectedPresetHash: zeroHash,
  routes: [{ currencies: [a, b], pools: [{ currency0: a, currency1: b, fee: 3000, tickSpacing: 60, hooks: a }], hookData: ["0x1234"] }],
};

describe("basket conversion", () => {
  it("encodes the hook request and zap call with identical typed data", () => {
    const encoded = encodeBasketConversionRequest(base);
    expect(encoded).toContain("1234");
    const call = buildBasketConversionZapCall("buy", poolId, 1n, a, base);
    const decoded = decodeFunctionData({ abi: staticsBasketConversionZapAbi, data: call });
    expect(call.slice(0, 10)).toBe("0xc80e0f33");
    expect(decoded.functionName).toBe("buy");
    expect(decoded.args?.[3]).toEqual(base);
  });
  it("supports a zero-hop constituent and caller bounds on presets", () => {
    expect(encodeBasketConversionRequest({ ...base, routes: [{ currencies: [a], pools: [], hookData: [] }] })).toMatch(/^0x/);
    const expectedPresetHash = hashBasketConversionRoutes(base.routes);
    expect(encodeBasketConversionRequest({ ...base, expectedPresetHash, routes: [], routeLimits: "0x0107" })).toMatch(/^0x/);
    expect(() => encodeBasketConversionRequest({ ...base, expectedPresetHash })).toThrow("omit inline routes");
    expect(() => encodeBasketConversionRequest({ ...base, routes: [] })).toThrow("route count");
  });
  it("rejects mismatched hook data, cycles and negative bounds", () => {
    expect(() => encodeBasketConversionRequest({ ...base, routes: [{ ...base.routes[0], hookData: [] }] })).toThrow("shape");
    expect(() => encodeBasketConversionRequest({ ...base, routes: [{ ...base.routes[0], currencies: [a, a] }] })).toThrow("cyclic");
    expect(() => encodeBasketConversionRequest({ ...base, limit: -1n })).toThrow("bound");
  });
  it("rejects malformed packed limits, mixed modes and nonbyte hook data", () => {
    for (const routeLimits of ["0x", "0x020001", "0x020010", "0x010000"] as const) {
      expect(() => encodeBasketConversionRequest({ ...base, routeLimits })).toThrow();
    }
    expect(() => encodeBasketConversionRequest({ ...base, expectedPresetHash: "0x1234" })).toThrow("preset hash");
    for (const hookData of [["0x123"], ["0xgg"]] as const) {
      const paths = [{ ...base.routes[0], hookData }];
      expect(() => hashBasketConversionRoutes(paths)).toThrow("hook data");
      expect(() => encodeBasketConversionRequest({ ...base, routes: paths })).toThrow("hook data");
    }
    expect(decodeErrorResult({ abi: staticsBasketConversionErrorAbi, data: "0x85cc69c1" }).errorName)
      .toBe("InvalidConversionPreset");
  });

  it("matches the independent 16-leg preset hash and exact 452-byte zap call", () => {
    const address = (value: number) => `0x${value.toString(16).padStart(40, "0")}` as const;
    const quote = address(1);
    const paths = Array.from({ length: 16 }, (_, i) => {
      const asset = address(i + 2);
      return { currencies: [quote, asset], pools: [{ currency0: quote, currency1: asset, fee: 3000,
        tickSpacing: 60, hooks: zeroAddress }], hookData: ["0x"] as const };
    });
    // Cross-checked using Cast abi-encode and keccak for the Solidity tuple array.
    const expectedPresetHash = "0x9ee634ffecad6b60123ccf4312f9dcb5845f0098c95bfb91dcab892b3096cfb0";
    expect(hashBasketConversionRoutes(paths)).toBe(expectedPresetHash);
    const routeLimits = packBasketAmounts(Array(16).fill(100_000_000n));
    expect(routeLimits).toBe(`0x04${"05f5e100".repeat(16)}`);
    const request = { deadline: 200n, limit: 100_000_000n, routeLimits, expectedPresetHash, routes: [] };
    const call = buildBasketConversionZapCall("buy", poolId, 10n ** 18n, address(19), request);
    expect(call.length).toBe(2 + 452 * 2);
    expect(call.slice(0, 10)).toBe("0xc80e0f33");
    expect(decodeFunctionData({ abi: staticsBasketConversionZapAbi, data: call }).args?.[3]).toEqual(request);
    const sell = buildBasketConversionZapCall("sell", poolId, 10n ** 18n, address(19), request);
    expect(sell.slice(0, 10)).toBe("0x41c646ef");
  });

  it("rejects altered hook encoding and preserves valid ordinary step bytes", () => {
    const data = encodeBasketConversionRequest(base);
    const conversion = { key: base.routes[0].pools[0],
      params: { zeroForOne: true, amountSpecified: 3n, sqrtPriceLimitX96: 1n }, data };
    const ordinary = { ...conversion, key: { ...conversion.key, hooks: zeroAddress }, data: "0xff" as const };
    const bounds = { maxQuoteIn: 10n, minQuoteOut: 0n, minBasketOut: 3n, deadline: 100n };
    const id = v4PoolId(conversion.key);
    expect(() => buildBasketConversionRouterCall(id, [{ ...conversion, data: `${data}ff` }], 0n, bounds))
      .toThrow("noncanonical conversion step data");
    expect(() => buildBasketConversionRouterCall(id, [ordinary], 0n, bounds)).toThrow("missing conversion step");
    const call = buildBasketConversionRouterCall(id, [ordinary, conversion], 0n, bounds);
    expect(decodeFunctionData({ abi: staticsBasketConversionRouterAbi, data: call }).args?.[1])
      .toEqual([ordinary, conversion]);
    const upper = { ...conversion, data: `0x${data.slice(2).toUpperCase()}` as const };
    expect(buildBasketConversionRouterCall(id, [ordinary, upper], 0n, bounds).toLowerCase()).toBe(call.toLowerCase());
  });

  it("bounds outer steps and basket shares", () => {
    expect(() => buildBasketConversionZapCall("sell", poolId, 0n, a, base)).toThrow("shares");
    expect(() => buildBasketConversionRouterCall(poolId, [], 0n, { maxQuoteIn: 0n, minQuoteOut: 1n, minBasketOut: 0n, deadline: 1n })).toThrow("step count");
  });
  it("simulates zap modes and router steps from the payer with their original bounds", async () => {
    const result = { result: 7n };
    const simulateContract = vi.fn().mockResolvedValue(result);
    const client = { simulateContract } as unknown as PublicClient;
    for (const mode of ["buy", "sell"] as const) {
      expect(await simulateBasketConversionZap(client, a, b, mode, poolId, 3n, b, base)).toBe(result);
      expect(simulateContract).toHaveBeenLastCalledWith({ address: a, account: b,
        abi: staticsBasketConversionZapAbi, functionName: mode, args: [poolId, 3n, b, base] });
    }
    const steps = [{ key: base.routes[0].pools[0], params: { zeroForOne: true, amountSpecified: 3n, sqrtPriceLimitX96: 1n },
      data: encodeBasketConversionRequest(base) }];
    const id = v4PoolId(steps[0].key);
    const bounds = { maxQuoteIn: 10n, minQuoteOut: 0n, minBasketOut: 3n, deadline: 100n };
    expect(await simulateBasketConversionRouter(client, a, b, id, steps, 0n, bounds)).toBe(result);
    expect(simulateContract).toHaveBeenLastCalledWith({ address: a, account: b,
      abi: staticsBasketConversionRouterAbi, functionName: "execute", args: [id, steps, 0n, bounds] });
  });
  it("rejects invalid simulation inputs before making an RPC request", async () => {
    const simulateContract = vi.fn();
    const client = { simulateContract } as unknown as PublicClient;
    await expect(simulateBasketConversionZap(client, a, b, "buy", poolId, 0n, b, base)).rejects.toThrow("shares");
    await expect(simulateBasketConversionZap(client, a, b, "sell", poolId, 1n, b,
      { ...base, expectedPresetHash: hashBasketConversionRoutes(base.routes) })).rejects.toThrow("omit inline routes");
    const bounds = { maxQuoteIn: 0n, minQuoteOut: 1n, minBasketOut: 0n, deadline: 100n };
    await expect(simulateBasketConversionRouter(client, a, b, poolId, [], 0n, bounds)).rejects.toThrow("step count");
    const steps = [{ key: base.routes[0].pools[0], params: { zeroForOne: true, amountSpecified: 1n, sqrtPriceLimitX96: 1n }, data: "0x" as Hex }];
    await expect(simulateBasketConversionRouter(client, a, b, poolId, steps, -1n, bounds)).rejects.toThrow("prefund");
    await expect(simulateBasketConversionRouter(client, a, b, poolId, steps, 0n,
      { ...bounds, minQuoteOut: -1n })).rejects.toThrow("minQuoteOut");
    expect(simulateContract).not.toHaveBeenCalled();
  });
});

const conversionHook = "0x0000000000000000000000000000000000000033" as Address;
const zap = "0x0000000000000000000000000000000000000044" as Address;
const reviewedToken = "0x0000000000000000000000000000000000000034" as Address;
const reviewedKey = { currency0: a, currency1: reviewedToken, fee: 0, tickSpacing: 1, hooks: conversionHook };
const reviewed = {
  chainId: 4663, poolId: v4PoolId(reviewedKey), basketId: 7n, quote: a, assets: [a, b],
  pools: [null, base.routes[0].pools[0]],
};
const pinnedBlock = { number: 500n, timestamp: 10n };
const market = {
  active: true, basketId: reviewed.basketId, quote: a, basketToken: reviewedToken, key: reviewedKey,
};

function quoteFixture(overrides: Record<string, unknown> = {}) {
  const responses: Record<string, unknown> = {
    basketConversionMarket: market,
    basketConversionConfiguration: { hook: conversionHook, zap },
    basket: { assets: [a, b], token: reviewedToken, status: 0 },
    protocolPoolSwapsBlocked: false,
    isBasketDistributor: true,
    isBasketToken: false,
    quoteMint: [100n, 20n],
    quoteRedeem: [100n, 20n],
    ...overrides,
  };
  const readContract = vi.fn(({ functionName }) => responses[functionName]);
  const simulateContract = vi.fn().mockResolvedValue({ result: [200n, 10n] });
  const client = {
    getChainId: async () => reviewed.chainId,
    getBlock: async () => pinnedBlock,
    readContract,
    simulateContract,
  } as unknown as PublicClient;
  return { client, readContract, simulateContract };
}

describe("reviewed conversion quotes", () => {
  it("prices exact-output buys and exact-input sells at one block and preserves the zero-hop leg", async () => {
    const { client, simulateContract, readContract } = quoteFixture();
    const buy = await quoteReviewedBasketConversion(client, a, b, reviewed, "buy", 1n, 100n);
    expect(buy.total).toBe(300n);
    expect(buy.request.routeLimits).toBe("0x0165ca");
    expect(buy.request.expectedPresetHash).toBe(zeroHash);
    expect(buy.request.limit).toBe(303n);
    expect(buy.request.deadline).toBe(130n);
    expect(buy.request.routes[0]).toEqual({ currencies: [a], pools: [], hookData: [] });
    expect(simulateContract).toHaveBeenLastCalledWith(expect.objectContaining({
      functionName: "quoteExactOutputSingle", blockNumber: pinnedBlock.number,
      args: [expect.objectContaining({ zeroForOne: true, exactAmount: 20n })],
    }));

    const sell = await quoteReviewedBasketConversion(client, a, b, reviewed, "sell", 1n, 100n);
    expect(sell.request.limit).toBe(297n);
    expect(sell.request.routeLimits).toBe("0x0163c6");
    expect(sell.request.expectedPresetHash).toBe(zeroHash);
    expect(simulateContract).toHaveBeenLastCalledWith(expect.objectContaining({
      functionName: "quoteExactInputSingle", blockNumber: pinnedBlock.number,
      args: [expect.objectContaining({ zeroForOne: false, exactAmount: 20n })],
    }));
    expect(readContract.mock.calls.every(([call]) => call.blockNumber === pinnedBlock.number)).toBe(true);
    expect(readContract.mock.calls.some(([call]) => call.functionName === "preset")).toBe(false);
  });

  it("rejects a wrong chain and a missing route before pricing any legs", async () => {
    const { client, readContract, simulateContract } = quoteFixture();
    await expect(quoteReviewedBasketConversion(client, a, b, { ...reviewed, chainId: 46630 },
      "sell", 1n, 100n)).rejects.toThrow("wrong conversion chain");
    expect(readContract).not.toHaveBeenCalled();
    await expect(quoteReviewedBasketConversion(client, a, b, { ...reviewed, pools: [null, null] },
      "buy", 1n, 100n)).rejects.toThrow("missing reviewed constituent route");
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it.each([
    { basketConversionMarket: { ...market, active: false } },
    { protocolPoolSwapsBlocked: true },
  ])("rejects retired or blocked markets using onchain reads", async (state) => {
    const { client, simulateContract } = quoteFixture(state);
    await expect(quoteReviewedBasketConversion(client, a, b, reviewed, "buy", 1n, 100n))
      .rejects.toThrow("conversion market unavailable");
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("requires authorization for this basket and zap when pricing a sale", async () => {
    const { client, simulateContract, readContract } = quoteFixture({ isBasketDistributor: false });
    await expect(quoteReviewedBasketConversion(client, a, b, reviewed, "sell", 1n, 100n))
      .rejects.toThrow("conversion sell unavailable");
    expect(readContract).toHaveBeenCalledWith({
      address: a,
      abi: staticsBasketDistributorAbi,
      functionName: "isBasketDistributor",
      args: [reviewed.basketId, zap],
      blockNumber: pinnedBlock.number,
    });
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("rejects a constituent with no executable quote", async () => {
    const { client, simulateContract } = quoteFixture();
    simulateContract.mockResolvedValueOnce({ result: [0n, 0n] });
    await expect(quoteReviewedBasketConversion(client, a, b, reviewed, "sell", 1n, 100n))
      .rejects.toThrow("constituent route returned no quote");
  });

  it("propagates backing and underlying-liquidity errors instead of returning a partial quote", async () => {
    const { client, readContract, simulateContract } = quoteFixture();
    const backingFailure = new Error("InsufficientVaultBalance");
    const normalRead = readContract.getMockImplementation()!;
    readContract.mockImplementation((call) => call.functionName === "quoteRedeem"
      ? Promise.reject(backingFailure)
      : normalRead(call));
    await expect(quoteReviewedBasketConversion(client, a, b, reviewed, "sell", 1n, 100n))
      .rejects.toBe(backingFailure);
    expect(simulateContract).not.toHaveBeenCalled();

    const liquidityFailure = new Error("Underlying pool has insufficient liquidity");
    simulateContract.mockRejectedValueOnce(liquidityFailure);
    await expect(quoteReviewedBasketConversion(client, a, b, reviewed, "buy", 1n, 100n))
      .rejects.toBe(liquidityFailure);
  });

  it.each(["quote expired", "insufficient allowance"])("propagates a payer simulation failure: %s", async (reason) => {
    const failure = new Error(reason);
    const simulateContract = vi.fn().mockRejectedValue(failure);
    const client = { simulateContract } as unknown as PublicClient;
    await expect(simulateBasketConversionZap(client, zap, a, "buy", poolId, 1n, a, base))
      .rejects.toBe(failure);
    expect(simulateContract).toHaveBeenCalledWith(expect.objectContaining({ address: zap, account: a }));
  });
});

const diamond = "0x0000000000000000000000000000000000000055" as Address;
const router = "0x0000000000000000000000000000000000000066" as Address;
const payer = "0x0000000000000000000000000000000000000077" as Address;
const receiver = "0x0000000000000000000000000000000000000088" as Address;
const basketToken = "0x0000000000000000000000000000000000000099" as Address;
const poolManager = "0x00000000000000000000000000000000000000aa" as Address;
const quoter = "0x00000000000000000000000000000000000000bb" as Address;
const conversionKey = { currency0: a, currency1: basketToken, fee: 0, tickSpacing: 1, hooks: conversionHook };
const walletPoolId = v4PoolId(conversionKey);
const currencies = [a, payer, receiver, diamond, b];
const hookData = ["0x11", "0x22", "0x33", "0x44"] as const;
const routes = [{ currencies: [a], pools: [], hookData: [] }, {
  currencies,
  pools: currencies.slice(1).map((currency, index) => {
    const [currency0, currency1] = [currency, currencies[index]].sort();
    return { ...base.routes[0].pools[0], currency0, currency1, fee: index + 10 };
  }),
  hookData,
}];
const share = 10n ** 18n;
const options = {
  diamond, quoter, chainId: reviewed.chainId, poolId: walletPoolId, quote: a, payer, shares: share, slippageBps: 100n,
  mode: "buy", execution: { kind: "zap", receiver }, routes,
} satisfies BasketConversionQuoteOptions;

function walletFixture(overrides: Record<string, unknown> = {}) {
  const fixture = quoteFixture({
    basketConversionMarket: { ...market, basketToken, key: conversionKey },
    basketConversionConfiguration: { hook: conversionHook, zap, router, poolManager },
    basket: { assets: [a, b], token: basketToken, status: 0, bundleAmounts: [100n, 20n] },
    quoteMint: [110n, 21n],
    quoteRedeem: [90n, 15n],
    totalSupply: 2n * share,
    allowance: 0n,
    lockedBalanceOf: share,
    spendableBalanceOf: share,
    isBasketToken: false,
    preset: routes,
    ...overrides,
  });
  const call = vi.fn().mockResolvedValue({ data: "0x01" });
  return { ...fixture, client: { ...fixture.client, call } as unknown as PublicClient, call };
}

describe("wallet basket conversion", () => {
  it("builds a bounded zap buy with an exact quote approval and in-kind fees", async () => {
    const { client, readContract, simulateContract, call } = walletFixture();
    const quote = await quoteBasketConversion(client, options);
    expect(quote.quoteAmount).toBe(310n);
    expect(quote.constituents).toMatchObject([
      { asset: a, baseAmount: 100n, amount: 110n, feeAmount: 10n, quoteAmount: 110n, quoteLimit: 112n },
      { asset: b, baseAmount: 20n, amount: 21n, feeAmount: 1n, quoteAmount: 200n, quoteLimit: 202n },
    ]);
    expect(quote.walletShares).toBeUndefined();
    expect(quote.transaction.to).toBe(zap);
    expect(decodeFunctionData({ abi: staticsBasketConversionZapAbi, data: quote.transaction.data })).toEqual({
      functionName: "buy",
      args: [walletPoolId, share, receiver, quote.request],
    });
    expect(quote.approval).toMatchObject({ token: a, spender: zap, requiredAllowance: 314n, transaction: { to: a } });
    expect(decodeFunctionData({ abi: erc20Abi, data: quote.approval.transaction!.data })).toEqual({
      functionName: "approve", args: [zap, 314n],
    });
    expect(simulateContract).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      functionName: "quoteExactOutput", blockNumber: pinnedBlock.number,
      args: [{ exactCurrency: b, exactAmount: 21n, path: currencies.slice(0, -1).map((intermediateCurrency, index) =>
        expect.objectContaining({ intermediateCurrency, fee: index + 10, hookData: hookData[index] })) }],
    }));
    expect(readContract.mock.calls.every(([call]) => call.blockNumber === pinnedBlock.number)).toBe(true);
    expect(readContract.mock.calls.some(([call]) => call.functionName === "preset")).toBe(false);
    expect(await simulateBasketConversionQuote(client, quote)).toEqual({ data: "0x01" });
    expect(call).toHaveBeenCalledExactlyOnceWith({ account: payer, ...quote.transaction });
    await expect(simulateBasketConversionQuote(client, { ...quote, chainId: 46630 }))
      .rejects.toThrow("wrong conversion chain");
  });

  it.each(["buy", "sell"] as const)("builds a typed-router %s from the onchain preset", async (mode) => {
    const { client, readContract, simulateContract } = walletFixture({ isBasketDistributor: false, allowance: 2n * share });
    const buying = mode === "buy";
    const quote = await quoteBasketConversion(client, { ...options, mode, routes: undefined, execution: { kind: "router" } });
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({
      address: conversionHook, functionName: "preset", args: [walletPoolId, buying], blockNumber: pinnedBlock.number,
    }));
    expect(readContract).not.toHaveBeenCalledWith(expect.objectContaining({ functionName: "isBasketDistributor" }));
    expect(quote.transaction.to).toBe(router);
    expect(quote.receiver).toBe(payer);
    expect(quote.approval).toEqual({
      token: buying ? a : basketToken, spender: buying ? router : diamond, allowance: 2n * share,
      requiredAllowance: buying ? quote.request.limit : share, transaction: undefined,
    });
    expect(quote.walletShares).toEqual(buying ? undefined : { locked: share, spendable: share });
    expect(quote.request).toMatchObject({
      expectedPresetHash: hashBasketConversionRoutes(routes), routes: [], deadline: 130n,
    });
    const [, steps] = decodeFunctionData({ abi: staticsBasketConversionRouterAbi, data: quote.transaction.data }).args!;
    const zapBuy = staticsBasketConversionZapAbi[0];
    expect(decodeAbiParameters([zapBuy.inputs[3]], steps[0].data)[0]).toEqual(quote.request);
    expect(quote.constituents.map(leg => leg.route)).toEqual(routes);
    expect(decodeFunctionData({ abi: staticsBasketConversionRouterAbi, data: quote.transaction.data })).toMatchObject({
      functionName: "execute",
      args: [walletPoolId, [{
        key: conversionKey,
        params: { zeroForOne: buying, amountSpecified: buying ? share : -share,
          sqrtPriceLimitX96: buying ? 4295128740n : 1461446703485210103287273052203988822378723970341n },
        data: encodeBasketConversionRequest(quote.request),
      }], buying ? 0n : share, {
        maxQuoteIn: buying ? 314n : 0n,
        minQuoteOut: buying ? 0n : 287n,
        minBasketOut: buying ? share : 0n,
        deadline: quote.request.deadline,
      }],
    });
    if (!buying) {
      expect(simulateContract).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        functionName: "quoteExactInput",
        args: [{ exactCurrency: b, exactAmount: 15n, path: currencies.slice(0, -1).reverse().map(
          (intermediateCurrency, index) => expect.objectContaining({
            intermediateCurrency, fee: 13 - index, hookData: hookData[3 - index],
          })) }],
      }));
    }
  });

  it("retains a zap preset commitment and replays the original calldata when it becomes stale", async () => {
    const { client, readContract, call } = walletFixture();
    const quote = await quoteBasketConversion(client, { ...options, routes: undefined });
    expect(quote.request.expectedPresetHash).toBe(hashBasketConversionRoutes(routes));
    expect(quote.request.routes).toEqual([]);
    expect(quote.constituents.map(leg => leg.route)).toEqual(routes);
    expect(unpackBasketAmounts(quote.request.routeLimits, 2)).toEqual([112n, 202n]);
    expect(quote.transaction.data).toBe(buildBasketConversionZapCall("buy", walletPoolId, share, receiver, quote.request));
    const readCount = readContract.mock.calls.length;
    const stale = new Error("InvalidConversionPreset");
    call.mockRejectedValueOnce(stale);
    await expect(simulateBasketConversionQuote(client, quote)).rejects.toBe(stale);
    expect(call).toHaveBeenCalledExactlyOnceWith({ account: payer, ...quote.transaction });
    expect(readContract.mock.calls.length).toBe(readCount);
  });

  it("snapshots caller paths before asynchronous market reads", async () => {
    const { client } = walletFixture();
    const callerRoutes = routes.map(path => ({ ...path, pools: path.pools.map(pool => ({ ...pool })) }));
    const firstFee = callerRoutes[1].pools[0].fee;
    const pending = quoteBasketConversion(client, { ...options, routes: callerRoutes });
    callerRoutes[1].pools[0].fee++;
    const quote = await pending;
    expect(quote.constituents[1].route.pools[0].fee).toBe(firstFee);
    expect(quote.request.routes[1].pools[0].fee).toBe(firstFee);
    expect(quote.request.expectedPresetHash).toBe(zeroHash);
  });

  it("does not turn an invalid explicit path array into a preset request", async () => {
    const { client, readContract, simulateContract } = walletFixture();
    await expect(quoteBasketConversion(client, { ...options, routes: [] })).rejects.toThrow("constituent routes");
    expect(readContract.mock.calls.some(([call]) => call.functionName === "preset")).toBe(false);
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it.each([
    { quoteMint: [110n] },
    { quoteMint: [110n, 19n] },
    { basket: { assets: [a, b], token: basketToken, status: 0, bundleAmounts: [100n] } },
  ])("rejects inconsistent constituent accounting before route pricing", async (state) => {
    const { client, simulateContract } = walletFixture(state);
    await expect(quoteBasketConversion(client, options)).rejects.toThrow("constituent");
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("reports locked wallet shares and caps a fully consumed redemption leg fee", async () => {
    const { client, call, simulateContract } = walletFixture({ quoteRedeem: [90n, 0n] });
    const quote = await quoteBasketConversion(client, { ...options, mode: "sell" });
    expect(quote.walletShares).toEqual({ locked: share, spendable: share });
    expect(quote.constituents[1]).toMatchObject({ baseAmount: 20n, amount: 0n, feeAmount: 20n, quoteAmount: 0n });
    expect(simulateContract).not.toHaveBeenCalled();
    expect(quote.approval).toMatchObject({ token: basketToken, spender: zap, requiredAllowance: share });
    expect(decodeFunctionData({ abi: staticsBasketConversionZapAbi, data: quote.transaction.data }).functionName).toBe("sell");
    const locked = new Error("insufficient spendable shares");
    call.mockRejectedValueOnce(locked);
    await expect(simulateBasketConversionQuote(client, quote)).rejects.toBe(locked);
  });

  it.each(["zap", "router"] as const)("rejects a locked overdraft for %s before pricing or approval reads", async (kind) => {
    const { client, readContract, simulateContract } = walletFixture({ spendableBalanceOf: share - 1n });
    const quote = quoteBasketConversion(client, { ...options, mode: "sell", execution: { kind } });
    await expect(quote).rejects.toBeInstanceOf(InsufficientBasketConversionSharesError);
    await expect(quote).rejects.toMatchObject({ requested: share, spendable: share - 1n, locked: share });
    expect(readContract).not.toHaveBeenCalledWith(expect.objectContaining({ functionName: "allowance" }));
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it.each([
    [{ chainId: 46630 }, "wrong conversion chain"],
    [{ basketId: 8n }, "conversion market unavailable"],
    [{ quote: b }, "conversion market unavailable"],
    [{ poolId }, "conversion market identity mismatch"],
  ] as const)("rejects mismatched market identifiers before pricing", async (override, error) => {
    const { client, simulateContract } = walletFixture();
    await expect(quoteBasketConversion(client, { ...options, ...override })).rejects.toThrow(error);
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it.each([
    { preset: [] },
    { preset: [...routes].reverse() },
    { preset: [routes[0], { ...routes[1], pools: [{ ...routes[1].pools[0], hooks: conversionHook }] }] },
    { isBasketToken: true },
  ])("rejects missing or unsupported preset routes before pricing", async (state) => {
    const { client, simulateContract } = walletFixture(state);
    await expect(quoteBasketConversion(client, { ...options, routes: undefined })).rejects.toThrow(/route/);
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("keeps zap distributor authorization scoped to the requested basket", async () => {
    const { client, simulateContract } = walletFixture({ isBasketDistributor: false });
    await expect(quoteBasketConversion(client, { ...options, mode: "sell" }))
      .rejects.toThrow("conversion sell unavailable");
    expect(simulateContract).not.toHaveBeenCalled();
  });
});
