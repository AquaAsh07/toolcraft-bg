import { expect, type Download, type Page } from "@playwright/test";

import { createToolcraftBrowserProofSession } from "./browser-proof-session";
import { inspectToolcraftImageDownload } from "./image-artifact-inspection";
import type { ToolcraftBrowserProofSession } from "./browser-proof-session";

export const chromaflowSelector = "[data-chromaflow-canvas]";

export const field = (page: Page, target: string) =>
  page.locator(`[data-toolcraft-control-target="${target}"]`);

export async function openChromaflow(page: Page): Promise<void> {
  await page.goto("/");
  await page.locator(chromaflowSelector).waitFor({ state: "visible" });
  const pause = page.getByRole("button", { name: "Pause playback", exact: true });
  if (await pause.isVisible()) await pause.click();
  await page.waitForFunction(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("[data-chromaflow-canvas]");
    return (canvas?.width ?? 0) > 500;
  });
  await page.getByRole("button", { name: "Center canvas", exact: true }).click();
}

export async function setNumber(
  page: Page,
  target: string,
  value: number,
): Promise<void> {
  const control = field(page, target);
  const edit = control.getByRole("button", { name: /^Edit .* value$/ });
  const hasEditor = await edit.count();
  if (hasEditor) await edit.click();
  const input = hasEditor
    ? page.getByRole("textbox", { name: / value$/ }).filter({ visible: true }).first()
    : control.locator("input").filter({ visible: true }).first();
  await input.fill(String(value));
  await input.press("Enter");
}

export async function setChoice(page: Page, target: string, label: string): Promise<void> {
  await field(page, target).getByRole("combobox").click();
  await page.getByRole("option", { name: label, exact: true }).click();
}

export async function setHex(page: Page, name: string, value: string): Promise<void> {
  const input = page.getByRole("textbox", { name });
  await input.fill(value);
  await input.press("Enter");
}

export async function dragSlider(
  page: Page,
  target: string,
  during?: () => Promise<void>,
): Promise<void> {
  const slider = field(page, target).getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const rect = await slider.boundingBox();
  if (!rect) throw new Error(`Missing slider ${target}`);
  const before = await slider.getAttribute("aria-valuenow");
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  try {
    const min = Number(
      (await slider.getAttribute("min")) ?? (await slider.getAttribute("aria-valuemin")),
    );
    const max = Number(
      (await slider.getAttribute("max")) ?? (await slider.getAttribute("aria-valuemax")),
    );
    const direction = Number(before) > (min + max) / 2 ? -1 : 1;
    await page.mouse.move(rect.x + rect.width / 2 + direction * 55, rect.y + rect.height / 2, {
      steps: 7,
    });
    await expect(slider).not.toHaveAttribute("aria-valuenow", before!);
    await during?.();
  } finally {
    await page.mouse.up();
  }
}

export async function readFrameSignature(page: Page): Promise<string> {
  return page.locator(chromaflowSelector).evaluate((canvas: HTMLCanvasElement) => {
    const size = 64;
    const scratch = document.createElement("canvas");
    scratch.width = size;
    scratch.height = size;
    const context = scratch.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(canvas, 0, 0, size, size);
    const pixels = context.getImageData(0, 0, size, size).data;
    let hash = 2166136261;
    for (const value of pixels) hash = Math.imul(hash ^ value, 16777619);
    return (hash >>> 0).toString(16);
  });
}

export function observeFrame(session: ToolcraftBrowserProofSession) {
  return session.observe((root) => {
    const canvas = root.querySelector<HTMLCanvasElement>("[data-chromaflow-canvas]");
    if (!canvas) throw new Error("The Chromaflow canvas is missing.");
    const size = 64;
    const scratch = document.createElement("canvas");
    scratch.width = size;
    scratch.height = size;
    const context = scratch.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(canvas, 0, 0, size, size);
    const pixels = context.getImageData(0, 0, size, size).data;
    let hash = 2166136261;
    for (const value of pixels) hash = Math.imul(hash ^ value, 16777619);
    return { outputSignature: (hash >>> 0).toString(16) };
  });
}

export async function openProof(page: Page) {
  await openChromaflow(page);
  const session = await createToolcraftBrowserProofSession(page);
  return { observation: observeFrame(session), session };
}

export async function downloadImage(page: Page): Promise<Download> {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Export (PNG|JPG)$/ }).click();
  return pending;
}

export const inspectImage = (
  page: Page,
  download: Download,
  backgroundRgba: readonly [number, number, number, number] = [255, 255, 255, 255],
) => inspectToolcraftImageDownload({ backgroundRgba, download, page });

export async function setTimelineFrame(page: Page, frame: "start" | "end"): Promise<void> {
  const scrubber = page.getByRole("slider", { name: "Playback position" });
  await scrubber.press(frame === "start" ? "Home" : "End");
}

export async function setTimelineLoop(page: Page, enabled: boolean): Promise<void> {
  const toggle = page.getByRole("button", { name: enabled ? "Enable loop" : "Disable loop" });
  if (await toggle.isVisible()) await toggle.click();
}
