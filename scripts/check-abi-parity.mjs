import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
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

const [outDir] = process.argv.slice(2);
if (!outDir || process.argv.length !== 3) {
  throw new Error("Usage: npm run test:abi-parity -- <protocol Foundry output directory>");
}

const artifactPath = (name) => join(outDir, `${name}.sol`, `${name}.json`);

function readArtifact(name) {
  const path = artifactPath(name);
  const artifact = JSON.parse(readFileSync(path, "utf8"));
  const compilationTarget = artifact.metadata?.settings?.compilationTarget ?? {};
  const source = Object.keys(compilationTarget).find((file) => compilationTarget[file] === name);
  if (!Array.isArray(artifact.abi) || !source) {
    throw new Error(`Invalid Foundry artifact for ${name} at ${path}`);
  }
  return { abi: artifact.abi, source };
}

function contractAbi(name) {
  const { abi, source } = readArtifact(name);
  if (!source.startsWith("src/") || !source.endsWith(`/${name}.sol`)) {
    throw new Error(`Unexpected protocol source for ${name}: ${source}`);
  }
  return abi;
}

const diamondAbi = [];
for (const directory of readdirSync(outDir, { withFileTypes: true })) {
  if (!directory.isDirectory() || !/(?:Facet|Diamond)\.sol$/.test(directory.name)) continue;
  const name = directory.name.slice(0, -4);
  if (!existsSync(artifactPath(name))) continue;
  const { abi, source } = readArtifact(name);
  if (/^src\/(?:diamond|facets|dollar|position)\//.test(source)) {
    diamondAbi.push(...abi);
  }
}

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
