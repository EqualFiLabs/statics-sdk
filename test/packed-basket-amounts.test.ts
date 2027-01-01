import { describe, expect, it } from "vitest";
import { decodeErrorResult } from "viem";
import {
  buildMintCall, buildRedeemCall, buildRedeemImpairedCall, buildExtendCall, staticsBasketErrorAbi, staticsLendingErrorAbi,
  packBasketAmounts, unpackBasketAmounts,
} from "../src/index.js";

const maxUint256 = (1n << 256n) - 1n;
const receiver = "0x0000000000000000000000000000000000000011";
const word = (value: bigint) => value.toString(16).padStart(64, "0");

describe("packed basket amount calldata", () => {
  it("encodes canonical raw big-endian amounts across all 32 widths", () => {
    const examples = [
      [[0n, 0n], "0x010000"],
      [[255n, 0n, 1n], "0x01ff0001"],
      [[255n, 0n, 256n], "0x0200ff00000100"],
      [Array<bigint>(16).fill(0n), `0x01${"00".repeat(16)}`],
      [[0n, maxUint256, 258n], `0x20${"00".repeat(32)}${"ff".repeat(32)}${"00".repeat(30)}0102`],
    ] as const;
    for (const [amounts, encoded] of examples) {
      expect(packBasketAmounts(amounts)).toBe(encoded);
      expect(unpackBasketAmounts(encoded, amounts.length)).toEqual(amounts);
    }
    for (let width = 1; width <= 32; width++) {
      const amounts = [0n, 255n, 1n << BigInt(8 * (width - 1))];
      const packed = packBasketAmounts(amounts);
      expect(packed.slice(2, 4)).toBe(width.toString(16).padStart(2, "0"));
      expect(unpackBasketAmounts(packed)).toEqual(amounts);
    }
  });

  it("rejects malformed, nonminimal, and out-of-range vectors", () => {
    for (const invalid of ["0x", "0x01", "0x010", "0x01xx", "0x000001", "0x2100", "0x0200010000", "0x02000101"] as const) {
      expect(() => unpackBasketAmounts(invalid)).toThrow();
    }
    expect(() => unpackBasketAmounts("0x0101", 2)).toThrow("count mismatch");
    for (const invalid of [[], Array<bigint>(17).fill(0n), [-1n], [maxUint256 + 1n]]) {
      expect(() => packBasketAmounts(invalid)).toThrow();
    }
  });

  it("matches independent calldata words and selectors for every compact input", () => {
    const tail = word(5n) + "0201000280".padEnd(64, "0");
    const head = word(7n) + word(128n) + receiver.slice(2).padStart(64, "0") + word(128n);
    const amounts = [256n, 640n];
    expect(buildMintCall(7n, 128n, receiver, amounts)).toBe("0x5ca5933a" + head + tail);
    expect(buildRedeemCall(7n, 128n, receiver, amounts)).toBe("0x32bc3464" + head + tail);
    expect(buildRedeemImpairedCall(7n, 128n, receiver, amounts)).toBe("0x73e11373" + head + tail);
    const creditAssets = amounts.map((_, index) => `0x${(index + 1).toString(16).padStart(40, "0")}` as const);
    expect(buildExtendCall(23n, creditAssets, amounts.map((amount, index) => ({ asset: creditAssets[index], amount })))).toBe("0x406c62bc" + word(23n) + word(64n) + tail);

    for (const abi of [staticsBasketErrorAbi, staticsLendingErrorAbi]) {
      expect(decodeErrorResult({ abi, data: "0x61fd54f7" }).errorName).toBe("InvalidPackedAmounts");
    }
    expect(staticsLendingErrorAbi.some(item => String(item.name) === "InvalidExtensionInputLength")).toBe(false);
  });
});
