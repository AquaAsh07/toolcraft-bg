export type GlScenePalette = Readonly<{
  /** Hex accents from the Palette control, always at least one entry. */
  accents: readonly string[];
  /** Hex backdrop used by additive and glass looks. */
  base: string;
  hue: number;
  lightness: number;
  saturation: number;
}>;

export type GlSceneParams = Readonly<{
  /** `plasma`, `aurora`, `liquid`, `nebula`, `glass`, `tunnel`. */
  preset: string;
  /** Seconds of one seamless animation cycle. */
  cycleSeconds: number;
  palette: GlScenePalette;
  /** 0..1 phase of the seamless loop. */
  phase: number;
  /** World-space width / height of the rendered surface. */
  surface: Readonly<{ height: number; width: number }>;
  toggles: Readonly<{
    bloom: boolean;
    grain: boolean;
    rings: boolean;
    vignette: boolean;
  }>;
  values: Readonly<{
    bloom: number;
    distortion: number;
    flow: number;
    grain: number;
    hueShift: number;
    rays: number;
    scale: number;
    softness: number;
    speed: number;
    vignette: number;
    warp: number;
  }>;
  /** World-space rectangle of the product scene. */
  world: Readonly<{ height: number; width: number; x: number; y: number }>;
}>;
