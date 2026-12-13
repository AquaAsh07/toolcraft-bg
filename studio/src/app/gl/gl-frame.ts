import { readColorRgb } from "./color";
import type { GlFrameRequest } from "./gl-renderer";
import type { GlSceneParams } from "./scene-types";

/** Deterministic mapping from schema state to one executable GPU frame. */
export function createGlFrameRequest(
  params: GlSceneParams,
  width: number,
  height: number,
): GlFrameRequest {
  const accents = params.palette.accents.slice(0, 8).map((hex) => {
    const { r, g, b } = readColorRgb(hex);
    return [r, g, b] as const;
  });
  const base = readColorRgb(params.palette.base || "#08080F");

  return {
    accents: accents.length > 0 ? accents : [[0.5, 0.3, 0.9] as const],
    base: [base.r, base.g, base.b] as const,
    bloom: params.values.bloom,
    distortion: params.values.distortion,
    flow: params.values.flow,
    grain: params.values.grain,
    height,
    phase: params.phase,
    preset: params.preset,
    rays: params.values.rays,
    scale: params.values.scale,
    softness: params.values.softness,
    toggles: params.toggles,
    vignette: params.values.vignette,
    warp: params.values.warp,
    width,
  };
}
