import { expect, test, type Page } from "./toolcraft-product-test";
import { createToolcraftBrowserProofSession } from "./browser-proof-session";
import {
  expectToolcraftTimelineDuration,
  expectToolcraftTimelineLoop,
  expectToolcraftTimelinePauseResume,
  expectToolcraftTimelineRenderedFrame,
  expectToolcraftTimelineScrub,
  type ToolcraftTimelineLoopCycleProof,
  type ToolcraftTimelineLoopProof,
} from "./browser-timeline-evidence-helpers";
import {
  chromaflowSelector,
  observeFrame,
  openChromaflow,
  setNumber,
  setTimelineFrame,
  setTimelineLoop,
} from "./chromaflow-test-helpers";

async function setTimelineRatio(page: Page, ratio: number): Promise<void> {
  const scrubber = page.getByRole("slider", { name: "Playback position" });
  const box = await scrubber.boundingBox();
  if (!box) throw new Error("Timeline scrubber is unavailable.");
  await page.mouse.click(box.x + box.width * ratio, box.y + box.height / 2);
}

async function editDuration(page: Page, durationSeconds: number): Promise<void> {
  await page.getByRole("button", { name: "Edit timeline duration" }).click();
  const editor = page.getByRole("textbox", { name: "timeline duration" });
  await editor.fill(String(durationSeconds));
  await editor.press("Enter");
}

async function collectLoopCycle(page: Page): Promise<ToolcraftTimelineLoopCycleProof> {
  const scrubber = page.getByRole("slider", { name: "Playback position" });
  const durationSeconds = Number(await scrubber.getAttribute("aria-valuemax"));
  await setTimelineLoop(page, true);
  await setTimelineFrame(page, "start");
  const canvas = page.locator(chromaflowSelector);
  const seamStartSignature = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await scrubber.press("End");
  const seamEndSignature = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await scrubber.press("Home");
  await page.getByRole("button", { name: "Play playback" }).click();
  const normalizedPhases: number[] = [];
  let wrapped = false;
  for (let sample = 0; sample < 48; sample += 1) {
    await page.waitForTimeout(80);
    const phase = Number(await scrubber.getAttribute("aria-valuenow")) / durationSeconds;
    const previous = normalizedPhases.at(-1);
    if (previous === undefined || Math.abs(phase - previous) > 0.001) {
      if (previous !== undefined && phase < previous) wrapped = true;
      normalizedPhases.push(phase);
    }
    if (wrapped && normalizedPhases.length >= 5) break;
  }
  await page.getByRole("button", { name: "Pause playback" }).click();
  expect(wrapped).toBe(true);
  return { durationSeconds, normalizedPhases, seamEndSignature, seamStartSignature };
}

test("browser: chromaflow timeline plays one seamless cycle", async ({ page }) => {
  await openChromaflow(page);
  const session = await createToolcraftBrowserProofSession(page);
  await setNumber(page, "canvas.renderScale", 1);
  const scrubber = page.getByRole("slider", { name: "Playback position" });
  await expect(scrubber).toHaveAttribute("aria-valuemax", "8");

  await setTimelineLoop(page, false);
  await setTimelineFrame(page, "start");
  const observation = observeFrame(session);
  const startFrame = await observation();
  const endFrame = await (async () => {
    await scrubber.press("End");
    return observation();
  })();
  expect(endFrame.outputSignature).not.toBe(startFrame.outputSignature);
  await scrubber.press("Home");

  await expectToolcraftTimelineRenderedFrame(
    observation,
    session.targetAction("timeline.playback", async (currentPage) => {
      await currentPage.getByRole("slider", { name: "Playback position" }).press("End");
    }),
    { currentTimeSeconds: 8, outputSignature: endFrame.outputSignature },
    { requirementId: "renderer.timeline" },
  );
  await expectToolcraftTimelineScrub(
    observation,
    session.targetAction("timeline.playback", async (currentPage) => {
      await currentPage.getByRole("slider", { name: "Playback position" }).press("Home");
    }),
    { currentTimeSeconds: 0, outputSignature: startFrame.outputSignature },
    { requirementId: "renderer.timeline" },
  );

  const initialLoop = await collectLoopCycle(page);
  await setTimelineLoop(page, false);
  await setTimelineRatio(page, 0.5);
  const durationObservation = session.observe((root) => {
    const element = root.querySelector<HTMLElement>('[role="slider"][aria-label="Playback position"]')!;
    const duration = Number(element.getAttribute("aria-valuemax"));
    return { renderedCycleDurationSeconds: duration, timelineDurationSeconds: duration };
  });
  await expectToolcraftTimelineDuration(
    durationObservation,
    session.targetAction("timeline.playback", (currentPage) => editDuration(currentPage, 4)),
    4,
    { requirementId: "renderer.timeline" },
  );
  await setTimelineRatio(page, 0.5);
  const resizedLoop = await collectLoopCycle(page);
  const loopProof: ToolcraftTimelineLoopProof = { initial: initialLoop, resized: resizedLoop };
  await page.evaluate((proof) => {
    (window as typeof window & { __chromaflowLoopProof?: ToolcraftTimelineLoopProof })
      .__chromaflowLoopProof = proof;
  }, loopProof);
  await expectToolcraftTimelineLoop(
    session.observe(
      () =>
        (window as typeof window & { __chromaflowLoopProof: ToolcraftTimelineLoopProof })
          .__chromaflowLoopProof,
    ),
    { requirementId: "renderer.timeline" },
  );

  await setTimelineFrame(page, "start");
  await page.getByRole("button", { name: "Play playback" }).click();
  await expect.poll(() => scrubber.getAttribute("aria-valuenow")).not.toBe("0");
  await expectToolcraftTimelinePauseResume(
    session.observe((root) => {
      const element = root.querySelector<HTMLElement>('[role="slider"][aria-label="Playback position"]')!;
      return {
        advanced: Number(element.getAttribute("aria-valuenow")) > 0,
        playing: root.querySelector('[aria-label="Pause playback"]') !== null,
      };
    }),
    session.targetAction("timeline.playback", async (currentPage) => {
      await currentPage.getByRole("button", { name: "Pause playback" }).click();
    }),
    session.targetAction("timeline.playback", async (currentPage) => {
      await currentPage.getByRole("button", { name: "Play playback" }).click();
    }),
    { requirementId: "renderer.timeline" },
  );
  await page.getByRole("button", { name: "Pause playback" }).click();
});
