import * as React from "react";
import { getToolcraftTimelineLoopProgress, type ToolcraftState } from "@/toolcraft/runtime";
import { useToolcraftPipeline, useToolcraftSelector } from "@/toolcraft/runtime/react";

import { readGlSceneParams } from "./presets";
import { createGlSurface, type GlSurface } from "./gl-surface";
import { glPreviewPass, setActiveGlSurface } from "./gl-pipeline";
import styles from "./gl-canvas.module.css";

const selectPreviewState = (state: ToolcraftState) => ({
  canvasSize: state.canvas.size,
  leader: state.timeline.currentTimeSeconds,
  timelineDuration: state.timeline.durationSeconds,
  values: state.values,
});

export function GlPreviewCanvas(): React.JSX.Element {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const pipeline = useToolcraftPipeline();
  const preview = useToolcraftSelector(selectPreviewState);
  const [surface, setSurface] = React.useState<GlSurface | null>(null);
  const [backing, setBacking] = React.useState({ height: 0, width: 0 });
  const [failure, setFailure] = React.useState<string | null>(null);
  const progress = getToolcraftTimelineLoopProgress({
    currentTimeSeconds: preview.leader,
    durationSeconds: preview.timelineDuration,
  });
  const renderScale = Math.max(1, Number(preview.values["canvas.renderScale"] ?? 1));

  React.useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () => {
      setBacking({
        height: Math.max(1, Math.round(canvas.clientHeight * renderScale)),
        width: Math.max(1, Math.round(canvas.clientWidth * renderScale)),
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [renderScale]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let created: GlSurface | null = null;
    try {
      created = createGlSurface(canvas);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
      return;
    }
    setSurface(created);
    return () => {
      created?.dispose();
      setSurface(null);
    };
  }, []);

  React.useEffect(() => {
    if (!surface) return;
    setActiveGlSurface(surface);
    return () => setActiveGlSurface(null);
  }, [surface]);

  React.useEffect(() => {
    if (!surface || backing.width < 2 || backing.height < 2) return;
    const params = readGlSceneParams(
      preview.values,
      { height: preview.canvasSize.height, width: preview.canvasSize.width, x: 0, y: 0 },
      { height: backing.height, width: backing.width },
      progress,
    );
    const render = () => surface.renderToCanvas(params, backing.width, backing.height);
    if (pipeline) {
      void pipeline.runPass(glPreviewPass, undefined, render);
      return;
    }
    render();
  }, [backing.height, backing.width, pipeline, preview.values, progress, surface]);

  if (failure) {
    return (
      <div className={styles.fallback} data-chromaflow-canvas="true">
        {failure}
      </div>
    );
  }

  return (
    <canvas
      aria-label="Generated WebGL background"
      className={styles.canvas}
      data-chromaflow-canvas="true"
      data-toolcraft-product-output=""
      ref={canvasRef}
    />
  );
}
