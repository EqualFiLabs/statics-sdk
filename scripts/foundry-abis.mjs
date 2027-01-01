import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";

function isDiamondSource(source) {
  return /^src\/(?:diamond|facets|position|dollar\/core(?:\/facets)?|dollar\/periphery\/facets)\/[^/]*(?:Facet|Diamond)\.sol$/.test(source);
}

export function loadFoundryAbis(outDir, requiredSources) {
  const required = new Set(requiredSources);
  const requiredNames = new Set(requiredSources.map((source) => basename(source, ".sol")));
  const bySource = new Map();

  for (const entry of readdirSync(outDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const sourceFile = basename(entry.parentPath);
    if (!sourceFile.endsWith(".sol")) continue;
    const name = basename(sourceFile, ".sol");
    if (!requiredNames.has(name) && !/(?:Facet|Diamond)$/.test(name)) continue;
    if (!entry.name.startsWith(`${name}.`)) continue;

    const path = join(entry.parentPath, entry.name);
    const artifact = JSON.parse(readFileSync(path, "utf8"));
    const targets = Object.entries(artifact.metadata?.settings?.compilationTarget ?? {});
    if (targets.length !== 1) {
      throw new Error(`Expected one Solidity compilation target in Foundry artifact ${path}`);
    }
    const [[source, contract]] = targets;
    if (contract !== name || basename(source) !== sourceFile) continue;
    if (!required.has(source) && !isDiamondSource(source)) continue;
    if (!Array.isArray(artifact.abi)) {
      throw new Error(`Missing ABI in Foundry artifact ${path}`);
    }

    const existing = bySource.get(source);
    if (existing) {
      if (!isDeepStrictEqual(existing.abi, artifact.abi)) {
        throw new Error(`Conflicting Foundry ABIs for ${source}: ${existing.path} and ${path}. Use a fresh build output directory.`);
      }
      continue;
    }
    bySource.set(source, { path, abi: artifact.abi });
  }

  for (const source of required) {
    if (!bySource.has(source)) {
      throw new Error(`Missing Foundry ABI for ${source} in ${outDir}. Build Statics and pass its Foundry output directory.`);
    }
  }

  const diamondAbi = [];
  for (const [source, artifact] of bySource) {
    if (isDiamondSource(source)) diamondAbi.push(...artifact.abi);
  }
  return {
    diamondAbi,
    abiFor: (source) => bySource.get(source).abi,
  };
}
