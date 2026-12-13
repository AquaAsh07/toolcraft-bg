import { composeToolcraftApp } from "@/toolcraft/runtime/react";

import { appSchema } from "./app-schema";
import { GlPreviewCanvas } from "./gl/gl-canvas";
import { chromaflowRasterFrameRenderer } from "./gl/gl-export";
import { glRendererPipelineRegistration } from "./gl/gl-pipeline";

export const appComposition = composeToolcraftApp(appSchema, {
  renderer: { pipelineRegistration: glRendererPipelineRegistration },
  scene: {
    canvasContent: <GlPreviewCanvas />,
    rasterFrameRenderer: chromaflowRasterFrameRenderer,
    renderDefaultCanvasMedia: false,
    sceneBoundsProvider: ({ state }) => [
      {
        height: state.canvas.size.height,
        width: state.canvas.size.width,
        x: -state.canvas.size.width / 2,
        y: -state.canvas.size.height / 2,
      },
    ],
  },
});
