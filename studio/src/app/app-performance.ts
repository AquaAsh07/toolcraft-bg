import {
  assessToolcraftRenderPlan,
  defineToolcraftPerformance,
  deriveToolcraftPerformancePaths,
  type ToolcraftPerformanceConfig,
  type ToolcraftPerformanceScenario,
} from "@/toolcraft/runtime";

import { appSchema } from "./app-schema";
import { glRendererPipelineRegistration } from "./gl/gl-pipeline";

const model: ToolcraftPerformanceConfig = {
  fixtureAdapters: {
    dimensions: {
      "export-edge": {
        apply: (value) => ({ 2048: "2k", 4096: "4k", 8192: "8k" })[value] ?? "4k",
        dimensionId: "export-edge",
        entries: [
          { appliedValue: "2k", value: 2048 },
          { appliedValue: "4k", value: 4096 },
          { appliedValue: "8k", value: 8192 },
        ],
        kind: "exhaustive-discrete",
        domain: {
          kind: "schema-options",
          optionValues: ["2k", "4k", "8k"],
          target: "export.image.resolution",
        },
        observe: (value) => ({ "2k": 2048, "4k": 4096, "8k": 8192 })[String(value) as "2k"] ?? 4096,
      },
      "field-scale": {
        apply: (value) => value,
        dimensionId: "field-scale",
        observe: (value) => Number(value),
      },
    },
  },
  rendererPipeline: glRendererPipelineRegistration,
  rendererStrategy: "webgl",
  rendererTechnique: {
    exportRenderer: "webgl",
    fidelityRisks: [
      "Very high distortion values intentionally exceed the frame domain and rely on texture clamping.",
      "Bloom is computed at half resolution to keep the composite affordable at 8K export.",
    ],
    gpu: {
      export: { backend: "webgl", provider: "three" },
      preview: { backend: "webgl", provider: "three" },
    },
    intentionalRasterizationReason:
      "Multi-pass procedural shader fields, bloom and grain are evaluated per fragment as pixels at the selected output resolution.",
    layers: [
      {
        content: ["shader", "noise", "composite"],
        exportMode: "included",
        id: "chromaflow-field",
        kind: "product-foreground",
        primitiveCount: "low",
        renderer: "webgl",
        uiSelector: "[data-chromaflow-canvas]",
      },
    ],
    performanceRisks: [
      "Preview cost is quadratic in backing pixels; resolution scale doubles each edge.",
      "8K export allocates a transient 8192px longest-edge GPU surface.",
      "Timeline playback re-evaluates the scene every frame while the preview pipeline coalesces viewport interactions.",
    ],
    previewRenderer: "webgl",
    productRepresentation: "pixel",
    rendererStrategy: "webgl",
    sourceRepresentation: "procedural-data",
    whyNotAlternativeStrategies: [
      "SVG cannot express per-pixel noise, bloom and grain.",
      "Canvas 2D would evaluate the field, bloom and grain on the CPU every frame.",
    ],
  },
  scenarios: [],
  usesCustomRenderer: true,
  workloadEnvelope: {
    dimensions: [
      {
        batchMax: 8192,
        defaultValue: 4096,
        id: "export-edge",
        mapping: "quadratic",
        source: { kind: "schema-target", target: "export.image.resolution" },
        unit: "pixels",
      },
      {
        defaultValue: 100,
        id: "field-scale",
        interactiveMax: 260,
        mapping: "direct",
        source: {
          kind: "schema-target",
          target: "gl.scale",
          workloadBoundary: "maximum",
        },
        unit: "percent",
      },
    ],
  },
};

export const chromaflowRenderAssessment = assessToolcraftRenderPlan(appSchema, model);

export const chromaflowPerformancePaths = deriveToolcraftPerformancePaths(appSchema, model);

export const appPerformance = defineToolcraftPerformance({
  ...model,
  scenarios: chromaflowPerformancePaths.map((path): ToolcraftPerformanceScenario => {
    const base = {
      automated: true,
      automatedTestName: "chromaflow performance paths retain GPU resources",
      browser: true,
      browserTestName: `browser perf: toolcraft path ${path.id}`,
      coversTargets: path.targets,
      expectedObservable:
        "The generated background keeps its palette, selected backing quality and correct output.",
      fixture: "Canonical combined shader fixture",
      id: path.id,
      pathId: path.id,
      uiSelector: "[data-chromaflow-canvas]",
    };

    return path.interaction === "export"
      ? {
          ...base,
          actionValue: "export.png",
          completionEvidence: "download",
          controlLabel: "Export PNG",
          interaction: "export",
        }
      : { ...base, interaction: path.interaction };
  }),
});
