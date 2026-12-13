import { expect, test, type Page } from "./toolcraft-product-test";
import { createToolcraftBrowserProofSession } from "./browser-proof-session";
import { expectToolcraftProductObservableToChange } from "./product-observable-helpers";
import { expectToolcraftDiscreteSliderMarkers } from "./performance-control-layout-helpers";
import { expectToolcraftCanvasRenderScaleEvidence } from "./browser-render-scale-evidence";
import {
  observeInfinityCanvas,
  expectToolcraftInfinityCanvasModeEvidence,
} from "./browser-infinity-canvas-evidence";
import { GL_PRESETS } from "../src/app/gl/presets";
import {
  chromaflowSelector,
  dragSlider,
  field,
  observeFrame,
  openChromaflow,
  setNumber,
} from "./chromaflow-test-helpers";

const canvasSize = { height: 1350, width: 2400 } as const;

async function openProof(page: Page) {
  await openChromaflow(page);
  const session = await createToolcraftBrowserProofSession(page);
  return { observation: observeFrame(session), session };
}

test("browser: chromaflow presets reshape the generated background", async ({ page }) => {
  await openChromaflow(page);
  await setNumber(page, "canvas.renderScale", 1);
  const canvas = page.locator(chromaflowSelector);
  let previous = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  for (const preset of GL_PRESETS) {
    await page.getByRole("button", { name: preset.name, exact: true }).click();
    await expect
      .poll(async () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL()))
      .not.toBe(previous);
    previous = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  }
});

test("browser: chromaflow accent and backdrop recolor the field", async ({ page }) => {
  const { observation, session } = await openProof(page);
  await expectToolcraftProductObservableToChange(
    session,
    session.controlAction("gl.colors", async () => {
      const input = page.getByRole("textbox", { name: /Accent hex$/ });
      await input.fill("#22D3EE");
      await input.press("Enter");
    }),
    { requirementId: "gl.colors", selector: chromaflowSelector },
  );
  await expectToolcraftProductObservableToChange(
    session,
    session.controlAction("gl.base", async () => {
      const input = page.getByRole("textbox", { name: /Backdrop hex$/ });
      await input.fill("#1A1038");
      await input.press("Enter");
    }),
    { requirementId: "gl.base", selector: chromaflowSelector },
  );
  void observation;
});

test("browser: chromaflow palette sliders respond live", async ({ page }) => {
  const { session } = await openProof(page);
  await expectToolcraftProductObservableToChange(
    session,
    session.controlAction("gl.saturation", () => dragSlider(page, "gl.saturation")),
    { requirementId: "gl.saturation", selector: chromaflowSelector },
  );
  await expectToolcraftProductObservableToChange(
    session,
    session.controlAction("gl.lightness", () => dragSlider(page, "gl.lightness")),
    { requirementId: "gl.lightness", selector: chromaflowSelector },
  );
});

test("browser: chromaflow hue shift rotates the palette", async ({ page }) => {
  const { session } = await openProof(page);
  await expectToolcraftProductObservableToChange(
    session,
    session.controlAction("gl.hue", () => dragSlider(page, "gl.hue")),
    { requirementId: "gl.hue", selector: chromaflowSelector },
  );
});

test("browser: chromaflow shape sliders reshape the field", async ({ page }) => {
  const { session } = await openProof(page);
  for (const target of ["gl.scale", "gl.flow", "gl.warp", "gl.distortion", "gl.softness"]) {
    await expectToolcraftProductObservableToChange(
      session,
      session.controlAction(target, () => dragSlider(page, target)),
      { requirementId: target, selector: chromaflowSelector },
    );
  }
});

test("browser: chromaflow finish toggles change the composite", async ({ page }) => {
  const { session } = await openProof(page);
  for (const target of [
    "gl.bloomEnabled",
    "gl.grainEnabled",
    "gl.ringsEnabled",
    "gl.vignetteEnabled",
  ]) {
    await expectToolcraftProductObservableToChange(
      session,
      session.controlAction(target, async () => {
        const toggle = field(page, target).getByRole("switch");
        const checked = await toggle.isChecked();
        await (checked ? toggle.uncheck() : toggle.check());
      }),
      { requirementId: target, selector: chromaflowSelector },
    );
  }
});

test("browser: chromaflow finish sliders adjust the composite", async ({ page }) => {
  const { session } = await openProof(page);
  for (const target of ["gl.bloom", "gl.grain", "gl.rays", "gl.vignette"]) {
    await expectToolcraftProductObservableToChange(
      session,
      session.controlAction(target, () => dragSlider(page, target)),
      { requirementId: target, selector: chromaflowSelector },
    );
  }
});

test("browser: chromaflow motion controls retime the loop", async ({ page }) => {
  const { session } = await openProof(page);
  for (const target of ["gl.speed", "gl.cycleSeconds"]) {
    await expectToolcraftProductObservableToChange(
      session,
      session.controlAction(target, () => dragSlider(page, target)),
      { requirementId: target, selector: chromaflowSelector },
    );
  }
});

test("browser: chromaflow selected backing survives interaction", async ({ page }) => {
  await openChromaflow(page);
  const session = await createToolcraftBrowserProofSession(page);
  await expectToolcraftProductObservableToChange(
    session,
    session.controlAction("canvas.renderScale", async () => setNumber(page, "canvas.renderScale", 1)),
    { requirementId: "gl.backing", selector: chromaflowSelector },
  );
  await setNumber(page, "canvas.renderScale", 2);
  await expectToolcraftDiscreteSliderMarkers(page, "canvas.renderScale", "gl.backing");
  const slider = field(page, "gl.grain").getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  await expectToolcraftCanvasRenderScaleEvidence(page, {
    canvasSelector: chromaflowSelector,
    requirementId: "gl.backing",
    selectedScale: 2,
    stateTransitions: [
      {
        run: async () => {
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down();
          await page.mouse.move(box.x + box.width / 2 + 36, box.y + box.height / 2, { steps: 4 });
        },
        state: "interaction",
      },
      {
        run: async () => {
          await page.mouse.up();
          const scrubber = page.getByRole("slider", { name: "Playback position" });
          await scrubber.press("Home");
          await page.getByRole("button", { name: "Play playback" }).click();
          await expect(page.getByRole("button", { name: "Pause playback" })).toBeVisible();
        },
        state: "playback",
      },
      {
        run: async () => {
          await page.getByRole("button", { name: "Pause playback" }).click();
          await expect(page.getByRole("button", { name: "Play playback" })).toBeVisible();
        },
        state: "steady",
      },
    ],
    target: "canvas.renderScale",
  });
});

async function toggleWithContinuity(page: Page, action: () => Promise<void>) {
  const host = await page.locator("[data-toolcraft-product-scene]").elementHandle();
  const output = await page.locator(chromaflowSelector).elementHandle();
  await action();
  return {
    productHostPreserved: await host!.evaluate(
      (element) => element === document.querySelector("[data-toolcraft-product-scene]"),
    ),
    productOutputPreserved: await output!.evaluate(
      (element) => element === document.querySelector(chromaflowSelector),
    ),
  };
}

test("browser: chromaflow infinity preserves the live surface", async ({ page }) => {
  await openChromaflow(page);
  const infinity = page.getByRole("switch", { name: "Infinity canvas", exact: true });
  const before = await observeInfinityCanvas(page);
  const beforeToEnabled = await toggleWithContinuity(page, () => infinity.check());
  const enabled = await observeInfinityCanvas(page);
  const viewport = await page.getByRole("application", { name: "Canvas viewport" }).boundingBox();
  if (!viewport) throw new Error("Missing canvas viewport.");
  await page.mouse.move(viewport.x + 90, viewport.y + 90);
  await page.keyboard.down("Space");
  await page.mouse.down();
  await page.mouse.move(viewport.x + 130, viewport.y + 115, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  const afterPan = await observeInfinityCanvas(page);
  await expect(page.locator('[data-slot="toolcraft-runtime-app"]')).toHaveAttribute(
    "data-toolcraft-persistence-status",
    "success",
  );
  await page.reload();
  await page.locator(chromaflowSelector).waitFor({ state: "visible" });
  const afterReload = await observeInfinityCanvas(page);
  const afterReloadToRestored = await toggleWithContinuity(page, () => infinity.uncheck());
  const restored = await observeInfinityCanvas(page);
  const restoredToUndone = await toggleWithContinuity(page, () =>
    page.getByRole("button", { name: "Undo", exact: true }).click(),
  );
  const undone = await observeInfinityCanvas(page);
  const undoneToRedone = await toggleWithContinuity(page, () =>
    page.getByRole("button", { name: "Redo", exact: true }).click(),
  );
  const redone = await observeInfinityCanvas(page);
  await expectToolcraftInfinityCanvasModeEvidence(
    { afterPan, afterReload, before, enabled, redone, restored, undone },
    { afterReloadToRestored, beforeToEnabled, restoredToUndone, undoneToRedone },
    {
      expectedFiniteSize: canvasSize,
      expectedSceneRect: {
        height: canvasSize.height,
        width: canvasSize.width,
        x: -canvasSize.width / 2,
        y: -canvasSize.height / 2,
      },
      requirementId: "gl.infinity",
      target: "canvas.infinity",
    },
  );
});
