import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { parseAbi, type Abi } from "viem";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadFoundryAbis } from "../scripts/foundry-abis.mjs";

const callbackSource = "src/interfaces/IStaticsSwapCallback.sol";
const callback = parseAbi(["function afterStaticsPoolSwap(bytes32,int256,uint256,uint256,uint8)"]);
const legacyCallback = parseAbi(["function afterStaticsPoolSwap(bytes32,int256,uint256,uint8)"]);
const facetSource = "src/facets/RangeGaugeCallbackFacet.sol";
const nestedCallbackArtifact = "interfaces/IStaticsSwapCallback.sol/IStaticsSwapCallback.json";
const flatCallbackArtifact = "IStaticsSwapCallback.sol/IStaticsSwapCallback.json";

describe("Foundry ABI discovery", () => {
  let outDir: string;

  beforeEach(() => {
    outDir = mkdtempSync(join(tmpdir(), "statics-sdk-abi-"));
  });

  afterEach(() => {
    rmSync(outDir, { recursive: true });
  });

  function writeArtifact(path: string, source: string, abi: Abi) {
    const artifactPath = join(outDir, path);
    mkdirSync(dirname(artifactPath), { recursive: true });
    writeFileSync(artifactPath, JSON.stringify({
      abi,
      metadata: { settings: { compilationTarget: { [source]: basename(source, ".sol") } } },
    }));
  }

  it("loads nested canonical artifacts and discovers nested Diamond facets", () => {
    writeArtifact(nestedCallbackArtifact, callbackSource, callback);
    writeArtifact("facets/RangeGaugeCallbackFacet.sol/RangeGaugeCallbackFacet.default.json", facetSource, callback);
    const artifacts = loadFoundryAbis(outDir, [callbackSource]);
    expect(artifacts.abiFor(callbackSource)).toEqual(callback);
    expect(artifacts.diamondAbi).toEqual(callback);
  });

  it("ignores same-name artifacts from other Solidity sources", () => {
    writeArtifact(flatCallbackArtifact, "src/legacy/IStaticsSwapCallback.sol", legacyCallback);
    writeArtifact(nestedCallbackArtifact, callbackSource, callback);
    writeArtifact("RangeGaugeCallbackFacet.sol/RangeGaugeCallbackFacet.json", "src/facets/v1/RangeGaugeCallbackFacet.sol", legacyCallback);
    writeArtifact("facets/RangeGaugeCallbackFacet.sol/RangeGaugeCallbackFacet.json", facetSource, callback);
    const artifacts = loadFoundryAbis(outDir, [callbackSource]);
    expect(artifacts.abiFor(callbackSource)).toEqual(callback);
    expect(artifacts.diamondAbi).toEqual(callback);
  });

  it("reports a missing canonical artifact even when a same-name artifact exists", () => {
    writeArtifact(flatCallbackArtifact, "v1/src/interfaces/IStaticsSwapCallback.sol", legacyCallback);
    expect(() => loadFoundryAbis(outDir, [callbackSource]))
      .toThrow(`Missing Foundry ABI for ${callbackSource}`);
  });

  it("allows duplicate artifacts with identical ABIs for one Solidity source", () => {
    writeArtifact(flatCallbackArtifact, callbackSource, callback);
    writeArtifact(nestedCallbackArtifact, callbackSource, callback);
    expect(loadFoundryAbis(outDir, [callbackSource]).abiFor(callbackSource)).toEqual(callback);
  });

  it("rejects duplicate artifacts with conflicting ABIs for one Solidity source", () => {
    writeArtifact(flatCallbackArtifact, callbackSource, legacyCallback);
    writeArtifact(nestedCallbackArtifact, callbackSource, callback);
    expect(() => loadFoundryAbis(outDir, [callbackSource]))
      .toThrow(`Conflicting Foundry ABIs for ${callbackSource}`);
  });
});
