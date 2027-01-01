import { describe, expect, it, vi } from "vitest";
import {
  decodeFunctionData, encodeAbiParameters, encodeEventTopics, encodeFunctionData, encodeFunctionResult, erc20Abi,
  getAbiItem, zeroAddress, zeroHash, type Abi, type Address, type Log, type PublicClient,
} from "viem";
import {
  buildBorrowToQuoteCall, buildExtendWithQuoteCall, buildRepayWithQuoteCall, decodeBasketCreditConversionSimulationResult,
  quoteBasketCreditConversion, simulateBasketCreditConversionQuote, staticsBasketCreditConversionAbi,
  validateBasketCreditConversionReceipt, type BasketCreditConversionQuoteOptions,
} from "../src/basket-credit-conversion.js";
import { hashBasketConversionRoutes, type BasketConversionRoute } from "../src/basket-conversion.js";
import { packBasketCreditDraw, staticsWalletCreditAbi } from "../src/basket-wallet.js";
import { packBasketAmounts, unpackBasketAmounts, v4PoolId } from "../src/index.js";
import { robinhoodChain } from "../src/generated/robinhoodChain.js";
import solidityAbi from "./fixtures/basket-credit-conversion-abi.json";

const address = (byte: string) => `0x${byte.repeat(20)}` as Address;
const diamond = address("11");
const zap = address("22");
const borrower = address("33");
const otherPayer = address("44");
const quoter = address("55");
const basketToken = address("66");
const hook = address("77");
const asset = address("88");
const quoteToken = robinhoodChain.contracts.usdg.address;
const chainId = robinhoodChain.chainId;
const basketId = 7n;
const loanId = 0n;
const walletBalance = 300n;
const blockNumber = 1000n;
const timestamp = 100n;
const maturity = 150;
const loanDuration = 70;
const assets = [quoteToken, asset];
const makePool = (a: Address, b: Address) => {
  const [currency0, currency1] = [a, b].sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase()));
  return { currency0, currency1, hooks: zeroAddress, fee: 500, tickSpacing: 10 };
};
const key = { ...makePool(quoteToken, basketToken), fee: 0, tickSpacing: 1, hooks: hook };
const poolId = v4PoolId(key);
const baseOptions = { chainId, diamond, quoter, payer: borrower, quote: quoteToken, basketId, poolId, slippageBps: 100n };
const routes: readonly BasketConversionRoute[] = [
  { currencies: [quoteToken], pools: [], hookData: [] },
  { currencies: [quoteToken, asset], pools: [makePool(quoteToken, asset)], hookData: ["0xaabb"] },
];
const request = { deadline: 220n, limit: 50n, routeLimits: packBasketAmounts([10n, 40n]),
  expectedPresetHash: zeroHash, routes };
const principalPayments = [{ asset: quoteToken, amount: 100n }, { asset, amount: 20n }];
const draw = { basketId, increase: false, gross: [{ asset: quoteToken, amount: 101n }, { asset, amount: 21n }],
  maxLockedShares: 200n } as const;
const borrowOptions = { ...baseOptions, operation: "borrow", draw } as const;
const repayOptions = { ...baseOptions, operation: "repay", payer: otherPayer, loanId, amounts: principalPayments } as const;
const extendOptions = { ...baseOptions, operation: "extend", loanId } as const;
const borrowQuote = { assets, gross: [101n, 21n], fees: [1n, 1n], net: [100n, 20n], principals: [101n, 21n],
  maturity, creditIncrement: 1n, currentLockedShares: 0n, resultingLockedShares: 150n, releasedBackingUsed: [0n, 0n],
  recoveryBurnShares: 100n, maxRecoveryBurnShares: 120n };
const loan = { loanId, borrower, basketId, maturity, assets, principals: [100n, 20n],
  impairedPrincipals: [0n, 0n], recoverableAt: 3_750n };
const market = { key, basketId, basketToken, quote: quoteToken, active: true };
const basket = { assets, token: basketToken, status: 0, loanDuration };

function fixture(overrides: Record<string, unknown> = {}) {
  const responses: Record<string, unknown> = {
    basketConversionMarket: market,
    basketConversionConfiguration: { hook, zap },
    protocolPoolSwapsBlocked: false,
    basket,
    pausedActions: 0n,
    isBasketAssetImpaired: false,
    quoteBorrow: borrowQuote,
    quoteExtension: [assets, [5n, 1n]],
    loan,
    balanceOf: walletBalance,
    preset: routes,
    allowance: 0n,
    isBasketToken: false,
    ...overrides,
  };
  const readContract = vi.fn(({ functionName, args }: { functionName: string; args?: readonly unknown[]; blockNumber?: bigint }) => {
    if (!(functionName in responses)) throw new Error(`unexpected contract read: ${functionName}`);
    const result = responses[functionName];
    return typeof result === "function" ? result(args) : result;
  });
  const simulateContract = vi.fn().mockResolvedValue({ result: [200n, 20n] });
  const call = vi.fn();
  const getChainId = vi.fn().mockResolvedValue(chainId);
  const getBlock = vi.fn().mockResolvedValue({ number: blockNumber, timestamp });
  const client = { readContract, simulateContract, call, getChainId, getBlock } as unknown as PublicClient;
  return { client, readContract, simulateContract, call, getChainId, getBlock };
}

function eventLog(abi: Abi, eventName: string, args: Record<string, unknown>, emitter = diamond): Log {
  const event = getAbiItem({ abi, name: eventName });
  if (event.type !== "event") throw new Error("invalid test fixture event");
  return { address: emitter, topics: encodeEventTopics({ abi, eventName, args }),
    data: encodeAbiParameters(event.inputs.filter(input => !input.indexed), event.inputs.filter(input => !input.indexed)
      .map(input => args[input.name])), blockHash: zeroHash, transactionHash: zeroHash,
    blockNumber, logIndex: 0, transactionIndex: 0, removed: false } as Log;
}

const minedReceipt = (logs: readonly Log[]) => ({ status: "success" as const, logs: [...logs] });
const settlementArgs = { loanId, poolId, quote: quoteToken, quoteAmount: 300n };

describe("basket credit conversion ABI", () => {
  it("encodes all credit conversions against the compiled Solidity interface", () => {
    const preset = { ...request, routes: [], expectedPresetHash: hashBasketConversionRoutes(routes) };
    for (const conversionRequest of [request, preset]) {
      expect(buildBorrowToQuoteCall(poolId, assets, draw, conversionRequest)).toBe(encodeFunctionData({
        abi: solidityAbi as Abi, functionName: "borrowToQuote",
        args: [poolId, { basketId, increase: false, loanId, gross: "0x016515", maxLockedShares: 200n,
          maxReleasedBackingUsed: "0x" }, conversionRequest],
      }));
      expect(buildRepayWithQuoteCall(poolId, loanId, assets, principalPayments, conversionRequest)).toBe(encodeFunctionData({
        abi: solidityAbi as Abi, functionName: "repayWithQuote", args: [poolId, loanId, "0x016414", conversionRequest],
      }));
      expect(buildExtendWithQuoteCall(poolId, loanId, conversionRequest)).toBe(encodeFunctionData({
        abi: solidityAbi as Abi, functionName: "extendWithQuote", args: [poolId, loanId, conversionRequest],
      }));
    }
  });

  it("matches compiled request names, settlement event signatures and indexed fields", () => {
    const deployed = solidityAbi as Abi;
    for (const item of staticsBasketCreditConversionAbi) {
      const compiled = getAbiItem({ abi: deployed, name: item.name });
      expect(item.type).toBe(compiled.type);
      if (item.type === "event" && compiled.type === "event") {
        expect(item.inputs.map(input => [input.name, input.type, "indexed" in input && input.indexed]))
          .toEqual(compiled.inputs.map(input => [input.name, input.type, input.indexed ?? false]));
        expect(encodeEventTopics({ abi: staticsBasketCreditConversionAbi, eventName: item.name }))
          .toEqual(encodeEventTopics({ abi: deployed, eventName: item.name }));
      } else if (item.type === "function" && compiled.type === "function") {
        expect(item.inputs.map(input => input.name)).toEqual(compiled.inputs.map(input => input.name));
      }
    }
  });

  it("requires zero limits and empty inline paths for skipped constituent selection", () => {
    const skipped = { currencies: [], pools: [], hookData: [] };
    const withSkip = { ...request, routeLimits: packBasketAmounts([10n, 0n]), routes: [routes[0], skipped] };
    const selectiveDraw = { ...draw, gross: draw.gross.slice(0, 1) };
    const selectivePayment = principalPayments.slice(0, 1);
    expect(buildRepayWithQuoteCall(poolId, loanId, assets, selectivePayment, withSkip)).toBeDefined();
    expect(buildBorrowToQuoteCall(poolId, assets, selectiveDraw, withSkip)).toBeDefined();
    expect(buildExtendWithQuoteCall(poolId, loanId, withSkip)).toBeDefined();
    expect(() => buildRepayWithQuoteCall(poolId, loanId, assets, selectivePayment, request)).toThrow("skipped");
    expect(() => buildBorrowToQuoteCall(poolId, assets, draw, withSkip)).toThrow("selected");
    expect(() => buildBorrowToQuoteCall(poolId, assets, { ...draw, gross: [] }, request)).toThrow("positive amount");
    expect(() => buildRepayWithQuoteCall(poolId, loanId, assets, [{ asset: basketToken, amount: 1n }], request))
      .toThrow("unknown basket asset");
  });
});

describe("USDG credit quotes", () => {
  it("binds market, origination amounts, sell preset, wallet balances and swap quotes to one block", async () => {
    const { client, readContract, simulateContract, getBlock } = fixture();
    const expectedPresetHash = hashBasketConversionRoutes(routes);
    const quote = await quoteBasketCreditConversion(client, { ...borrowOptions, expectedPresetHash });
    expect(quote).toMatchObject({ operation: "borrow", borrowQuote, approval: undefined, borrower, payer: borrower,
      quoteAmount: 300n, blockNumber, timestamp, transaction: { to: diamond },
      request: { limit: 297n, deadline: 220n, expectedPresetHash, routes: [] },
      tradingCosts: { feeAmount: null, priceImpactBps: null },
    });
    expect(unpackBasketAmounts(quote.request.routeLimits)).toEqual([99n, 198n]);
    expect(getBlock).toHaveBeenCalledTimes(1);
    expect(readContract.mock.calls.every(([call]) => call.blockNumber === blockNumber)).toBe(true);
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({ functionName: "preset", args: [poolId, false] }));
    expect(readContract.mock.calls.some(([call]) => ["allowance", "isBasketDistributor"].includes(call.functionName))).toBe(false);
    expect(simulateContract).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ blockNumber, address: quoter,
      functionName: "quoteExactInputSingle", args: [expect.objectContaining({ exactAmount: 20n, zeroForOne: false })] }));
    expect(decodeFunctionData({ abi: staticsBasketCreditConversionAbi, data: quote.transaction.data }))
      .toMatchObject({ functionName: "borrowToQuote", args: [poolId, packBasketCreditDraw(assets, draw), quote.request] });
  });

  it("bounds increases to before maturity and preserves loan ID zero", async () => {
    const { client, call, getBlock, readContract } = fixture();
    const increasing = { ...draw, increase: true, loanId } as const;
    const quote = await quoteBasketCreditConversion(client, { ...borrowOptions, draw: increasing });
    expect(quote.request.deadline).toBe(149n);
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({
      functionName: "quoteBorrow", args: [borrower, { basketId, increase: true, loanId, gross: "0x016515",
        maxLockedShares: 0n, maxReleasedBackingUsed: "0x" }],
    }));
    call.mockResolvedValueOnce({ data: encodeFunctionResult({
      abi: solidityAbi as Abi, functionName: "borrowToQuote", result: [1n, 300n],
    }) });
    await expect(simulateBasketCreditConversionQuote(client, quote)).rejects.toThrow("unexpected loan ID");
    getBlock.mockResolvedValueOnce({ number: blockNumber, timestamp: BigInt(maturity) });
    await expect(quoteBasketCreditConversion(client, { ...borrowOptions, draw: increasing })).rejects.toThrow("loan expired");
  });

  it("uses the exact USDG amount for zero-hop draws and partial repayments", async () => {
    const { client, simulateContract } = fixture({ quoteBorrow: { ...borrowQuote, gross: [101n, 0n], net: [100n, 0n],
      fees: [1n, 0n], principals: [101n, 0n], releasedBackingUsed: [3n, 0n] } });
    const selectedDraw = { ...draw, gross: draw.gross.slice(0, 1),
      maxReleasedBackingUsed: [{ asset: quoteToken, amount: 3n }] } as const;
    const sale = await quoteBasketCreditConversion(client, { ...borrowOptions, draw: selectedDraw, routes });
    expect(sale.quoteAmount).toBe(100n);
    expect(sale.request.routes[1].currencies).toEqual([]);
    expect(unpackBasketAmounts(sale.request.routeLimits)).toEqual([99n, 0n]);

    const pay = await quoteBasketCreditConversion(client, { ...repayOptions, amounts: [{ asset: quoteToken, amount: 10n }],
      routes });
    expect(pay.quoteAmount).toBe(10n);
    expect(pay.request.routes[1].currencies).toEqual([]);
    expect(unpackBasketAmounts(pay.request.routeLimits)).toEqual([11n, 0n]);
    expect(decodeFunctionData({ abi: staticsBasketCreditConversionAbi, data: pay.transaction.data }).args?.[2])
      .toBe("0x010a00");
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("allows a skipped healthy constituent as the intermediate in a selected route", async () => {
    const terminal = address("99");
    const selectedRoute = { currencies: [quoteToken, asset, terminal],
      pools: [makePool(quoteToken, asset), makePool(asset, terminal)], hookData: ["0x", "0x"] } as const;
    const marketAssets = [...assets, terminal];
    const { client, simulateContract } = fixture({ basket: { ...basket, assets: marketAssets },
      loan: { ...loan, assets: marketAssets, principals: [100n, 20n, 5n] } });
    const skipped = { currencies: [], pools: [], hookData: [] };
    const quote = await quoteBasketCreditConversion(client, { ...repayOptions, amounts: [{ asset: terminal, amount: 5n }],
      routes: [skipped, skipped, selectedRoute] });
    expect(unpackBasketAmounts(quote.request.routeLimits)).toEqual([0n, 0n, 202n]);
    expect(simulateContract).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ functionName: "quoteExactOutput" }));
  });

  it("uses exact-output prices and one capped USDG approval for repayment by anyone after maturity", async () => {
    const { client, readContract, getBlock, simulateContract } = fixture({ basket: { ...basket, status: 1 }, pausedActions: 6n });
    getBlock.mockResolvedValue({ blockNumber, number: blockNumber, timestamp: 160n });
    const quote = await quoteBasketCreditConversion(client, repayOptions);
    expect(quote).toMatchObject({ operation: "repay", borrower, payer: otherPayer, loan, loanId,
      request: { limit: 303n }, approval: { token: quoteToken, spender: zap, requiredAllowance: 303n, allowance: 0n },
    });
    expect(decodeFunctionData({ abi: erc20Abi, data: quote.approval!.transaction!.data }))
      .toEqual({ functionName: "approve", args: [zap, 303n] });
    expect(unpackBasketAmounts(quote.request.routeLimits)).toEqual([101n, 202n]);
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({ functionName: "allowance", address: quoteToken,
      args: [otherPayer, zap], blockNumber }));
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({ functionName: "preset", args: [poolId, true] }));
    expect(readContract).not.toHaveBeenCalledWith(expect.objectContaining({ functionName: "pausedActions" }));
    expect(simulateContract).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ blockNumber,
      functionName: "quoteExactOutputSingle", args: [expect.objectContaining({ exactAmount: 20n, zeroForOne: true })] }));
  });

  it("quotes only extension fees, caps deadline at maturity, and recognizes existing USDG allowance", async () => {
    const { client, readContract, simulateContract } = fixture({ allowance: 500n });
    const quote = await quoteBasketCreditConversion(client, { ...extendOptions, routes });
    expect(quote).toMatchObject({ operation: "extend", maturity: 150n, nextMaturity: 220n, loan,
      request: { limit: 208n, deadline: 150n, routes, expectedPresetHash: zeroHash },
      approval: { requiredAllowance: 208n, allowance: 500n, transaction: undefined } });
    expect(unpackBasketAmounts(quote.request.routeLimits)).toEqual([6n, 202n]);
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({ functionName: "quoteExtension", args: [loanId], blockNumber }));
    expect(readContract).not.toHaveBeenCalledWith(expect.objectContaining({ functionName: "preset" }));
    expect(simulateContract).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ blockNumber,
      functionName: "quoteExactOutputSingle", args: [expect.objectContaining({ exactAmount: 1n })] }));
  });

  it("preserves exact-input reverse paths and exact-output forward paths for multi-hop legs", async () => {
    const mid = address("99");
    const paths = [routes[0], { currencies: [quoteToken, mid, asset], pools: [makePool(quoteToken, mid), makePool(mid, asset)],
      hookData: ["0x01", "0x02"] }] as const;
    const { client, simulateContract } = fixture();
    await quoteBasketCreditConversion(client, { ...borrowOptions, routes: paths });
    expect(simulateContract).toHaveBeenLastCalledWith(expect.objectContaining({ functionName: "quoteExactInput", blockNumber,
      args: [expect.objectContaining({ exactCurrency: asset, path: [
        expect.objectContaining({ intermediateCurrency: mid, hookData: "0x02" }),
        expect.objectContaining({ intermediateCurrency: quoteToken, hookData: "0x01" }),
      ] })] }));
    await quoteBasketCreditConversion(client, { ...repayOptions, routes: paths });
    expect(simulateContract).toHaveBeenLastCalledWith(expect.objectContaining({ functionName: "quoteExactOutput", blockNumber,
      args: [expect.objectContaining({ exactCurrency: asset, path: [
        expect.objectContaining({ intermediateCurrency: quoteToken, hookData: "0x01" }),
        expect.objectContaining({ intermediateCurrency: mid, hookData: "0x02" }),
      ] })] }));
  });

  it.each([
    [{ ...market, active: false }, basket, false],
    [market, basket, true],
    [market, { ...basket, status: 3 }, false],
    [{ ...market, basketId: 8n }, basket, false],
    [{ ...market, quote: otherPayer }, basket, false],
  ])("rejects unavailable or unbound market identity", async (market, basket, blocked) => {
    const { client, simulateContract } = fixture({ basketConversionMarket: market, basket, protocolPoolSwapsBlocked: blocked });
    await expect(quoteBasketCreditConversion(client, repayOptions)).rejects.toThrow("market unavailable");
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("enforces chain, USDG and preset commitments before producing calldata", async () => {
    const { client, getChainId, readContract, simulateContract } = fixture();
    await expect(quoteBasketCreditConversion(client, { ...borrowOptions, quote: asset })).rejects.toThrow("requires USDG");
    expect(readContract).not.toHaveBeenCalled();
    getChainId.mockResolvedValueOnce(100);
    await expect(quoteBasketCreditConversion(client, borrowOptions)).rejects.toThrow("wrong conversion chain");
    await expect(quoteBasketCreditConversion(client, { ...borrowOptions, expectedPresetHash: `0x${"fa".repeat(32)}` }))
      .rejects.toThrow("preset changed");
    await expect(quoteBasketCreditConversion(client, { ...borrowOptions, expectedPresetHash: hashBasketConversionRoutes(routes),
      routes })).rejects.toThrow("invalid expected credit conversion preset");
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it.each([
    [borrowOptions, { basket: { ...basket, status: 1 } }, "market unavailable"],
    [extendOptions, { basket: { ...basket, status: 2 } }, "market unavailable"],
    [borrowOptions, { pausedActions: 2n }, "borrow paused"],
    [extendOptions, { pausedActions: 4n }, "extend paused"],
    [borrowOptions, { balanceOf: 149n }, "insufficient wallet shares"],
    [{ ...borrowOptions, draw: { ...draw, maxLockedShares: 149n } }, {}, "authorized maximum"],
    [borrowOptions, { quoteBorrow: { ...borrowQuote, releasedBackingUsed: [1n, 0n] } }, "released backing use"],
    [{ ...repayOptions, amounts: [{ asset, amount: 21n }] }, {}, "exceeds healthy principal"],
    [extendOptions, { loan: { ...loan, borrower: otherPayer } }, "only the borrower"],
    [extendOptions, { loan: { ...loan, maturity: 99 } }, "loan expired"],
    [extendOptions, { loan: { ...loan, maturity: 2 ** 40 - 1 } }, "maturity overflow"],
    [repayOptions, { loan: { ...loan, basketId: 8n } }, "loan does not match"],
    [repayOptions, { loan: { ...loan, assets: [asset, quoteToken] } }, "market constituents"],
  ])("rejects ineligible credit before route quoting case %#", async (options, responses, reason) => {
    const { client, simulateContract } = fixture(responses);
    await expect(quoteBasketCreditConversion(client, options as BasketCreditConversionQuoteOptions)).rejects.toThrow(reason);
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("skips impaired legs without quoting them and writes zero limits in presets and inline calls", async () => {
    const { client, simulateContract } = fixture({ basket: { ...basket, status: 2 },
      loan: { ...loan, principals: [100n, 0n], impairedPrincipals: [0n, 20n] },
      isBasketAssetImpaired: ([, token]: [bigint, Address]) => token === asset });
    const selected = { ...repayOptions, amounts: principalPayments.slice(0, 1) };
    await expect(quoteBasketCreditConversion(client, repayOptions)).rejects.toThrow("exceeds healthy principal");
    const preset = await quoteBasketCreditConversion(client, selected);
    expect(preset.constituents[1]).toMatchObject({ asset, amount: 0n, impaired: true, quoteAmount: 0n, quoteLimit: 0n });
    expect(preset.request.expectedPresetHash).toBe(hashBasketConversionRoutes(routes));
    expect(preset.request.routes).toEqual([]);
    expect(preset.request.limit).toBe(101n);
    expect(unpackBasketAmounts(preset.request.routeLimits)).toEqual([101n, 0n]);
    const inline = await quoteBasketCreditConversion(client, { ...selected, routes });
    expect(inline.request.routes[1]).toEqual({ currencies: [], pools: [], hookData: [] });
    expect(inline.request.expectedPresetHash).toBe(zeroHash);
    expect(simulateContract).not.toHaveBeenCalled();
  });

  it("blocks impaired path intermediates and impaired USDG on any healthy route", async () => {
    const a = address("99");
    const paths = [routes[0], routes[1], { currencies: [quoteToken, asset, a], pools: [makePool(quoteToken, asset), makePool(asset, a)],
      hookData: ["0x", "0x"] }] as const;
    const expandedAssets = [...assets, a];
    for (const impairedToken of [asset, quoteToken]) {
      const { client, simulateContract } = fixture({ basket: { ...basket, status: 2, assets: expandedAssets },
        loan: { ...loan, assets: expandedAssets, principals: [100n, 20n, 5n] }, preset: paths,
        isBasketAssetImpaired: ([, token]: [bigint, Address]) => token === impairedToken });
      await expect(quoteBasketCreditConversion(client, { ...repayOptions, amounts: [{ asset: a, amount: 5n }] }))
        .rejects.toThrow("impaired currency");
      expect(simulateContract).not.toHaveBeenCalled();
    }
  });

  it("allows a zero-fee extension with no quote-token approval", async () => {
    const { client, simulateContract, readContract } = fixture({ quoteExtension: [assets, [0n, 0n]] });
    const quote = await quoteBasketCreditConversion(client, extendOptions);
    expect(quote).toMatchObject({ quoteAmount: 0n, request: { limit: 0n }, approval: undefined });
    expect(unpackBasketAmounts(quote.request.routeLimits)).toEqual([0n, 0n]);
    expect(simulateContract).not.toHaveBeenCalled();
    expect(readContract).not.toHaveBeenCalledWith(expect.objectContaining({ functionName: "allowance" }));
  });
});

describe("credit settlement verification", () => {
  it("simulates the full prepared calldata from the payer and enforces the aggregate bound", async () => {
    const { client, call } = fixture();
    const quote = await quoteBasketCreditConversion(client, repayOptions);
    const result = encodeFunctionResult({ abi: staticsBasketCreditConversionAbi, functionName: "repayWithQuote", result: 302n });
    call.mockResolvedValueOnce({ data: result });
    await expect(simulateBasketCreditConversionQuote(client, quote)).resolves.toEqual({ loanId, quoteAmount: 302n });
    expect(call).toHaveBeenCalledExactlyOnceWith({ account: otherPayer, ...quote.transaction });
    expect(() => decodeBasketCreditConversionSimulationResult(encodeFunctionResult({ abi: staticsBasketCreditConversionAbi,
      functionName: "repayWithQuote", result: 304n }), quote)).toThrow("bounds");
    expect(() => decodeBasketCreditConversionSimulationResult(undefined, quote)).toThrow("no result");
  });

  it("checks exact borrow proceeds and matches its origination event and returned loan ID", async () => {
    const { client, call } = fixture();
    const quote = await quoteBasketCreditConversion(client, borrowOptions);
    const returned = encodeFunctionResult({ abi: staticsBasketCreditConversionAbi, functionName: "borrowToQuote", result: [loanId, 299n] });
    call.mockResolvedValue({ data: returned });
    await expect(simulateBasketCreditConversionQuote(client, quote)).resolves.toEqual({ loanId, quoteAmount: 299n });
    const borrowed = eventLog(solidityAbi as Abi, "LoanBorrowedToQuote", { ...settlementArgs, borrower });
    const drawn = { basketId, loanId, borrower, receiver: borrower, increase: false, maturity };
    const changes = borrowQuote.gross.map((principal, index) => eventLog(staticsWalletCreditAbi, "LoanPrincipalChanged",
      { basketId, loanId, borrower, asset: assets[index], previousPrincipal: 0n, principal }));
    expect(validateBasketCreditConversionReceipt(minedReceipt([borrowed,
      eventLog(staticsWalletCreditAbi, "LoanDrawn", drawn), ...changes]), quote))
      .toEqual({ loanId, quoteAmount: 300n, maturity: 150n });
    expect(() => validateBasketCreditConversionReceipt(minedReceipt([borrowed,
      eventLog(staticsWalletCreditAbi, "LoanDrawn", { ...drawn, increase: true }), ...changes]), quote))
      .toThrow("loan draw");
    expect(() => validateBasketCreditConversionReceipt(minedReceipt([borrowed,
      eventLog(staticsWalletCreditAbi, "LoanDrawn", drawn), changes[0]]), quote)).toThrow("principal change");
  });

  it("binds the repayment receipt to exact quote token, Diamond, market, payer, original borrower and loan", async () => {
    const { client } = fixture();
    const quote = await quoteBasketCreditConversion(client, repayOptions);
    const args = { ...settlementArgs, payer: otherPayer };
    const directRepaid = eventLog(staticsWalletCreditAbi, "LoanRepaid", { loanId, basketId, borrower, payer: otherPayer });
    const changes = principalPayments.map(({ asset, amount }) => eventLog(staticsWalletCreditAbi, "LoanPrincipalChanged",
      { basketId, loanId, borrower, asset, previousPrincipal: amount, principal: 0n }));
    const converted = eventLog(solidityAbi as Abi, "LoanRepaidWithQuote", args);
    expect(validateBasketCreditConversionReceipt(minedReceipt([directRepaid, converted, ...changes]), quote)).toEqual({ loanId, quoteAmount: 300n });
    for (const invalid of [{ loanId: 1n }, { payer: borrower }, { poolId: zeroHash }, { quote: asset }]) {
      const event = eventLog(solidityAbi as Abi, "LoanRepaidWithQuote", { ...args, ...invalid });
      expect(() => validateBasketCreditConversionReceipt(minedReceipt([directRepaid, event]), quote)).toThrow("settlement event");
    }
    expect(() => validateBasketCreditConversionReceipt(minedReceipt([converted, converted, directRepaid]), quote)).toThrow("ambiguous");
    expect(() => validateBasketCreditConversionReceipt(minedReceipt([directRepaid, { ...converted, address: zap }]), quote))
      .toThrow("settlement event");
    expect(() => validateBasketCreditConversionReceipt(minedReceipt([converted, ...changes]), quote)).toThrow("repayment event");
    expect(() => validateBasketCreditConversionReceipt({ status: "reverted", logs: [] }, quote)).toThrow("reverted");
  });

  it("rejects skipped, unknown and repeated principal changes in a selective settlement", async () => {
    const { client } = fixture();
    const quote = await quoteBasketCreditConversion(client, { ...repayOptions, amounts: principalPayments.slice(0, 1) });
    const converted = eventLog(solidityAbi as Abi, "LoanRepaidWithQuote", { ...settlementArgs, quoteAmount: 100n, payer: otherPayer });
    const repaid = eventLog(staticsWalletCreditAbi, "LoanRepaid", { loanId, basketId, borrower, payer: otherPayer });
    const change = { basketId, loanId, borrower, asset: quoteToken, previousPrincipal: 100n, principal: 0n };
    const valid = eventLog(staticsWalletCreditAbi, "LoanPrincipalChanged", change);
    expect(validateBasketCreditConversionReceipt(minedReceipt([converted, repaid, valid]), quote)).toEqual({ loanId, quoteAmount: 100n });
    for (const unexpected of [asset, basketToken, quoteToken]) {
      const extra = eventLog(staticsWalletCreditAbi, "LoanPrincipalChanged", { ...change, asset: unexpected });
      expect(() => validateBasketCreditConversionReceipt(minedReceipt([converted, repaid, valid, extra]), quote))
        .toThrow("unexpected constituent principal change");
    }
  });

  it("checks the exact next extension maturity in the corresponding loan event", async () => {
    const { client } = fixture();
    const quote = await quoteBasketCreditConversion(client, extendOptions);
    const payment = eventLog(solidityAbi as Abi, "LoanExtendedWithQuote", { ...settlementArgs, payer: borrower, quoteAmount: 205n });
    const maturity = 220;
    expect(validateBasketCreditConversionReceipt(minedReceipt([payment,
      eventLog(staticsWalletCreditAbi, "LoanExtended", { loanId, basketId, borrower, maturity })]), quote))
      .toEqual({ loanId, quoteAmount: 205n, maturity: 220n });
    expect(() => validateBasketCreditConversionReceipt(minedReceipt([payment,
      eventLog(staticsWalletCreditAbi, "LoanExtended", { loanId, basketId, borrower, maturity: 290 })]), quote)).toThrow("extension event");
  });
});
