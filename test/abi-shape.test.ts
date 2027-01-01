import { parseAbi } from "viem";
import { describe, expect, it } from "vitest";
import { assertAbiSubset } from "../scripts/abi-shape.mjs";

describe("compiled ABI comparison", () => {
  it("rejects a callback with a missing argument", () => {
    const canonical = parseAbi(["function onSwap(bytes32 poolId,uint256 fee,uint256 stakerFee,uint8 flags)"]);
    const mutation = parseAbi(["function onSwap(bytes32 poolId,uint256 fee,uint8 flags)"]);
    expect(() => assertAbiSubset("swap callback", mutation, canonical)).toThrow(/swap callback.*compiled ABI/);
  });

  it("rejects changed mutability and event indexing", () => {
    const canonical = parseAbi([
      "function addLiquidity(uint128 liquidity) payable",
      "event LiquidityAdded(address indexed owner,uint128 liquidity)",
    ]);
    const mutation = parseAbi([
      "function addLiquidity(uint128 liquidity)",
      "event LiquidityAdded(address owner,uint128 liquidity)",
    ]);
    expect(() => assertAbiSubset("liquidity", mutation, canonical)).toThrow(/addLiquidity[\s\S]*LiquidityAdded/);
  });

  it("rejects changed nested tuple fields", () => {
    const canonical = parseAbi(["function borrow((uint256 basketId,(uint256 amount,address asset)[] assets) draw)"]);
    const mutation = parseAbi(["function borrow((uint256 basketId,(address asset,uint256 amount)[] assets) draw)"]);
    expect(() => assertAbiSubset("credit", mutation, canonical)).toThrow(/credit.*compiled ABI/);
  });

  it("allows a curated subset and normalizes standalone parameter labels", () => {
    const canonical = parseAbi(["function activePool(bytes32 id) view returns (bool)", "error UnknownPool()"]);
    const subset = parseAbi(["function activePool(bytes32 poolId) view returns (bool active)"]);
    expect(() => assertAbiSubset("pool", subset, canonical)).not.toThrow();
  });
});
