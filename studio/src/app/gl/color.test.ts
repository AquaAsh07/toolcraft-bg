import { describe, expect, it } from "vitest";

import {
  clamp01,
  hueToHex,
  hsvToRgb,
  readColorRgb,
  readColorRgba,
  readHue,
  rgbToHex,
  rgbToHsv,
  shiftHue,
} from "./color";

const HEX_PATTERN = /^#[0-9A-F]{6}$/u;

describe("gl color math", () => {
  it("parses hex colors into normalized channels with fallbacks", () => {
    expect(readColorRgb("#FF8000")).toEqual({
      b: 0,
      g: 128 / 255,
      r: 1,
    });
    expect(readColorRgb("#F80")).toEqual({
      b: 0,
      g: 136 / 255,
      r: 1,
    });
    expect(readColorRgb("not-a-color", "#0000FF")).toEqual({ b: 1, g: 0, r: 0 });
    expect(readColorRgb(42, "#102030")).toEqual({
      b: 48 / 255,
      g: 32 / 255,
      r: 16 / 255,
    });
  });

  it("reads alpha from four and eight digit hex colors", () => {
    expect(readColorRgba("#FFFFFF")).toMatchObject({ a: 1 });
    expect(readColorRgba("#00000080").a).toBeCloseTo(128 / 255, 4);
    expect(readColorRgba("#0008").a).toBeCloseTo(0x88 / 255, 4);
    expect(readColorRgba("", "#000000").a).toBe(1);
  });

  it("clamps normalized values", () => {
    expect([clamp01(-2), clamp01(0.4), clamp01(9)]).toEqual([0, 0.4, 1]);
  });

  it("round-trips rgb through hsv", () => {
    for (const hex of ["#7C3AED", "#22D3EE", "#F472B6", "#000000", "#FFFFFF", "#0A0B0C"]) {
      const rgb = readColorRgb(hex);
      expect(rgbToHex(hsvToRgb(rgbToHsv(rgb)))).toBe(hex.toUpperCase());
    }
  });

  it("reports hue as a normalized wheel position", () => {
    expect(readHue(readColorRgb("#FF0000"))).toBeCloseTo(0, 5);
    expect(readHue(readColorRgb("#00FF00"))).toBeCloseTo(1 / 3, 5);
    expect(readHue(readColorRgb("#0000FF"))).toBeCloseTo(2 / 3, 5);
    expect(readHue(readColorRgb("#808080"))).toBeCloseTo(0, 5);
  });

  it("shifts hue by degrees and wraps around the wheel", () => {
    const red = readColorRgb("#FF0000");
    expect(readHue(shiftHue(red, 120))).toBeCloseTo(1 / 3, 2);
    expect(readHue(shiftHue(red, -120))).toBeCloseTo(2 / 3, 2);
    expect(readHue(shiftHue(red, 360))).toBeCloseTo(0, 2);
    expect(rgbToHex(shiftHue(readColorRgb("#808080"), 90))).toBe("#808080");
  });

  it("produces uppercase hex strings for any hue", () => {
    for (const degrees of [0, 45, 120, 210, 300, -75, 540]) {
      expect(hueToHex(degrees / 360)).toMatch(HEX_PATTERN);
    }
    expect(hueToHex(0.5, 0, 1)).toBe("#FFFFFF");
  });
});
