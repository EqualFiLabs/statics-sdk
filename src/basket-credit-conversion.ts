import {
  decodeFunctionResult, encodeFunctionData, erc20Abi, isAddress, parseAbi, parseAbiParameters, parseEventLogs,
  zeroAddress, zeroHash, type Address, type Hex, type PublicClient, type TransactionReceipt,
} from "viem";
import { staticsBasketConversionHookAbi } from "./basket-conversion.js";
import {
  buildQuotedRequest, copyRoutes, hashBasketConversionRoutes, loadConversionMarket, quoteConversionLegs,
  requestParameter, requireSupportedRouteCurrencies, same, uint, validateConstituentRoutes,
  validateConversionRequest, validateSlippage, type BasketConversionRequest, type BasketConversionRoute,
} from "./basket-conversion-shared.js";
import {
  basketCreditDrawParameter, orderBasketCreditAmounts, packBasketCreditAmounts, packBasketCreditDraw,
  quoteBorrow, quoteExtension, readWalletLoan, staticsLendingErrorAbi, staticsWalletCreditAbi,
  type BasketCreditAmount, type BasketCreditDraw,
} from "./basket-wallet.js";
import { unpackBasketAmounts } from "./packed-basket-amounts.js";
import { robinhoodChain } from "./generated/robinhoodChain.js";

export type BasketCreditConversionOperation = "borrow" | "repay" | "extend";

const creditRequest = { ...requestParameter, name: "request" } as const;
const creditSale = {
  type: "function", name: "borrowToQuote", stateMutability: "nonpayable",
  inputs: [...parseAbiParameters("bytes32 poolId"), basketCreditDrawParameter, creditRequest],
  outputs: parseAbiParameters("uint256 loanId,uint256 quoteOut"),
} as const;
const creditPayment = {
  type: "function", stateMutability: "nonpayable",
  inputs: [...parseAbiParameters("bytes32 poolId,uint256 loanId"), creditRequest],
  outputs: parseAbiParameters("uint256 quoteIn"),
} as const;
const creditEvents = parseAbi([
  "event LoanBorrowedToQuote(uint256 indexed loanId,bytes32 indexed poolId,address indexed borrower,address quote,uint256 quoteAmount)",
  "event LoanRepaidWithQuote(uint256 indexed loanId,bytes32 indexed poolId,address indexed payer,address quote,uint256 quoteAmount)",
  "event LoanExtendedWithQuote(uint256 indexed loanId,bytes32 indexed poolId,address indexed payer,address quote,uint256 quoteAmount)",
]);
export const staticsBasketCreditConversionAbi = [
  creditSale,
  { ...creditPayment, name: "repayWithQuote",
    inputs: [...parseAbiParameters("bytes32 poolId,uint256 loanId,bytes amounts"), creditRequest] },
  { ...creditPayment, name: "extendWithQuote" },
  ...creditEvents,
] as const;
export const staticsBasketCreditConversionErrorAbi = [
  ...staticsLendingErrorAbi,
  ...parseAbi([
    "error CreditMarketMismatch(bytes32 poolId,uint256 loanBasketId,uint256 marketBasketId)",
    "error CreditConversionArrivalMismatch(address asset)",
    "error CreditConversionImpairmentChanged(uint256 basketId)",
    "error ConversionUnavailable()",
    "error InvalidConversionPreset()",
    "error InvalidConversionRoute()",
    "error ConversionExpired()",
    "error ConversionBound()",
    "error InexactConversionTransfer()",
  ]),
] as const;

const creditStateAbi = parseAbi([
  "function isBasketAssetImpaired(uint256 basketId,address asset) view returns (bool)",
  "function pausedActions() view returns (uint256)",
]);
const action = { borrow: 1n << 1n, extend: 1n << 2n } as const;
const maximumMaturity = (1n << 40n) - 1n;
const creditFunction = { borrow: "borrowToQuote", repay: "repayWithQuote", extend: "extendWithQuote" } as const;

function validateSelectiveRequest(request: BasketConversionRequest, selected: readonly bigint[]): void {
  validateConversionRequest(request, true);
  const limits = unpackBasketAmounts(request.routeLimits, selected.length);
  for (const [index, amount] of selected.entries()) {
    const route = request.routes[index];
    if (amount === 0n && (limits[index] !== 0n || (route && route.currencies.length !== 0))) {
      throw new Error("skipped credit legs require zero limits and empty inline routes");
    }
    if (amount !== 0n && route && route.currencies.length === 0) {
      throw new Error("selected credit legs require a route");
    }
  }
}

export function buildBorrowToQuoteCall(
  poolId: Hex, assets: readonly Address[], draw: BasketCreditDraw, request: BasketConversionRequest,
): Hex {
  const packed = packBasketCreditDraw(assets, draw);
  validateSelectiveRequest(request, unpackBasketAmounts(packed.gross, assets.length));
  return encodeFunctionData({
    abi: staticsBasketCreditConversionAbi, functionName: "borrowToQuote", args: [poolId, packed, request],
  });
}

export function buildRepayWithQuoteCall(
  poolId: Hex, loanId: bigint, assets: readonly Address[], amounts: readonly BasketCreditAmount[],
  request: BasketConversionRequest,
): Hex {
  const packed = packBasketCreditAmounts(assets, amounts);
  validateSelectiveRequest(request, unpackBasketAmounts(packed, assets.length));
  return encodeFunctionData({
    abi: staticsBasketCreditConversionAbi, functionName: "repayWithQuote", args: [poolId, loanId, packed, request],
  });
}

export function buildExtendWithQuoteCall(poolId: Hex, loanId: bigint, request: BasketConversionRequest): Hex {
  validateConversionRequest(request, true);
  return encodeFunctionData({
    abi: staticsBasketCreditConversionAbi, functionName: "extendWithQuote", args: [poolId, loanId, request],
  });
}

export type BasketCreditConversionQuoteOptions = Readonly<{
  chainId: number;
  diamond: Address;
  quoter: Address;
  payer: Address;
  poolId: Hex;
  basketId: bigint;
  /** The USDG address from the trusted deployment configuration. */
  quote: Address;
  slippageBps: bigint;
  /** Ordered quote-to-constituent routes. Omit to read the onchain preset for this direction. */
  routes?: readonly BasketConversionRoute[];
  /** For preset quotes, optionally require the onchain preset to match a reviewed commitment. */
  expectedPresetHash?: Hex;
} & (
  | { operation: "borrow"; draw: BasketCreditDraw }
  | { operation: "repay"; loanId: bigint; amounts: readonly BasketCreditAmount[] }
  | { operation: "extend"; loanId: bigint }
)>;

function validateQuoteOptions(options: BasketCreditConversionQuoteOptions): void {
  if (![options.diamond, options.quoter, options.payer, options.quote].every(address =>
    isAddress(address, { strict: false }) && !same(address, zeroAddress))) throw new Error("invalid credit conversion address");
  if (options.chainId === robinhoodChain.chainId && !same(options.quote, robinhoodChain.contracts.usdg.address)) {
    throw new Error("credit conversion requires USDG");
  }
  if (options.expectedPresetHash !== undefined && (options.routes !== undefined ||
      !/^0x[0-9a-fA-F]{64}$/.test(options.expectedPresetHash) || options.expectedPresetHash.toLowerCase() === zeroHash)) {
    throw new Error("invalid expected credit conversion preset");
  }
  validateSlippage(options.slippageBps);
  uint(options.basketId, "basket ID");
  if (options.operation === "borrow") {
    if (options.draw.basketId !== options.basketId) throw new Error("draw does not match the conversion market basket");
  } else {
    uint(options.loanId, "loan ID");
  }
}

function requireConstituentOrder(actual: readonly Address[], expected: readonly Address[]): void {
  if (actual.length !== expected.length || actual.some((address, index) => !same(address, expected[index]))) {
    throw new Error("credit does not match market constituents");
  }
}

async function loadCreditTerms(
  client: PublicClient, options: BasketCreditConversionQuoteOptions,
  context: Awaited<ReturnType<typeof loadConversionMarket>>,
) {
  const { diamond, payer, basketId, operation } = options;
  const { basket, blockNumber, timestamp } = context;
  if (operation !== "repay") {
    const paused = await client.readContract({ address: diamond, abi: creditStateAbi, functionName: "pausedActions", blockNumber });
    if ((paused & action[operation]) !== 0n) throw new Error(`credit ${operation} paused`);
  }
  if (operation === "borrow") {
    const { draw } = options;
    const [borrowQuote, walletBalance] = await Promise.all([
      quoteBorrow(client, diamond, payer, basket.assets, draw, blockNumber),
      client.readContract({ address: basket.token, abi: erc20Abi, functionName: "balanceOf", args: [payer], blockNumber }),
    ]);
    if (draw.increase && timestamp >= BigInt(borrowQuote.maturity)) throw new Error("loan expired");
    if (borrowQuote.resultingLockedShares > walletBalance) throw new Error("insufficient wallet shares for the resulting credit lock");
    if (borrowQuote.resultingLockedShares > draw.maxLockedShares) throw new Error("resulting credit lock exceeds the authorized maximum");
    const caps = orderBasketCreditAmounts(basket.assets, draw.maxReleasedBackingUsed ?? []);
    if (borrowQuote.releasedBackingUsed.length !== caps.length ||
        borrowQuote.releasedBackingUsed.some((amount, index) => amount > caps[index])) {
      throw new Error("released backing use exceeds the authorized maximum");
    }
    return { operation, draw, borrowQuote, walletBalance, borrower: payer, amounts: borrowQuote.net };
  }
  const { loanId } = options;
  const loan = await readWalletLoan(client, diamond, loanId, blockNumber);
  if (same(loan.borrower, zeroAddress) || loan.loanId !== loanId) throw new Error("loan not found");
  if (loan.basketId !== basketId) throw new Error("loan does not match the conversion market basket");
  requireConstituentOrder(loan.assets, basket.assets);
  if (operation === "repay") {
    const amounts = orderBasketCreditAmounts(basket.assets, options.amounts);
    if (amounts.every(amount => amount === 0n)) throw new Error("credit repayment must include a positive amount");
    if (loan.principals.length !== amounts.length || amounts.some((amount, index) => amount > loan.principals[index])) {
      throw new Error("credit repayment exceeds healthy principal");
    }
    return { operation, loanId, loan, borrower: loan.borrower, amounts };
  }

  if (!same(payer, loan.borrower)) throw new Error("only the borrower can extend the loan");
  const maturity = BigInt(loan.maturity);
  if (timestamp > maturity) throw new Error("loan expired");
  const nextMaturity = maturity + BigInt(basket.loanDuration);
  if (nextMaturity > maximumMaturity) throw new Error("loan maturity overflow");
  const [assets, amounts] = await quoteExtension(client, diamond, loanId, blockNumber);
  requireConstituentOrder(assets, basket.assets);
  return { operation, loanId, loan, maturity, nextMaturity, borrower: loan.borrower, amounts };
}

async function readCreditRoutes(
  client: PublicClient, options: BasketCreditConversionQuoteOptions,
  context: Awaited<ReturnType<typeof loadConversionMarket>>, impaired: readonly boolean[], selected: readonly boolean[],
  callerRoutes: readonly BasketConversionRoute[] | undefined,
) {
  const { blockNumber, basket, configuration, market } = context;
  const { diamond, poolId, operation } = options;
  const buying = operation !== "borrow";
  const routes = callerRoutes ?? copyRoutes(await client.readContract({ address: configuration.hook,
    abi: staticsBasketConversionHookAbi, functionName: "preset", args: [poolId, buying], blockNumber }));
  if (!callerRoutes && routes.length === 0) throw new Error("missing credit conversion preset routes");
  validateConstituentRoutes(routes, basket.assets, market.quote, configuration.hook, impaired, selected);
  const expectedPresetHash = callerRoutes ? zeroHash : hashBasketConversionRoutes(routes);
  if (options.expectedPresetHash !== undefined && expectedPresetHash !== options.expectedPresetHash.toLowerCase()) {
    throw new Error("credit conversion preset changed");
  }
  await requireSupportedRouteCurrencies(client, diamond, routes.filter((_, index) => selected[index]), blockNumber);
  const activeRoutes = routes.map((route, index) => selected[index] ? route : { currencies: [], pools: [], hookData: [] });
  return { routes: activeRoutes, expectedPresetHash };
}

/** Estimate the USDG receipt or cost at one block. Simulate the exact prepared call before submission. */
export async function quoteBasketCreditConversion(client: PublicClient, input: BasketCreditConversionQuoteOptions) {
  const options = { ...input };
  if (options.operation === "borrow") {
    options.draw = {
      ...options.draw,
      gross: options.draw.gross.map(entry => ({ ...entry })),
      maxReleasedBackingUsed: options.draw.maxReleasedBackingUsed?.map(entry => ({ ...entry })),
    };
  } else if (options.operation === "repay") {
    options.amounts = options.amounts.map(entry => ({ ...entry }));
  }
  const { chainId, diamond, quoter, payer, poolId, basketId, operation, slippageBps } = options;
  validateQuoteOptions(options);
  const callerRoutes = options.routes === undefined ? undefined : copyRoutes(options.routes);
  const context = await loadConversionMarket(client, diamond, options, operation === "repay");
  const { blockNumber, timestamp, market, configuration, basket } = context;
  const { quote: quoteToken, basketToken } = market;
  const { zap } = configuration;
  if (same(zap, zeroAddress) || same(configuration.hook, zeroAddress)) throw new Error("credit conversion unavailable");
  const [credit, impaired] = await Promise.all([
    loadCreditTerms(client, options, context),
    Promise.all(basket.assets.map(asset => client.readContract({ address: diamond, abi: creditStateAbi,
      functionName: "isBasketAssetImpaired", args: [basketId, asset], blockNumber }))),
  ]);
  const buying = operation !== "borrow";
  if (operation !== "repay" && impaired.some(Boolean)) throw new Error("credit conversion requires a healthy basket");
  const { amounts: creditAmounts, ...terms } = credit;
  if (creditAmounts.length !== basket.assets.length) throw new Error("incomplete credit constituent amounts");
  if (creditAmounts.some((amount, index) => amount !== 0n && impaired[index])) {
    throw new Error("credit conversion selects an impaired asset");
  }
  const amounts = creditAmounts;
  const selected = amounts.map(amount => amount !== 0n);
  const { routes, expectedPresetHash } = await readCreditRoutes(client, options, context, impaired, selected, callerRoutes);
  const mode = buying ? "buy" : "sell";
  const legs = await quoteConversionLegs(client, quoter, mode, routes, amounts, blockNumber);
  const { total, request, quoteLimits } = buildQuotedRequest(
    routes, legs, mode, slippageBps, timestamp, expectedPresetHash, operation === "extend",
  );
  const maturity = credit.operation === "extend" ? credit.maturity
    : credit.operation === "borrow" && credit.draw.increase ? BigInt(credit.borrowQuote.maturity) - 1n : undefined;
  const boundedRequest = maturity !== undefined && maturity < request.deadline ? { ...request, deadline: maturity } : request;
  const data = options.operation === "borrow"
    ? buildBorrowToQuoteCall(poolId, basket.assets, options.draw, boundedRequest)
    : options.operation === "repay"
      ? buildRepayWithQuoteCall(poolId, options.loanId, basket.assets, options.amounts, boundedRequest)
      : buildExtendWithQuoteCall(poolId, options.loanId, boundedRequest);
  const approval = buying && boundedRequest.limit !== 0n
    ? await readCreditApproval(client, payer, quoteToken, zap, boundedRequest.limit, blockNumber) : undefined;

  return {
    ...terms,
    chainId, blockNumber, timestamp, poolId, basketId, basketToken, quoteToken, payer, zap,
    quoteAmount: total,
    request: boundedRequest,
    transaction: { to: diamond, data },
    approval,
    constituents: basket.assets.map((asset, index) => ({
      asset, amount: amounts[index], impaired: impaired[index], quoteAmount: legs[index], quoteLimit: quoteLimits[index],
      route: routes[index],
    })),
    tradingCosts: { feeAmount: null, priceImpactBps: null },
  };
}

async function readCreditApproval(
  client: PublicClient, payer: Address, token: Address, spender: Address, requiredAllowance: bigint, blockNumber: bigint,
) {
  const allowance = await client.readContract({ address: token, abi: erc20Abi, functionName: "allowance",
    args: [payer, spender], blockNumber });
  return { token, spender, allowance, requiredAllowance, transaction: allowance < requiredAllowance
    ? { to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [spender, requiredAllowance] }) }
    : undefined };
}

export type BasketCreditConversionQuote = Awaited<ReturnType<typeof quoteBasketCreditConversion>>;

function validateQuoteSettlement(quote: BasketCreditConversionQuote, quoteAmount: bigint): void {
  if (quote.operation === "borrow" ? quoteAmount < quote.request.limit : quoteAmount > quote.request.limit) {
    throw new Error("credit settlement exceeds the prepared quote bounds");
  }
}

/** Simulate the full prepared Diamond call from the payer after any approval and before submission. */
export async function simulateBasketCreditConversionQuote(client: PublicClient, quote: BasketCreditConversionQuote) {
  if (await client.getChainId() !== quote.chainId) throw new Error("wrong conversion chain");
  const { data } = await client.call({ account: quote.payer, ...quote.transaction });
  return decodeBasketCreditConversionSimulationResult(data, quote);
}

/** Decode the exact prepared call's result when the caller runs its own transaction simulation. */
export function decodeBasketCreditConversionSimulationResult(data: Hex | undefined, quote: BasketCreditConversionQuote) {
  if (!data) throw new Error("credit conversion returned no result");
  const result = decodeFunctionResult({ abi: staticsBasketCreditConversionAbi,
    functionName: creditFunction[quote.operation], data });
  const [loanId, quoteAmount] = typeof result === "bigint" ? [undefined, result] : result;
  validateQuoteSettlement(quote, quoteAmount);
  if (quote.operation === "borrow" && quote.draw.increase && loanId !== quote.draw.loanId) {
    throw new Error("credit increase returned an unexpected loan ID");
  }
  return { loanId: loanId ?? (quote.operation === "borrow" ? undefined : quote.loanId), quoteAmount };
}

const settlementEvent = { borrow: "LoanBorrowedToQuote", repay: "LoanRepaidWithQuote", extend: "LoanExtendedWithQuote" } as const;

/** Verify a mined receipt against the prepared credit operation and return actual USDG settlement. */
export function validateBasketCreditConversionReceipt(
  receipt: Pick<TransactionReceipt, "status" | "logs">,
  quote: BasketCreditConversionQuote,
): { loanId: bigint; quoteAmount: bigint; maturity?: bigint } {
  if (receipt.status !== "success") throw new Error("credit conversion transaction reverted");
  const logs = receipt.logs.filter(log => same(log.address, quote.transaction.to));
  const settlements = parseEventLogs({ abi: creditEvents, logs }).filter(({ eventName, args }) =>
    eventName === settlementEvent[quote.operation] && args.poolId.toLowerCase() === quote.poolId.toLowerCase() &&
    same(args.quote, quote.quoteToken) && same("borrower" in args ? args.borrower : args.payer, quote.payer) &&
    (quote.operation === "borrow" ? !quote.draw.increase || args.loanId === quote.draw.loanId : args.loanId === quote.loanId));
  if (settlements.length !== 1) throw new Error("missing or ambiguous credit conversion settlement event");
  const { loanId, quoteAmount } = settlements[0].args;
  validateQuoteSettlement(quote, quoteAmount);

  if (quote.operation !== "extend") {
    const changes = parseEventLogs({ abi: staticsWalletCreditAbi, logs, eventName: "LoanPrincipalChanged" })
      .filter(({ args }) => args.loanId === loanId && args.basketId === quote.basketId && same(args.borrower, quote.borrower));
    const expectedChanges = new Map<string, bigint>();
    for (const [index, { asset, amount }] of quote.constituents.entries()) {
      const expected = quote.operation === "borrow" ? quote.borrowQuote.gross[index] : -amount;
      if (expected !== 0n) expectedChanges.set(asset.toLowerCase(), expected);
    }
    for (const { args } of changes) {
      const asset = args.asset.toLowerCase();
      if (expectedChanges.get(asset) !== args.principal - args.previousPrincipal) {
        throw new Error("credit receipt has an unexpected constituent principal change");
      }
      expectedChanges.delete(asset);
    }
    if (expectedChanges.size !== 0) throw new Error("credit receipt is missing a constituent principal change");
  }
  if (quote.operation === "borrow") {
    const events = parseEventLogs({ abi: staticsWalletCreditAbi, logs, eventName: "LoanDrawn" })
      .filter(({ args }) => args.loanId === loanId && args.basketId === quote.basketId &&
        same(args.borrower, quote.borrower) && same(args.receiver, quote.payer) && args.increase === quote.draw.increase);
    if (events.length !== 1) throw new Error("missing or ambiguous loan draw event");
    return { loanId, quoteAmount, maturity: BigInt(events[0].args.maturity) };
  }
  if (quote.operation === "extend") {
    const events = parseEventLogs({ abi: staticsWalletCreditAbi, logs, eventName: "LoanExtended" })
      .filter(({ args }) => args.loanId === loanId && args.basketId === quote.basketId &&
        same(args.borrower, quote.borrower) && BigInt(args.maturity) === quote.nextMaturity);
    if (events.length !== 1) throw new Error("missing or ambiguous loan extension event");
    return { loanId, quoteAmount, maturity: BigInt(events[0].args.maturity) };
  }
  const events = parseEventLogs({ abi: staticsWalletCreditAbi, logs, eventName: "LoanRepaid" })
    .filter(({ args }) => args.loanId === loanId && args.basketId === quote.basketId &&
      same(args.borrower, quote.borrower) && same(args.payer, quote.payer));
  if (events.length !== 1) throw new Error("missing or ambiguous loan repayment event");
  return { loanId, quoteAmount };
}
