import { readColorRgb, shiftHue } from "./color";
import type { GlSceneParams, GlScenePalette } from "./scene-types";

export const GL_PRESET_CUSTOM = "custom";

export type GlPreset = Readonly<{
  id: string;
  name: string;
  /** Preset-specific hue offset in degrees so each look has its own palette. */
  hue: number;
  /** Accent seeds. The renderer shifts them by the Palette control. */
  accents: readonly string[];
  base: string;
  values: Readonly<{
    bloom: number;
    distortion: number;
    flow: number;
    grain: number;
    rays: number;
    scale: number;
    softness: number;
    speed: number;
    vignette: number;
    warp: number;
  }>;
}>;

const preset = (
  id: string,
  name: string,
  base: string,
  hue: number,
  accents: readonly string[],
  values: GlPreset["values"],
): GlPreset => ({ accents, base, hue, id, name, values });

export const GL_PRESETS: readonly GlPreset[] = [
  preset("plasma-silk", "Plasma Silk", "#120A2E", 0, ["#7C3AED", "#22D3EE", "#F472B6"], {
    bloom: 64,
    distortion: 22,
    flow: 40,
    grain: 5,
    rays: 0,
    scale: 100,
    softness: 62,
    speed: 100,
    vignette: 34,
    warp: 44,
  }),
  preset("aurora-veil", "Aurora Veil", "#041019", 38, ["#34D399", "#22D3EE", "#A3E635"], {
    bloom: 72,
    distortion: 12,
    flow: 66,
    grain: 6,
    rays: 0,
    scale: 118,
    softness: 74,
    speed: 82,
    vignette: 46,
    warp: 26,
  }),
  preset("liquid-chrome", "Liquid Chrome", "#0B0B12", -24, ["#E5E7EB", "#94A3B8", "#38BDF8"], {
    bloom: 52,
    distortion: 46,
    flow: 30,
    grain: 8,
    rays: 0,
    scale: 86,
    softness: 48,
    speed: 120,
    vignette: 28,
    warp: 70,
  }),
  preset("nebula-drift", "Nebula Drift", "#08040F", 64, ["#8B5CF6", "#EC4899", "#3B82F6"], {
    bloom: 34,
    distortion: 34,
    flow: 54,
    grain: 9,
    rays: 0,
    scale: 148,
    softness: 84,
    speed: 74,
    vignette: 46,
    warp: 58,
  }),
  preset("glass-ripple", "Glass Ripple", "#050D1A", 12, ["#38BDF8", "#A78BFA", "#F472B6"], {
    bloom: 26,
    distortion: 58,
    flow: 24,
    grain: 4,
    rays: 0,
    scale: 76,
    softness: 54,
    speed: 96,
    vignette: 30,
    warp: 82,
  }),
  preset("hyperspace", "Hyperspace", "#03040A", -52, ["#F97316", "#FACC15", "#EF4444"], {
    bloom: 82,
    distortion: 28,
    flow: 88,
    grain: 7,
    rays: 82,
    scale: 108,
    softness: 40,
    speed: 140,
    vignette: 62,
    warp: 52,
  }),
];

export const GL_PRESET_PICKER_ITEMS = GL_PRESETS.map((entry) => ({
  alt: `${entry.name} WebGL background`,
  src: `data:image/svg+xml,${encodeURIComponent(renderPresetThumbnail(entry))}`,
  value: entry.id,
}));

function renderPresetThumbnail(entry: GlPreset): string {
  const [first, second, third] = entry.accents;
  const blob = (color: string, x: number, y: number, radius: number, opacity: number) =>
    `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" opacity="${opacity}"/>`;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">',
    `<defs><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter></defs>`,
    `<rect width="320" height="200" fill="${entry.base}"/>`,
    '<g filter="url(#s)">',
    blob(first ?? "#7C3AED", 92, 68, 74, 0.92),
    blob(second ?? "#22D3EE", 224, 118, 66, 0.86),
    blob(third ?? "#F472B6", 140, 168, 58, 0.7),
    "</g>",
    `<rect width="320" height="200" fill="url(#g)" opacity=".22"/>`,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs>`,
    "</svg>",
  ].join("");
}

export function readPreset(id: unknown): GlPreset | null {
  return GL_PRESETS.find((entry) => entry.id === id) ?? null;
}

export function readNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function applyPalette(palette: GlScenePalette): GlScenePalette {
  const lightness = clamp(palette.lightness, -50, 50) / 100;
  const saturation = clamp(palette.saturation, 0, 180) / 100;
  const toColor = (hex: string): string => {
    const rgb = readColorRgb(hex);
    const shifted = shiftHue(rgb, palette.hue);
    const gray = 0.2126 * shifted.r + 0.7152 * shifted.g + 0.0722 * shifted.b;
    const sat = (channel: number) => clamp(gray + (channel - gray) * saturation, 0, 1);
    const lifted = (channel: number) =>
      clamp(sat(channel) + lightness * (1 - Math.abs(2 * sat(channel) - 1)), 0, 1);
    return [shifted.r, shifted.g, shifted.b]
      .map((_, index) => {
        const channel = lifted(index === 0 ? shifted.r : index === 1 ? shifted.g : shifted.b);
        return Math.round(channel * 255)
          .toString(16)
          .padStart(2, "0");
      })
      .reduce((hexValue, part) => `${hexValue}${part}`, "#")
      .toUpperCase();
  };

  return {
    ...palette,
    accents: palette.accents.map(toColor),
    base: toColor(palette.base),
  };
}

export function readGlSceneParams(
  values: Readonly<Record<string, unknown>>,
  frame: Readonly<{ height: number; width: number; x: number; y: number }>,
  surface: Readonly<{ height: number; width: number }>,
  phase: number,
): GlSceneParams {
  const preset = readPreset(values["gl.preset"]) ?? GL_PRESETS[0]!;
  const accentHex =
    typeof values["gl.colors"] === "string" && /^#[0-9a-f]{3,8}$/i.test(values["gl.colors"])
      ? values["gl.colors"]
      : preset.accents[0]!;
  const backdropHex =
    typeof values["gl.base"] === "string" && /^#[0-9a-f]{3,8}$/i.test(values["gl.base"])
      ? values["gl.base"]
      : preset.base;
  // The Accent control owns the first swatch; the preset keeps its secondary
  // accents so each look keeps a real multi-colour palette.
  const accentSeeds = [accentHex, ...preset.accents.slice(1)];
  const palette = applyPalette({
    accents: accentSeeds,
    base: backdropHex,
    hue: readNumber(values["gl.hue"], 0) + preset.hue,
    lightness: readNumber(values["gl.lightness"], 0),
    saturation: readNumber(values["gl.saturation"], 100),
  });
  const read = (target: string, fallback: number) => readNumber(values[target], fallback);

  return {
    cycleSeconds: clamp(read("gl.cycleSeconds", 8), 2, 20),
    palette,
    phase,
    preset: preset.id,
    surface,
    toggles: {
      bloom: values["gl.bloomEnabled"] !== false,
      grain: values["gl.grainEnabled"] !== false,
      rings: values["gl.ringsEnabled"] !== false,
      vignette: values["gl.vignetteEnabled"] !== false,
    },
    values: {
      bloom: read("gl.bloom", preset.values.bloom) / 100,
      distortion: read("gl.distortion", preset.values.distortion) / 100,
      flow: read("gl.flow", preset.values.flow) / 100,
      grain: read("gl.grain", preset.values.grain) / 100,
      hueShift: 0,
      rays: read("gl.rays", preset.values.rays) / 100,
      scale: Math.max(2, read("gl.scale", preset.values.scale)) / 100,
      softness: read("gl.softness", preset.values.softness) / 100,
      speed: read("gl.speed", 100) / 100,
      vignette: read("gl.vignette", preset.values.vignette) / 100,
      warp: read("gl.warp", preset.values.warp) / 100,
    },
    world: frame,
  };
}
