import {
  registerToolcraftRendererPipeline,
  type ToolcraftRendererPipelinePassContract,
} from "@/toolcraft/runtime";

import type { GlSurface } from "./gl-surface";

type GlRendererPassContracts = {
  "gl-export": ToolcraftRendererPipelinePassContract<void>;
  "gl-preview": ToolcraftRendererPipelinePassContract<void>;
  "gl-surface": ToolcraftRendererPipelinePassContract<GlSurface, GlSurface, readonly [HTMLCanvasElement]>;
};

const previewTargets = [
  "appearance.background",
  "export.includeBackground",
  "gl.base",
  "gl.bloom",
  "gl.bloomEnabled",
  "gl.colors",
  "gl.cycleSeconds",
  "gl.distortion",
  "gl.flow",
  "gl.grain",
  "gl.grainEnabled",
  "gl.hue",
  "gl.lightness",
  "gl.preset",
  "gl.rays",
  "gl.ringsEnabled",
  "gl.saturation",
  "gl.scale",
  "gl.softness",
  "gl.speed",
  "gl.vignette",
  "gl.vignetteEnabled",
  "gl.warp",
] as const;

const paletteTargets = ["gl.colors", "gl.base", "gl.hue", "gl.saturation", "gl.lightness"];

export const glRendererPipelineRegistration =
  registerToolcraftRendererPipeline<GlRendererPassContracts>()({
    interactionInvalidation: [
      {
        interaction: "initial-render",
        invalidates: ["gl-surface", "gl-preview"],
        mustNotInvalidate: ["gl-export"],
        targets: ["canvas.initial-render", "gl.preset"],
      },
      {
        interaction: "control-drag",
        invalidates: ["gl-preview"],
        mustNotInvalidate: ["gl-surface", "gl-export"],
        targets: previewTargets.filter((target) => !paletteTargets.includes(target)),
      },
      {
        interaction: "control-change",
        invalidates: ["gl-preview"],
        mustNotInvalidate: ["gl-surface", "gl-export"],
        targets: [...paletteTargets, "gl.preset", "gl.cycleSeconds", "gl.speed"],
      },
      {
        interaction: "timeline-playback",
        invalidates: ["gl-preview"],
        mustNotInvalidate: ["gl-surface", "gl-export"],
        targets: ["timeline.currentTimeSeconds"],
      },
      {
        interaction: "timeline-scrub",
        invalidates: ["gl-preview"],
        mustNotInvalidate: ["gl-surface", "gl-export"],
        targets: ["timeline.currentTimeSeconds"],
      },
      {
        interaction: "viewport-drag",
        invalidates: [],
        mustNotInvalidate: ["gl-surface", "gl-preview", "gl-export"],
        targets: ["canvas.viewport"],
      },
      {
        interaction: "export",
        invalidates: ["gl-export"],
        mustNotInvalidate: ["gl-surface", "gl-preview"],
        targets: ["export.actions"],
      },
    ],
    passes: [
      {
        cacheKey: ["canvas.element"],
        cost: { dimensions: [], frequency: "once", relationship: "constant" },
        id: "gl-surface",
        inputs: ["canvas.element"],
        invalidatedBy: ["canvas.element"],
        kind: "preprocess",
        lifecycle: { cache: "retained-resource", resourceScope: "renderer" },
        gpu: { resources: "uniforms-only", stage: "render", state: "stateless", surfaces: ["preview"] },
        output: "intermediate",
        quality: "full",
        sceneBounds: {
          kind: "intrinsic",
          reason:
            "The retained GPU resource renders exactly into the product frame rectangle returned by the scene bounds provider.",
        },
        runsOn: "gpu",
      },
      {
        cost: {
          dimensions: ["field-scale"],
          frequency: "frame",
          relationship: "quadratic",
        },
        id: "gl-preview",
        inputs: ["gl-surface", ...previewTargets, "timeline.currentTimeSeconds", "canvas.renderScale"],
        invalidatedBy: [
          ...previewTargets,
          "timeline.currentTimeSeconds",
          "canvas.size",
          "canvas.renderScale",
        ],
        kind: "composite",
        lifecycle: { cache: "none", resourceScope: "interaction" },
        gpu: { resources: "sampled-textures", stage: "render", state: "stateless", surfaces: ["preview"] },
        output: "preview",
        quality: "full",
        sceneBounds: {
          kind: "intrinsic",
          reason:
            "The procedural field covers the canonical product rect exactly; the shader clamps beyond its frame instead of emitting outside it.",
        },
        runsOn: "gpu",
      },
      {
        cost: { dimensions: ["export-edge"], frequency: "batch", relationship: "quadratic" },
        id: "gl-export",
        inputs: ["gl-surface", ...previewTargets, "timeline.currentTimeSeconds", "export.image.resolution"],
        gpu: { resources: "sampled-textures", stage: "render", state: "stateless", surfaces: ["export"] },
        invalidatedBy: ["export.actions"],
        kind: "export",
        lifecycle: { cache: "none", resourceScope: "call" },
        output: "export",
        quality: "export",
        runsOn: "gpu",
      },
    ],
    runtimeId: "chromaflow-gl-renderer-v1",
  });

export const glPreviewPass = glRendererPipelineRegistration.getPass("gl-preview");
export const glExportPass = glRendererPipelineRegistration.getPass("gl-export");

let activeSurface: GlSurface | null = null;

export function setActiveGlSurface(surface: GlSurface | null): void {
  activeSurface = surface;
}

export function getActiveGlSurface(): GlSurface | null {
  return activeSurface;
}
