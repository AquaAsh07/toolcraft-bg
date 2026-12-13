import { getToolcraftTimelineLoopProgress, type ToolcraftState } from "@/toolcraft/runtime";
import type { ToolcraftProductExportFrameContext, ToolcraftProductExportRenderer } from "@/toolcraft/runtime";

import { createGlFrameRequest } from "./gl-frame";
import { createGlResource, renderGlFrame, type GlCanvas } from "./gl-renderer";
import { getActiveGlSurface, glExportPass } from "./gl-pipeline";
import { readGlSceneParams } from "./presets";

let fallbackCanvas: OffscreenCanvas | null = null;

/** Lazily allocates the offscreen export surface (absent in headless unit runs). */
function getFallbackCanvas(): OffscreenCanvas {
  fallbackCanvas ??= new OffscreenCanvas(1, 1);
  return fallbackCanvas;
}

function paint(
  state: ToolcraftState,
  sceneRect: Readonly<{ height: number; width: number; x: number; y: number }>,
  pixelWidth: number,
  pixelHeight: number,
): GlCanvas {
  const progress = getToolcraftTimelineLoopProgress({
    currentTimeSeconds: state.timeline.currentTimeSeconds,
    durationSeconds: state.timeline.durationSeconds,
  });
  const params = readGlSceneParams(
    state.values,
    sceneRect,
    { height: pixelHeight, width: pixelWidth },
    progress,
  );
  const target: GlCanvas = getActiveGlSurface()?.canvas ?? getFallbackCanvas();
  target.width = pixelWidth;
  target.height = pixelHeight;
  const resource = createGlResource(target);
  try {
    renderGlFrame(resource, createGlFrameRequest(params, pixelWidth, pixelHeight));
  } finally {
    // The rendered pixels stay readable after the context is released.
    resource.dispose();
  }
  return target;
}

export const chromaflowRasterFrameRenderer: ToolcraftProductExportRenderer = {
  baseFileName: "chromaflow-gl",
  renderFrame: (request: ToolcraftProductExportFrameContext) => {
    const { context, frame, state } = request;
    // Backing pixels follow the artifact buffer, not devicePixelRatio.
    const pixelWidth = Math.max(1, Math.round(context.canvas.width));
    const pixelHeight = Math.max(1, Math.round(context.canvas.height));
    const draw = () => {
      const source = paint(state as unknown as ToolcraftState, frame, pixelWidth, pixelHeight);
      context.drawImage(source, frame.x, frame.y, frame.width, frame.height);
    };
    if (!request.rendererPipeline) {
      draw();
      return;
    }
    return request.rendererPipeline
      .runPass(glExportPass, undefined, draw)
      .then(() => undefined);
  },
};
