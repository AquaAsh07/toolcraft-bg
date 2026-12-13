import type {
  ToolcraftComponentAcceptance,
  ToolcraftControlSectionInventoryEntry,
  ToolcraftProductReadiness,
  ToolcraftTransferMode,
} from "./acceptance/types";
import { appSchema } from "./app-schema";

const persistenceSlices =
  appSchema.persistence.storage === "localStorage" ? appSchema.persistence.include : [];

export const appTransferMode: ToolcraftTransferMode = {
  animationIntent: {
    loopDuration: {
      evidence:
        "The renderer derives its phase from state.timeline.durationSeconds, so every authored control keeps one seamless forward cycle.",
      seconds: 8,
      source: "product-derived",
    },
    mode: "timeline-playback",
  },
  mode: "new-toolcraft-app",
  referenceInputs: [],
};

export const appProductReadiness: ToolcraftProductReadiness = {
  exportIntent: {
    image: { mode: "toolcraft-default" },
    svg: { mode: "not-requested" },
    video: { mode: "not-requested" },
  },
  interactionOwnership: [
    {
      alternative: {
        reason: "A canvas drag cannot express a numeric shader parameter.",
        surface: "canvas",
      },
      capability: "property-edit",
      evidence: {
        detail:
          "Procedural shader parameters need readable values, reset scope, persistence and keyframe compatibility.",
        source: "usability-analysis",
      },
      id: "edit-gl-values",
      reason: "The panel owns precise numeric and color shader parameters.",
      selectionScope: { mode: "global" },
      surface: "panel",
      target: "gl.distortion",
    },
  ],
  mode: "product",
  productName: "Chromaflow GL",
  productSummary:
    "A realtime WebGL background studio that combines procedural shader fields, palette control, bloom, grain, rings and vignette finishing on a seamless timeline loop.",
  requestedBehavior:
    "Generate awwwards-level WebGL backgrounds, tune the procedural field and palette, animate them on a seamless loop and export images or video.",
  viewInteraction: {
    mode: "non-spatial",
    reason:
      "The product output is a flat procedural shader surface; there is no three-dimensional model or editable spatial scene to orbit.",
  },
};

type ChromaflowProofFile =
  | "e2e/app-persistence.spec.ts"
  | "e2e/product-chromaflow-background.spec.ts"
  | "e2e/product-chromaflow-export.spec.ts"
  | "e2e/product-chromaflow-gl.spec.ts"
  | "e2e/product-chromaflow-timeline.spec.ts";

const browser = (
  testName: string,
  file: ChromaflowProofFile = "e2e/product-chromaflow-gl.spec.ts",
  budget: "extended-io" | "standard" = "standard",
) => ({ budget, file, testName });

const common = {
  automated: true,
  automatedTestName: "resolves a procedural shader product with runtime setup first",
  fixture: "Default Chromaflow GL composition",
};

const sliderRow = (
  id: string,
  label: string,
  userAction: string,
  testName: string,
  observable: string,
): ToolcraftComponentAcceptance => ({
  ...common,
  id,
  kind: "control",
  componentType: "slider",
  evidence: "rendered-pixels",
  target: id,
  userAction,
  expectedObservable: observable,
  ...(label.trim() ? {} : {}),
  browser: browser(testName),
});

export const appAcceptance: readonly ToolcraftComponentAcceptance[] = [
  {
    ...common,
    id: "gl.preset",
    kind: "control",
    componentType: "imagePicker",
    evidence: "rendered-pixels",
    optionCoverage: "each-visible-item",
    target: "gl.preset",
    userAction: "Select every preset thumbnail in the Preset picker.",
    expectedObservable:
      "Each preset swaps the shader field, its palette hue and its finishing values, which changes decoded product pixels.",
    browser: browser("browser: chromaflow presets reshape the generated background"),
  },
  {
    ...common,
    id: "gl.colors",
    kind: "control",
    componentType: "color",
    evidence: "rendered-pixels",
    target: "gl.colors",
    userAction: "Edit the Accent color.",
    expectedObservable:
      "The accent uniform recolors the generated field while the preset's secondary accents stay intact.",
    browser: browser("browser: chromaflow accent and backdrop recolor the field"),
  },
  {
    ...common,
    id: "gl.base",
    kind: "control",
    componentType: "color",
    evidence: "rendered-pixels",
    target: "gl.base",
    userAction: "Edit the Backdrop color.",
    expectedObservable: "The base tone mixed into the shader changes rendered pixels.",
    browser: browser("browser: chromaflow accent and backdrop recolor the field"),
  },
  {
    ...common,
    id: "gl.saturation",
    kind: "control",
    componentType: "slider",
    evidence: "rendered-pixels",
    target: "gl.saturation",
    userAction: "Drag the Chroma slider while holding the pointer.",
    expectedObservable: "Accent chroma rises and falls during the drag.",
    browser: browser("browser: chromaflow palette sliders respond live"),
  },
  {
    ...common,
    id: "gl.lightness",
    kind: "control",
    componentType: "slider",
    evidence: "rendered-pixels",
    target: "gl.lightness",
    userAction: "Drag the Lightness slider while holding the pointer.",
    expectedObservable: "The palette brightens and darkens during the drag.",
    browser: browser("browser: chromaflow palette sliders respond live"),
  },
  {
    ...common,
    id: "gl.hue",
    kind: "control",
    componentType: "slider",
    evidence: "rendered-pixels",
    target: "gl.hue",
    userAction: "Drag the Shift slider while holding the pointer.",
    expectedObservable:
      "Every accent rotates around the hue wheel during the drag, independently of the preset hue.",
    browser: browser("browser: chromaflow hue shift rotates the palette"),
  },
  sliderRow(
    "gl.scale",
    "Scale",
    "Drag the Scale slider while holding the pointer.",
    "browser: chromaflow shape sliders reshape the field",
    "The procedural field zooms in and out during the drag.",
  ),
  sliderRow(
    "gl.flow",
    "Flow",
    "Drag the Flow slider while holding the pointer.",
    "browser: chromaflow shape sliders reshape the field",
    "The field's directional energy changes during the drag.",
  ),
  sliderRow(
    "gl.warp",
    "Warp",
    "Drag the Warp slider while holding the pointer.",
    "browser: chromaflow shape sliders reshape the field",
    "Band folding and chromatic separation change during the drag.",
  ),
  {
    ...sliderRow(
      "gl.distortion",
    "Distortion",
    "Drag the Distortion slider while holding the pointer.",
    "browser: chromaflow shape sliders reshape the field",
      "Domain warping distorts the field during the drag.",
    ),
    interactionId: "edit-gl-values",
  },
  sliderRow(
    "gl.softness",
    "Softness",
    "Drag the Softness slider while holding the pointer.",
    "browser: chromaflow shape sliders reshape the field",
    "Field edges blend from crisp bands to soft gradients during the drag.",
  ),
  {
    ...common,
    id: "gl.bloomEnabled",
    kind: "control",
    componentType: "switch",
    evidence: "rendered-pixels",
    target: "gl.bloomEnabled",
    userAction: "Turn Bloom off and on.",
    expectedObservable: "The bright-pass glow appears and disappears in product pixels.",
    browser: browser("browser: chromaflow finish toggles change the composite"),
  },
  sliderRow(
    "gl.bloom",
    "Bloom",
    "Drag the Bloom slider with Bloom enabled.",
    "browser: chromaflow finish sliders adjust the composite",
    "The glow strength changes while the slider is dragged.",
  ),
  {
    ...common,
    id: "gl.grainEnabled",
    kind: "control",
    componentType: "switch",
    evidence: "rendered-pixels",
    target: "gl.grainEnabled",
    userAction: "Turn Grain off and on.",
    expectedObservable: "The film-grain overlay appears and disappears.",
    browser: browser("browser: chromaflow finish toggles change the composite"),
  },
  sliderRow(
    "gl.grain",
    "Grain",
    "Drag the Grain slider.",
    "browser: chromaflow finish sliders adjust the composite",
    "Grain intensity changes in the live frame.",
  ),
  {
    ...common,
    id: "gl.ringsEnabled",
    kind: "control",
    componentType: "switch",
    evidence: "rendered-pixels",
    target: "gl.ringsEnabled",
    userAction: "Turn Rings off and on.",
    expectedObservable: "Concentric ring lines appear and disappear.",
    browser: browser("browser: chromaflow finish toggles change the composite"),
  },
  sliderRow(
    "gl.rays",
    "Rings",
    "Drag the Rings intensity slider.",
    "browser: chromaflow finish sliders adjust the composite",
    "Ring line strength changes in the live frame.",
  ),
  {
    ...common,
    id: "gl.vignetteEnabled",
    kind: "control",
    componentType: "switch",
    evidence: "rendered-pixels",
    target: "gl.vignetteEnabled",
    userAction: "Turn Vignette off and on.",
    expectedObservable: "Corner darkening appears and disappears.",
    browser: browser("browser: chromaflow finish toggles change the composite"),
  },
  sliderRow(
    "gl.vignette",
    "Vignette",
    "Drag the Vignette slider.",
    "browser: chromaflow finish sliders adjust the composite",
    "Corner falloff changes in the live frame.",
  ),
  sliderRow(
    "gl.speed",
    "Speed",
    "Drag the Speed slider and play the timeline.",
    "browser: chromaflow motion controls retime the loop",
    "The loop rate applied to the shader phase changes while playing.",
  ),
  sliderRow(
    "gl.cycleSeconds",
    "Cycle",
    "Drag the Cycle slider and play the timeline.",
    "browser: chromaflow motion controls retime the loop",
    "The animation advances over a different duration while playing.",
  ),
  {
    ...common,
    id: "renderer.timeline",
    kind: "runtime",
    componentType: "timeline",
    evidence: "timeline-output",
    timelineCoverage: "playback",
    timelinePlaybackCoverage: "all-playback-behavior",
    timelineLoopProof: {
      direction: "forward-only",
      durationChange: "reproved-after-edit",
      reversePlayback: "forbidden",
      seam: "first-last-match",
    },
    userAction:
      "Play, pause, scrub, edit the duration, toggle loop and confirm playback restarts at the end.",
    expectedObservable:
      "The background animates forward through one seamless cycle tied to the runtime duration.",
    browser: browser(
      "browser: chromaflow timeline plays one seamless cycle",
      "e2e/product-chromaflow-timeline.spec.ts",
    ),
  },
  {
    ...common,
    id: "background.include",
    kind: "control",
    componentType: "switch",
    evidence: "product-output",
    backgroundOutputCoverage: "all-required-background-output",
    target: "export.includeBackground",
    userAction: "Disable and restore Background, then export a PNG.",
    expectedObservable:
      "The runtime backdrop disappears from preview and PNG alpha follows the switch.",
    browser: browser(
      "browser: chromaflow background matches preview and artifact",
      "e2e/product-chromaflow-background.spec.ts",
    ),
  },
  {
    ...common,
    id: "background.color",
    kind: "control",
    componentType: "color",
    evidence: "product-output",
    target: "appearance.background",
    userAction: "Edit Background color with Background enabled.",
    expectedObservable: "The runtime backdrop behind the transparent foreground changes.",
    browser: browser(
      "browser: chromaflow background matches preview and artifact",
      "e2e/product-chromaflow-background.spec.ts",
    ),
  },
  {
    ...common,
    id: "gl.backing",
    kind: "runtime",
    componentType: "slider",
    evidence: "product-output",
    renderScaleCoverage: {
      kind: "selected-backing-pixels",
      states: ["interaction", "playback", "steady"],
    },
    target: "canvas.renderScale",
    userAction: "Change resolution scale, drag a shader slider and play the timeline.",
    expectedObservable:
      "Selected CSS × devicePixelRatio × scale backing pixels exist during interaction, playback and at rest.",
    browser: browser("browser: chromaflow selected backing survives interaction"),
  },
  {
    ...common,
    id: "gl.infinity",
    kind: "runtime",
    componentType: "canvas",
    evidence: "viewport-side-effect",
    infinityCanvasCoverage: "mode-continuity-and-restoration",
    target: "canvas.infinity",
    userAction: "Toggle Infinity twice after changing output dimensions and panning.",
    expectedObservable:
      "The same WebGL surface, frame and palette survive both mode changes; finite sizing restores.",
    browser: browser("browser: chromaflow infinity preserves the live surface"),
  },
  {
    ...common,
    id: "export.infinity-bounds",
    kind: "runtime",
    componentType: "export",
    evidence: "exported-bytes",
    infinityCanvasCoverage: "scene-bounds-image-export",
    target: "actions.output",
    userAction: "Enable Infinity and export PNG.",
    expectedObservable:
      "The artifact crops to the canonical product scene bounds at the selected resolution.",
    browser: browser(
      "browser: chromaflow infinity export matches scene bounds",
      "e2e/product-chromaflow-export.spec.ts",
      "extended-io",
    ),
  },
  {
    ...common,
    id: "export.image.artifact",
    kind: "control",
    componentType: "panelActions",
    evidence: "exported-bytes",
    actionCoverage: ["export.png"],
    exportArtifactCoverage: "all-required-image-export-behavior",
    target: "actions.output",
    userAction: "Export the configured PNG image.",
    expectedObservable:
      "A PNG downloads whose decoded pixels match the live product frame at the selected resolution.",
    browser: browser(
      "browser: chromaflow image export has selected pixels",
      "e2e/product-chromaflow-export.spec.ts",
      "extended-io",
    ),
  },
  {
    ...common,
    id: "export.image.format",
    kind: "control",
    componentType: "select",
    evidence: "exported-bytes",
    optionCoverage: "each-visible-item",
    target: "export.image.format",
    userAction: "Select PNG and JPG and export each.",
    expectedObservable: "The decoded artifact media type follows the selected format.",
    browser: browser(
      "browser: chromaflow image export has selected pixels",
      "e2e/product-chromaflow-export.spec.ts",
      "extended-io",
    ),
  },
  {
    ...common,
    id: "export.image.resolution",
    kind: "control",
    componentType: "select",
    evidence: "exported-bytes",
    optionCoverage: "each-visible-item",
    target: "export.image.resolution",
    userAction: "Select each preset resolution and export.",
    expectedObservable: "The decoded artifact long edge matches the selected 2K/4K/8K preset.",
    browser: browser(
      "browser: chromaflow image export has selected pixels",
      "e2e/product-chromaflow-export.spec.ts",
      "extended-io",
    ),
  },
  {
    ...common,
    id: "persistence.reload",
    kind: "runtime",
    componentType: "persistence",
    evidence: "persistence-state",
    persistenceCoverage: "reload",
    persistenceSlices,
    target: "canvas.size.width",
    userAction: "Edit canvas, shader values and the panel workspace, then reload the page.",
    expectedObservable:
      "Exact canvas, value and panel workspace slices restore after a real reload.",
    browser: browser(
      "browser: app restores exact canvas, values, and panel workspace slices after reload",
      "e2e/app-persistence.spec.ts",
      "extended-io",
    ),
  },
];

export const appControlSectionInventory: readonly ToolcraftControlSectionInventoryEntry[] = [
  {
    entity: "Preset library",
    entityId: "preset",
    finiteSelectors: [
      {
        target: "gl.preset",
        role: "parameter",
        reason:
          "A preset swaps the field, palette hue and finishing values in one accepted interaction without gating peer controls.",
      },
    ],
    groupingReason: "One picker chooses the complete procedural look.",
    id: "gl.preset",
    targets: ["gl.preset"],
    title: "Preset",
  },
  {
    entity: "Palette",
    entityId: "palette",
    finiteSelectors: [],
    groupingReason:
      "Accent, backdrop, hue, chroma and lightness all edit the same shader palette uniforms in one reset scope.",
    id: "gl.palette",
    targets: ["gl.colors", "gl.base", "gl.hue", "gl.saturation", "gl.lightness"],
    title: "Palette",
  },
  {
    entity: "Procedural field",
    entityId: "field",
    finiteSelectors: [],
    groupingReason: "These sliders reshape the same procedural field domain in one reset scope.",
    id: "gl.shape",
    targets: ["gl.scale", "gl.flow", "gl.warp", "gl.distortion", "gl.softness"],
    title: "Shape",
  },
  {
    entity: "Finish pass",
    entityId: "finish",
    finiteSelectors: [
      {
        target: "gl.bloomEnabled",
        role: "branch",
        affectedTargets: ["gl.bloom"],
        reason: "Bloom owns whether glow strength affects the composite.",
      },
      {
        target: "gl.grainEnabled",
        role: "branch",
        affectedTargets: ["gl.grain"],
        reason: "The grain toggle owns whether grain intensity affects the composite.",
      },
      {
        target: "gl.ringsEnabled",
        role: "branch",
        affectedTargets: ["gl.rays"],
        reason: "The ring toggle owns whether ring intensity affects the composite.",
      },
      {
        target: "gl.vignetteEnabled",
        role: "branch",
        affectedTargets: ["gl.vignette"],
        reason: "The vignette toggle owns whether corner falloff affects the composite.",
      },
    ],
    groupingReason:
      "Bloom, grain, rings and vignette are compositing passes applied after the procedural field.",
    id: "gl.finish",
    targets: [
      "gl.bloomEnabled",
      "gl.bloom",
      "gl.grainEnabled",
      "gl.grain",
      "gl.ringsEnabled",
      "gl.rays",
      "gl.vignetteEnabled",
      "gl.vignette",
    ],
    title: "Light & Finish",
  },
  {
    entity: "Loop timing",
    entityId: "motion",
    finiteSelectors: [],
    groupingReason: "Speed and cycle length both retime the same seamless animation loop.",
    id: "gl.motion",
    targets: ["gl.speed", "gl.cycleSeconds"],
    title: "Motion",
  },
  {
    entity: "Background",
    entityId: "background",
    finiteSelectors: [
      {
        target: "export.includeBackground",
        role: "parameter",
        reason:
          "The switch includes the runtime background in preview and image output while preserving Infinity availability.",
      },
    ],
    groupingReason: "Runtime foreground transparency and backdrop color belong to one output task.",
    id: "gl.background",
    targets: ["export.includeBackground", "appearance.background"],
    title: "Background",
  },
  {
    entity: "Image artifact",
    entityId: "image-export",
    finiteSelectors: [
      {
        target: "export.image.format",
        role: "parameter",
        reason: "Selects the encoded image format.",
      },
      {
        target: "export.image.resolution",
        role: "parameter",
        reason: "Selects the output pixel dimensions.",
      },
    ],
    groupingReason: "Runtime-owned format and resolution for the still artifact.",
    id: "runtime.image-export",
    targets: ["export.image.format", "export.image.resolution"],
    title: "Image Export",
  },
];
