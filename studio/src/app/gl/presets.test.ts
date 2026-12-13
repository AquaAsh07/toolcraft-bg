import { describe, expect, it } from "vitest";

import { readHue, readColorRgb } from "./color";
import {
  GL_PRESET_PICKER_ITEMS,
  GL_PRESETS,
  applyPalette,
  clamp,
  readGlSceneParams,
  readNumber,
  readPreset,
} from "./presets";

const frame = { height: 1350, width: 2400, x: 0, y: 0 };
const surface = { height: 1080, width: 1920 };
const HEX = /^#[0-9A-F]{6}$/u;

describe("gl presets", () => {
  it("ships six distinct, fully specified presets", () => {
    expect(GL_PRESETS).toHaveLength(6);
    expect(new Set(GL_PRESETS.map((entry) => entry.id)).size).toBe(6);
    expect(new Set(GL_PRESETS.map((entry) => entry.name)).size).toBe(6);
    for (const entry of GL_PRESETS) {
      expect(entry.base).toMatch(/^#[0-9A-F]{6}$/iu);
      expect(entry.accents.length).toBeGreaterThanOrEqual(3);
      for (const value of Object.values(entry.values)) {
        expect(Number.isFinite(value)).toBe(true);
      }
      expect(entry.values.speed).toBeGreaterThan(0);
    }
  });

  it("builds one picker item per preset with an inline thumbnail", () => {
    expect(GL_PRESET_PICKER_ITEMS).toHaveLength(GL_PRESETS.length);
    for (const [index, item] of GL_PRESET_PICKER_ITEMS.entries()) {
      expect(item.value).toBe(GL_PRESETS[index]!.id);
      expect(item.alt).toContain(GL_PRESETS[index]!.name);
      expect(item.src.startsWith("data:image/svg+xml,")).toBe(true);
      expect(decodeURIComponent(item.src)).toContain("<svg");
    }
  });

  it("reads presets by id and ignores unknown ids", () => {
    expect(readPreset("aurora-veil")?.name).toBe("Aurora Veil");
    expect(readPreset("missing-preset")).toBeNull();
    expect(readPreset(undefined)).toBeNull();
  });

  it("falls back for non-numeric values and clamps to ranges", () => {
    expect(readNumber("42", 0)).toBe(42);
    expect(readNumber("abc", 7)).toBe(7);
    expect(readNumber(undefined, 3)).toBe(3);
    expect([clamp(5, 0, 10), clamp(-5, 0, 10), clamp(50, 0, 10)]).toEqual([5, 0, 10]);
  });

  it("keeps palette identity while shifting hue, chroma and lightness", () => {
    const base = applyPalette({
      accents: ["#7C3AED"],
      base: "#120A2E",
      hue: 0,
      lightness: 0,
      saturation: 100,
    });
    expect(base.accents[0]).toMatch(HEX);
    expect(base.base).toMatch(HEX);
    expect(base.accents[0]).toBe("#7C3AED");

    const shifted = applyPalette({ ...base, accents: ["#7C3AED"], base: "#120A2E", hue: 120 });
    expect(shifted.accents[0]).not.toBe("#7C3AED");
    expect(readHue(readColorRgb(shifted.accents[0]))).toBeCloseTo(
      (readHue(readColorRgb("#7C3AED")) + 1 / 3) % 1,
      1,
    );

    const gray = applyPalette({
      accents: ["#7C3AED"],
      base: "#120A2E",
      hue: 0,
      lightness: 0,
      saturation: 0,
    });
    const grayRgb = readColorRgb(gray.accents[0]);
    expect(Math.max(grayRgb.r, grayRgb.g, grayRgb.b) - Math.min(grayRgb.r, grayRgb.g, grayRgb.b)).toBeLessThan(
      0.02,
    );

    const lighter = applyPalette({
      accents: ["#7C3AED"],
      base: "#120A2E",
      hue: 0,
      lightness: 40,
      saturation: 100,
    });
    const lighterRgb = readColorRgb(lighter.accents[0]);
    const baseRgb = readColorRgb(base.accents[0]);
    expect(lighterRgb.r + lighterRgb.g + lighterRgb.b).toBeGreaterThan(
      baseRgb.r + baseRgb.g + baseRgb.b,
    );
  });

  it("derives scene params from schema values with preset fallbacks", () => {
    const preset = GL_PRESETS[0]!;
    const params = readGlSceneParams({ "gl.preset": preset.id }, frame, surface, 0.25);

    expect(params.preset).toBe(preset.id);
    expect(params.phase).toBe(0.25);
    expect(params.surface).toEqual(surface);
    expect(params.world).toEqual(frame);
    expect(params.values.scale).toBeCloseTo(preset.values.scale / 100, 5);
    expect(params.values.bloom).toBeCloseTo(preset.values.bloom / 100, 5);
    expect(params.toggles).toEqual({ bloom: true, grain: true, rings: true, vignette: true });
    expect(params.cycleSeconds).toBe(8);
  });

  it("applies palette controls, toggles and clamps overrides", () => {
    const params = readGlSceneParams(
      {
        "gl.base": "#1A1038",
        "gl.bloom": 12,
        "gl.bloomEnabled": false,
        "gl.colors": "#22D3EE",
        "gl.cycleSeconds": 400,
        "gl.grainEnabled": false,
        "gl.hue": 30,
        "gl.lightness": 10,
        "gl.preset": "nebula-drift",
        "gl.ringsEnabled": false,
        "gl.saturation": 120,
        "gl.scale": 5,
      },
      frame,
      surface,
      0,
    );

    expect(params.palette.base).toMatch(HEX);
    expect(params.palette.accents[0]).toMatch(HEX);
    expect(params.cycleSeconds).toBe(20);
    expect(params.values.bloom).toBeCloseTo(0.12, 5);
    expect(params.values.scale).toBeCloseTo(0.05, 5);
    expect(params.toggles).toEqual({ bloom: false, grain: false, rings: false, vignette: true });
  });

  it("ignores invalid color strings and keeps the preset palette", () => {
    const preset = readPreset("glass-ripple")!;
    const params = readGlSceneParams(
      { "gl.base": "nope", "gl.colors": "#GG", "gl.preset": preset.id },
      frame,
      surface,
      0,
    );
    expect(params.palette.base).toMatch(HEX);
    expect(params.palette.accents[0]).toMatch(HEX);
    expect(params.preset).toBe(preset.id);
  });
});
