import {
  defineToolcraft,
  imageExportModule,
  timelineModule,
  type ToolcraftControlSchema,
} from "@/toolcraft/runtime";

import appDefaults from "./app-defaults.json" with { type: "json" };
import { appIdentity } from "./app-identity";
import { GL_PRESETS, GL_PRESET_PICKER_ITEMS } from "./gl/presets";

const always = { mode: "always" } as const;

const responsiveness = (reason: string) => ({
  performanceReason: reason,
  performanceRole: "responsiveness" as const,
});

const slider = (
  target: string,
  label: string,
  defaultValue: number,
  min: number,
  max: number,
  step: number,
  unit?: string,
): ToolcraftControlSchema =>
  ({
    applicability: always,
    defaultValue,
    label,
    max,
    min,
    step,
    target,
    type: "slider",
    ...(unit === undefined ? {} : { unit }),
    ...responsiveness("Redraws the live GPU frame while the slider is dragged."),
    sliderValueKind: step === 1 && unit === undefined ? "discrete" : "continuous",
  }) as ToolcraftControlSchema;

const toggle = (
  target: string,
  label: string,
  defaultValue: boolean,
  description?: string,
): ToolcraftControlSchema =>
  ({
    applicability: always,
    defaultValue,
    label,
    target,
    type: "switch",
    ...(description === undefined ? {} : { description }),
    ...responsiveness("Adds or removes one compositing pass on the next frame."),
  }) as ToolcraftControlSchema;

const firstPreset = GL_PRESETS[0]!;

export const appSchema = defineToolcraft({
  defaults: appDefaults,
  base: {
    canvas: {
      draggable: true,
      enabled: true,
      renderScale: true,
      size: { height: 1350, unit: "px", width: 2400 },
      sizing: { mode: "editable-output" },
      upload: false,
    },
    identity: appIdentity,
    panels: {
      controls: {
        sections: [
          {
            controls: {
              preset: {
                applicability: always,
                defaultValue: firstPreset.id,
                items: GL_PRESET_PICKER_ITEMS,
                keyframeable: false,
                label: false,
                ...responsiveness(
                  "A preset replaces the palette and the full shader parameter set in one interaction.",
                ),
                target: "gl.preset",
                type: "imagePicker",
              } as ToolcraftControlSchema,
            },
            id: "gl.preset",
            title: "Preset",
          },
          {
            controls: {
              accent: {
                applicability: always,
                defaultValue: firstPreset.accents[0]!,
                label: "Accent",
                ...responsiveness("Resamples the first accent color used by the shader palette."),
                semanticGroup: "accent",
                target: "gl.colors",
                type: "color",
              } as ToolcraftControlSchema,
              backdrop: {
                applicability: always,
                defaultValue: firstPreset.base,
                label: "Backdrop",
                ...responsiveness("Changes the base tone mixed into every preset."),
                semanticGroup: "backdrop",
                target: "gl.base",
                type: "color",
              } as ToolcraftControlSchema,
              hueShift: {
                applicability: always,
                defaultValue: 0,
                label: "Hue",
                max: 180,
                min: -180,
                step: 1,
                target: "gl.hue",
                type: "slider",
                unit: "°",
                ...responsiveness("Rotates every palette accent around the hue wheel."),
                sliderValueKind: "continuous",
              } as ToolcraftControlSchema,
              saturation: slider("gl.saturation", "Chroma", 100, 0, 180, 1, "%"),
              lightness: slider("gl.lightness", "Lightness", 0, -50, 50, 1, "%"),
            },
            id: "gl.palette",
            title: "Palette",
          },
          {
            controls: {
              scale: {
                ...(slider(
                  "gl.scale",
                  "Field scale",
                  firstPreset.values.scale,
                  20,
                  260,
                  1,
                  "%",
                ) as Record<string, unknown>),
                performanceReason:
                  "Widens the procedural field domain on every live shader evaluation.",
                performanceRole: "workload",
              } as ToolcraftControlSchema,
              flow: slider("gl.flow", "Flow", firstPreset.values.flow, 0, 100, 1, "%"),
              warp: slider("gl.warp", "Warp", firstPreset.values.warp, 0, 100, 1, "%"),
              distortion: slider(
                "gl.distortion",
                "Distortion",
                firstPreset.values.distortion,
                0,
                100,
                1,
                "%",
              ),
              softness: slider(
                "gl.softness",
                "Softness",
                firstPreset.values.softness,
                0,
                100,
                1,
                "%",
              ),
            },
            id: "gl.shape",
            title: "Shape",
          },
          {
            controls: {
              bloomEnabled: toggle(
                "gl.bloomEnabled",
                "Bloom",
                true,
                "Adds the blurred bright-pass glow on top of the scene.",
              ),
              bloom: slider("gl.bloom", "Bloom", firstPreset.values.bloom, 0, 100, 1, "%"),
              grainEnabled: toggle("gl.grainEnabled", "Grain", true, "Film-grain overlay for print-grade texture."),
              grain: slider("gl.grain", "Grain", firstPreset.values.grain, 0, 40, 1, "%"),
              ringsEnabled: toggle(
                "gl.ringsEnabled",
                "Rings",
                true,
                "Concentric energy rings radiating from the centre.",
              ),
              rays: slider("gl.rays", "Rings", firstPreset.values.rays, 0, 100, 1, "%"),
              vignetteEnabled: toggle("gl.vignetteEnabled", "Vignette", true),
              vignette: slider("gl.vignette", "Vignette", firstPreset.values.vignette, 0, 100, 1, "%"),
            },
            id: "gl.finish",
            title: "Light & Finish",
          },
          {
            controls: {
              speed: slider("gl.speed", "Speed", firstPreset.values.speed, 10, 300, 1, "%"),
              cycleSeconds: slider("gl.cycleSeconds", "Cycle", 8, 2, 20, 1, "s"),
            },
            id: "gl.motion",
            title: "Motion",
          },
          {
            controls: {
              includeBackground: toggle(
                "export.includeBackground",
                "Include",
                true,
                "Controls live preview and image-export fill; video always keeps it.",
              ),
              background: {
                applicability: always,
                defaultValue: "#08080F",
                label: false,
                ...responsiveness("Runtime background fill changes preview and exported pixels."),
                target: "appearance.background",
                type: "color",
              } as ToolcraftControlSchema,
            },
            id: "gl.background",
            layoutGroups: [{ columns: 2, controls: ["includeBackground", "background"], layout: "inline" }],
            title: "Background",
          },
        ],
        title: "Chromaflow",
      },
    },
    settingsTransfer: { enabled: "auto", fileName: "chromaflow-gl-settings" },
    toolbar: { history: true, radar: true, theme: true, zoom: true },
  },
  modules: [timelineModule({ defaultDurationSeconds: 8, mode: "playback" }), imageExportModule()],
});
