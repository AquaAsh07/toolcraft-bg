import { describe, expect, it } from "vitest";

import { validateProductAcceptanceCoverage } from "./app-acceptance";
import { appAcceptance } from "./app-acceptance-data";
import { appPerformance } from "./app-performance";
import { appSchema } from "./app-schema";

describe("appSchema", () => {
  it("resolves a procedural shader product with runtime setup first", () => {
    expect(appSchema.canvas.enabled).toBe(true);
    expect(appSchema.canvas.sizing).toMatchObject({ mode: "editable-output" });
    expect(appSchema.canvas.renderScale).toMatchObject({ enabled: true });
    expect(appSchema.canvas.upload).toBe(false);
    expect(appSchema.panels.controls?.sections[1]?.title).toBe("Settings");
    expect(appSchema.panels.layers).toBeUndefined();
  });

  it("enables playback and image export without unsupported artifacts", () => {
    expect(appSchema.assembly.capabilities).toEqual(
      expect.arrayContaining(["timeline.playback", "timeline.panel", "controls.panel"]),
    );
    expect(
      appSchema.modulePlan.capabilities.map(({ capabilityId }) => capabilityId),
    ).toContain("artifact.image-export");
    expect(appSchema.panels.timeline).toMatchObject({
      defaultDurationSeconds: 8,
      mode: "playback",
    });
  });

  it("binds every product control to one acceptance row", () => {
    expect(validateProductAcceptanceCoverage()).toEqual([]);
    expect(appAcceptance.length).toBeGreaterThan(20);
  });

  it("declares renderer performance paths for the GPU pipeline", () => {
    expect(appPerformance.usesCustomRenderer).toBe(true);
    expect(appPerformance.rendererStrategy).toBe("webgl");
    expect(appPerformance.scenarios.length).toBeGreaterThan(0);
  });
});
