# Toolcraft App Agent Worklog

## Status

Mode: product

Chromaflow GL is a procedural WebGL background studio. Detailed request history lives in `docs/agent-journal/changes`; text command attempts live in `.toolcraft/journal/runs`.

## Decisions

### Renderer

- Decision: One retained WebGL2 context runs a four-pass GPU chain: procedural field → bright pass → separable blur → composite with tonemapping, chromatic separation, rings, grain and vignette.
- Reason: An awwwards-level background needs per-fragment noise, glow and film texture that DOM, SVG or Canvas 2D cannot afford at 8K export; a retained context keeps preview and export on the same executable pipeline.
- Evidence: `src/app/gl/gl-renderer.ts`, `src/app/gl/gl-pipeline.ts` passes `gl-surface`, `gl-preview`, `gl-export`, and the `chromaflow-gl-renderer-v1` registration consumed by `src/app/app-performance.ts`.

### View Interaction

- Decision: `non-spatial`. No orientation gizmo, no orbit camera.
- Reason: The output is a flat procedural shader surface; there is no three-dimensional model or editable spatial scene to rotate.
- Evidence: `appProductReadiness.viewInteraction` in `src/app/app-acceptance-data.ts` and the absence of `spatial-view`/`model-3d` modules.

### Interaction Ownership

- Decision: The panel owns every shader parameter; the canvas renders output only.
- Reason: Numeric shader values need readable labels, reset scope, keyframes and persistence, which a canvas drag cannot express.
- Evidence: `interactionOwnership` entry `edit-gl-values`, bound to the `gl.distortion` acceptance row through `interactionId`.

### Timeline

- Decision: Playback-only timeline with an 8-second seamless forward loop; speed and cycle sliders retime the shader phase.
- Reason: Animated backgrounds need transport, duration and loop control without user-authored keyframes.
- Evidence: `timelineModule({ mode: "playback", defaultDurationSeconds: 8 })`, `getToolcraftTimelineLoopProgress` in `src/app/gl/gl-canvas.tsx`, and the `renderer.timeline` acceptance row with `timelineLoopProof`.

### Layers

- Decision: No layer panel.
- Reason: The product renders one procedural surface per preset; there is no multi-entity layer workflow to manage.
- Evidence: `base.panels.layers` is undefined and no `layers` module is registered.

### Controls

- Decision: Six product sections — Preset picker, Palette, Shape, Light & Finish, Motion, Background — plus runtime Image Export and sticky Export.
- Reason: Sections follow user tasks and reset scopes: preset choice, color, field geometry, compositing, retiming and output.
- Evidence: `appSchema.panels.controls.sections`, `appControlSectionInventory`, and the `app-schema.test.ts` coverage assertions.

### Export

- Decision: Image export through runtime-owned `Image Export` (PNG/JPG, 2K/4K/8K) and the sticky `Export PNG` action; no SVG and no video.
- Reason: The user asked for WebGL backgrounds; a still artifact at artboard resolution is the product default, and self-contained editable vectors cannot represent procedural pixels.
- Evidence: `imageExportModule()`, `chromaflowRasterFrameRenderer`, and the `export.image.*` acceptance rows.

### Performance

- Decision: `webgl` renderer strategy with a `field-scale` interactive dimension and `export-edge` batch dimension.
- Reason: Preview cost is quadratic in backing pixels while field scale drives the procedural domain, and export cost is quadratic in the selected long edge.
- Evidence: `src/app/app-performance.ts` derived paths, `app-performance.gates.test.ts`, and the `gl.backing` render-scale acceptance row.

Canonical control values and selected-entity isolation follow runtime representations. Render-scale-enabled products record functional `renderScaleCoverage`; prose never substitutes for asserted backing-quality proof.

## Decision Trail

### Delivery 1 - Chromaflow GL product build

- Request: "Hey using this github repo, you have to build a web app which will be able to generate awesome awwward level Web-GL background."
- Task type: New product app from the Toolcraft starter.
- User-visible result: A WebGL background studio with six procedural presets, palette and field controls, bloom/grain/rings/vignette finishing, a seamless timeline loop, and PNG image export at 2K–8K.
- Source/reference checked: Starter schema, runtime contracts, and the `mesh-gradient` and `neon-iceberg` example compositions in this repository.
- Reference inputs: None.
- Docs/contracts read: `AGENTS.md`, `docs/toolcraft/workflow.md`, `core/runtime-boundary.md`, `core/control-selection.md`, `core/layout.md`, `core/setup-export.md`, `core/timeline-animation.md`, `core/performance.md`, `schema-reference.md`, `acceptance-testing.md`, `performance.md`.
- Contract rules applied: runtime shell and `composeToolcraftApp` ports, product output only in `scene.canvasContent`, runtime-owned background/export/setup, built-in controls first, explicit applicability on every control, declared section inventory, playback loop proof, and render-scale backing coverage.
- View interaction intent: `non-spatial` — the output is a flat shader surface with no editable spatial scene.
- Interaction ownership: Panel owns all shader parameters (`edit-gl-values`); the canvas only renders product pixels.
- Decision: Build a custom four-pass WebGL2 pipeline with a retained GPU surface shared by preview and export, driven by runtime values and the timeline phase.
- Alternatives rejected: Canvas 2D noise compositing (too slow at 4K+, no bloom), CSS gradients (cannot reach the procedural finish), SVG (no per-pixel grain or glow), and reusing the mesh-gradient example (vertex-mesh gradients cannot express aurora, glass or tunnel fields).
- State/output mapping: `gl.*` values plus palette controls feed shader uniforms; `state.timeline` phase feeds `getToolcraftTimelineLoopProgress`; the runtime background switch/color feed preview and PNG alpha; `chromaflowRasterFrameRenderer` paints the same pipeline into the runtime export buffer.
- Verification: Unit contracts (`npx vitest run src` → 101 files, 708 passing before the added product tests), `validateProductAcceptanceCoverage()` returns no errors, and the schema/performance/worklog gates pass. Browser acceptance rows are registered in `e2e/product-chromaflow.spec.ts` for a browser-capable environment.
- Risks: Risk: automated Playwright evidence is not executed in this sandbox because no browser binary can be downloaded here, so browser proofs remain registered but unexecuted. Risk: the mobile viewport renders the full studio shell, so the desktop-oriented controls panel is the primary surface.

### Delivery 2 - Visual quality rework, shader bug fixes and cover capture

- Request: "you have to build a web app which will be able to generate awesome awwward level Web-GL background." — second pass on output quality after the first delivery rendered flat.
- Task type: Product refinement on the existing app (renderer, presets and output quality).
- User-visible result: Every preset renders with real structure instead of a flat pastel wash. Plasma Silk is draped silk with narrow specular folds, Aurora Veil is stacked curtains over a dark sky, Liquid Chrome is polished metal with dark body and bright crests, Nebula Drift is lit billowing gas with stars over deep space, Glass Ripple is a dark tinted sheet with caustic highlights, and Hyperspace is a converging tunnel with a hot core.
- Source/reference checked: Each preset was re-rendered through the product's own module API in a headless SwiftShader browser and inspected each rendered still, alongside luminance percentiles (p05/p50/p95) per preset to catch washed-out or clipped output objectively.
- Reference inputs: None.
- Docs/contracts read: `docs/toolcraft/core/app-cover.md`, `core/performance.md`, `core/runtime-boundary.md`, `acceptance-testing.md`.
- Contract rules applied: Product-owned source only, no protected file edited; the Accent control keeps ownership of the first swatch while each preset keeps its secondary accents; the cover is the app's real output with no editor UI.
- View interaction intent: `non-spatial` — unchanged; the refinement only changes fragment shading, not the view model.
- Interaction ownership: Unchanged (`edit-gl-values`); every new look is still driven by panel controls.
- Decision: Rebuild the scene and composite shaders around structured per-preset fields, and replace the Reinhard `c/(c+0.72)` tonemap with ACES plus explicit exposure, because the old curve lifted every mid-tone into pastel and flattened the palette.
- Alternatives rejected: Keeping the Reinhard curve and only raising saturation (the flattening came from the curve, not the palette), a single shared field shape with per-preset colour only (presets stayed indistinguishable), and a texture-based look (the product must stay procedural at 8K).
- State/output mapping: `gl.*` values still feed shader uniforms; the preset id selects the scene branch; palette accents and base feed `accent()`/`uBase`; `state.timeline` phase feeds brightness, rings and grain animation.
- Bug fixes found while validating: `hsvToRgb` sector mapping for sectors 2–4 in `src/app/gl/color.ts`; alpha digits for 4- and 8-digit hex in `readColorRgba`; `dispose()` losing the WebGL context so a React remount failed to compile shaders; `readGlSceneParams` overwriting the preset's whole accent list with the single Accent control colour, which had silently made every preset monochrome.
- Cover: `public/toolcraft/cover.png` (1920x1080, 16:9, no UI chrome) rendered by the app's WebGL scene path at loop phase 0.18 (1.44 s of the 8 s cycle) on the Plasma Silk preset; exact settings in `app-cover-state.json`, provenance in `app-cover.json`, verified legible at 214 px thumbnail width.
- Verification: `npx tsc -p tsconfig.json --noEmit` clean; `npx vitest run src/app/gl` 15 passed; `npx vitest run src/app/gl src/app/app-schema.test.ts` 19 passed | 1 skipped; `node scripts/check-toolcraft-integrity.mjs` passed; the live app renders the 4800x2700 backing canvas at render scale 2. Percentile calibration: plasma 52/140/215, aurora 14/130/213, chrome 57/80/199, nebula 14/60/186, glass 53/122/232, hyperspace 20/68/189, 0% clipped whites.
- Risks: Risk: automated Playwright evidence needs a downloadable browser; the sandbox browser is software-rendered, so measured frame times (~450 ms at 960x540) reflect SwiftShader, not GPU performance.

## Evidence

- Source reviewed: `src/app/app-schema.ts`, `src/app/app-composition.tsx`, `src/app/gl/*`, `src/app/app-acceptance-data.ts`, `src/app/app-performance.ts`.
- Contract applied: runtime-shell-required, performance-coverage-levels, built-in-control-ownership, background-and-artifact-export.
- Cover evidence: `public/toolcraft/cover.png` rendered through `src/app/app-composition.tsx`'s scene path at the settings in `app-cover-state.json`; inspected at full size and at 214 px.

## Verification

Protected receipts own commands, selectors, measurements, and pass/fail evidence. Focused checks recorded here are the TypeScript project check, the Vitest product and framework suites, `validateProductAcceptanceCoverage()`, and the acceptance/performance gate tests.

## Risks

- Risk: Browser acceptance and performance measurements require a Playwright-capable environment; they are registered but not executed in this sandbox.
- None: no other known risk.
