import {
  staticsAbi,
  staticsBasketConversionAbi,
  staticsBasketConversionErrorAbi,
  staticsBasketConversionHookAbi,
  staticsBasketConversionRouterAbi,
  staticsBasketConversionZapAbi,
  staticsBasketCreditConversionAbi,
  staticsBasketCreditConversionErrorAbi,
  staticsBasketErrorAbi,
  staticsGenesisAbi,
  staticsLendingErrorAbi,
  staticsLiquidityManagerAbi,
  staticsMarketTapeAbi,
  staticsProtocolPoolErrorAbi,
  staticsProtocolRevenueErrorAbi,
  staticsRangeGaugeAbi,
  staticsRewardsErrorAbi,
  staticsSwapCallbackAbi,
  staticsWalletCreditAbi,
} from "../dist/index.js";
import { assertAbiSubset } from "./abi-shape.mjs";
import { loadFoundryAbis } from "./foundry-abis.mjs";

const [outDir] = process.argv.slice(2);
if (!outDir || process.argv.length !== 3) {
  throw new Error("Usage: npm run test:abi-parity -- <protocol Foundry output directory>");
}

const sources = {
  BasketConversionFacet: "src/facets/BasketConversionFacet.sol",
  BasketCreditConversionFacet: "src/facets/BasketCreditConversionFacet.sol",
  BasketCreditPaymentFacet: "src/facets/BasketCreditPaymentFacet.sol",
  BorrowLiquidityFacet: "src/facets/BorrowLiquidityFacet.sol",
  IStaticsGaugeIncentives: "src/interfaces/IStaticsGaugeIncentives.sol",
  IStaticsRangeGauge: "src/interfaces/IStaticsRangeGauge.sol",
  IStaticsSwapCallback: "src/interfaces/IStaticsSwapCallback.sol",
  LendingFacet: "src/facets/LendingFacet.sol",
  LendingRecoveryFacet: "src/facets/LendingRecoveryFacet.sol",
  ProtocolRevenueFacet: "src/facets/ProtocolRevenueFacet.sol",
  RangeGaugeCallbackFacet: "src/facets/RangeGaugeCallbackFacet.sol",
  RangeGaugeFacet: "src/facets/RangeGaugeFacet.sol",
  RangeGaugeLivenessFacet: "src/facets/RangeGaugeLivenessFacet.sol",
  RangeGaugePositionFacet: "src/facets/RangeGaugePositionFacet.sol",
  RangeGaugePositionManagementFacet: "src/facets/RangeGaugePositionManagementFacet.sol",
  RangeGaugeViewFacet: "src/facets/RangeGaugeViewFacet.sol",
  StaticsBasketConversionHook: "src/liquidity/StaticsBasketConversionHook.sol",
  StaticsBasketConversionRouter: "src/liquidity/StaticsBasketConversionRouter.sol",
  StaticsBasketConversionZap: "src/liquidity/StaticsBasketConversionZap.sol",
  StaticsGenesis: "src/tokens/StaticsGenesis.sol",
  StaticsLiquidityManager: "src/liquidity/StaticsLiquidityManager.sol",
  StaticsProtocolInit: "src/diamond/StaticsProtocolInit.sol",
};
const { abiFor, diamondAbi } = loadFoundryAbis(outDir, Object.values(sources));
const contractAbi = (name) => abiFor(sources[name]);

// The gauge incentive facet emits this event with log3, so Solidity exposes
// its declaration in the interface artifact only.
const gaugeAllocationEvent = contractAbi("IStaticsGaugeIncentives")
  .filter((item) => item.type === "event" && item.name === "PositionGaugeAllocationsSet");
diamondAbi.push(...gaugeAllocationEvent);
const initializationErrors = contractAbi("StaticsProtocolInit").filter((item) => item.type === "error");

const contractSwapCallbackAbi = contractAbi("IStaticsSwapCallback");
assertAbiSubset("staticsSwapCallbackAbi", staticsSwapCallbackAbi, contractSwapCallbackAbi);
assertAbiSubset("IStaticsSwapCallback", contractSwapCallbackAbi, staticsSwapCallbackAbi);
assertAbiSubset("Protocol swap callback implementation", contractSwapCallbackAbi, contractAbi("RangeGaugeCallbackFacet"));

// Interface ABIs include custom errors that no implementation raises.
const rangeGaugeFunctionsAndEvents = contractAbi("IStaticsRangeGauge").filter((item) => item.type !== "error");
const rangeGaugeErrors = [
  "RangeGaugeCallbackFacet",
  "RangeGaugeFacet",
  "RangeGaugeLivenessFacet",
  "RangeGaugePositionFacet",
  "RangeGaugePositionManagementFacet",
  "RangeGaugeViewFacet",
].flatMap(contractAbi).filter((item) => item.type === "error");
assertAbiSubset("IStaticsRangeGauge functions and events", rangeGaugeFunctionsAndEvents, staticsRangeGaugeAbi);

const walletCreditAbi = ["LendingFacet", "LendingRecoveryFacet", "BorrowLiquidityFacet"].flatMap(contractAbi);
const creditConversionAbi = ["BasketCreditConversionFacet", "BasketCreditPaymentFacet"].flatMap(contractAbi);
const conversionFacetAbi = contractAbi("BasketConversionFacet");
const conversionHookAbi = contractAbi("StaticsBasketConversionHook");
const conversionRouterAbi = contractAbi("StaticsBasketConversionRouter");
const conversionZapAbi = contractAbi("StaticsBasketConversionZap");
const conversionAbi = [...conversionFacetAbi, ...conversionHookAbi, ...conversionRouterAbi, ...conversionZapAbi];

const checks = [
  ["staticsAbi", staticsAbi, [...diamondAbi, ...initializationErrors]],
  ["staticsBasketConversionAbi", staticsBasketConversionAbi, conversionFacetAbi],
  ["staticsBasketConversionErrorAbi", staticsBasketConversionErrorAbi, conversionAbi],
  ["staticsBasketConversionHookAbi", staticsBasketConversionHookAbi, conversionHookAbi],
  ["staticsBasketConversionRouterAbi", staticsBasketConversionRouterAbi, conversionRouterAbi],
  ["staticsBasketConversionZapAbi", staticsBasketConversionZapAbi, conversionZapAbi],
  ["staticsBasketCreditConversionAbi", staticsBasketCreditConversionAbi, creditConversionAbi],
  ["staticsBasketCreditConversionErrorAbi", staticsBasketCreditConversionErrorAbi, [
    ...creditConversionAbi, ...walletCreditAbi, ...conversionAbi,
  ]],
  ["staticsBasketErrorAbi", staticsBasketErrorAbi, diamondAbi],
  ["staticsGenesisAbi", staticsGenesisAbi, contractAbi("StaticsGenesis")],
  ["staticsLendingErrorAbi", staticsLendingErrorAbi, walletCreditAbi],
  ["staticsLiquidityManagerAbi", staticsLiquidityManagerAbi, contractAbi("StaticsLiquidityManager")],
  ["staticsMarketTapeAbi", staticsMarketTapeAbi, diamondAbi],
  ["staticsProtocolPoolErrorAbi", staticsProtocolPoolErrorAbi, diamondAbi],
  ["staticsProtocolRevenueErrorAbi", staticsProtocolRevenueErrorAbi, contractAbi("ProtocolRevenueFacet")],
  ["staticsRangeGaugeAbi", staticsRangeGaugeAbi, [...rangeGaugeFunctionsAndEvents, ...rangeGaugeErrors]],
  ["staticsRewardsErrorAbi", staticsRewardsErrorAbi, [...diamondAbi, ...initializationErrors]],
  ["staticsWalletCreditAbi", staticsWalletCreditAbi, walletCreditAbi],
];

for (const [label, entries, canonicalAbi] of checks) {
  assertAbiSubset(label, entries, canonicalAbi);
}

console.log(`Protocol ABI parity passed for ${checks.length + 1} SDK ABI exports.`);
