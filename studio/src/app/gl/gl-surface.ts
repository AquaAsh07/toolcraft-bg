import {
  createGlResource,
  renderGlFrame,
  type GlResource,
} from "./gl-renderer";
import { createGlFrameRequest } from "./gl-frame";
import type { GlSceneParams } from "./scene-types";

export type GlSurface = Readonly<{
  renderToCanvas: (params: GlSceneParams, width: number, height: number) => void;
  dispose: () => void;
  canvas: HTMLCanvasElement;
}>;

/**
 * One retained WebGL context shared by the live preview and export so the
 * surface does not allocate a second renderer per export.
 */
export function createGlSurface(canvas: HTMLCanvasElement): GlSurface {
  const resource: GlResource = createGlResource(canvas);

  return {
    canvas,
    dispose: () => resource.dispose(),
    renderToCanvas: (params: GlSceneParams, width: number, height: number) => {
      renderGlFrame(resource, createGlFrameRequest(params, width, height));
    },
  };
}
