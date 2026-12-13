export type Rgb = Readonly<{ b: number; g: number; r: number }>;

export type Rgba = Readonly<{ a: number; b: number; g: number; r: number }>;

/** CSS hex (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) to normalized sRGB channels. */
export function readColorRgb(value: unknown, fallback = "#000000"): Rgb {
  const hex =
    typeof value === "string" && /^#?[0-9a-f]{3,8}$/i.test(value.trim())
      ? value.trim().replace("#", "")
      : fallback.replace("#", "");
  const expanded =
    hex.length === 3 || hex.length === 4
      ? hex
          .split("")
          .map((character) => `${character}${character}`)
          .join("")
      : hex;

  return {
    b: parseInt(expanded.slice(4, 6), 16) / 255,
    g: parseInt(expanded.slice(2, 4), 16) / 255,
    r: parseInt(expanded.slice(0, 2), 16) / 255,
  };
}

export function readColorRgba(value: unknown, fallback = "#000000"): Rgba {
  const text = typeof value === "string" ? value.trim() : "";
  const hex = text.replace("#", "");
  const alpha =
    hex.length === 8
      ? parseInt(hex.slice(6, 8), 16) / 255
      : hex.length === 4
        ? parseInt(`${hex[3]}${hex[3]}`, 16) / 255
        : 1;

  return { ...readColorRgb(value, fallback), a: Number.isFinite(alpha) ? alpha : 1 };
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function wrapHue(value: number): number {
  const wrapped = value % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

export function rgbToHsv({ r, g, b }: Rgb): readonly [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;

  if (delta > 0.00001) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue /= 6;
    if (hue < 0) hue += 1;
  }

  return [hue, max <= 0 ? 0 : delta / max, max];
}

export function hsvToRgb([h, s, v]: readonly [number, number, number]): Rgb {
  const hue = wrapHue(h) * 6;
  const sector = Math.floor(hue);
  const fraction = hue - sector;
  const p = v * (1 - s);
  const q = v * (1 - s * fraction);
  const t = v * (1 - s * (1 - fraction));

  switch (sector % 6) {
    case 0:
      return { b: p, g: t, r: v };
    case 1:
      return { b: p, g: v, r: q };
    case 2:
      return { b: t, g: v, r: p };
    case 3:
      return { b: v, g: q, r: p };
    case 4:
      return { b: v, g: p, r: t };
    default:
      return { b: q, g: p, r: v };
  }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const channel = (value: number) =>
    Math.round(clamp01(value) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
}

export function hueToHex(hue: number, saturation = 0.72, value = 0.92): string {
  return rgbToHex(hsvToRgb([hue, saturation, value]));
}

export function shiftHue(color: Rgb, degrees: number): Rgb {
  const [h, s, v] = rgbToHsv(color);
  return hsvToRgb([h + degrees / 360, s, v]);
}

export function readHue(color: Rgb): number {
  return rgbToHsv(color)[0];
}
