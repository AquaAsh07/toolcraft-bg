import { expect, test } from "./toolcraft-product-test";
import { createToolcraftBrowserProofSession } from "./browser-proof-session";
import { expectToolcraftImageExportArtifact } from "./browser-media-export-evidence";
import { expectToolcraftInfinityCanvasImageExportEvidence } from "./browser-infinity-canvas-evidence";
import { downloadImage, inspectImage, openChromaflow, setChoice } from "./chromaflow-test-helpers";

const artboard = { height: 1350, width: 2400 } as const;
const backdrop = [8, 8, 15, 255] as const;

test("browser: chromaflow infinity export matches scene bounds", async ({ page }) => {
  await openChromaflow(page);
  await setChoice(page, "export.image.resolution", "2K");
  const finite = (await inspectImage(page, await downloadImage(page))).inspection;
  await page.getByRole("switch", { name: "Infinity canvas", exact: true }).check();
  const infinite = (await inspectImage(page, await downloadImage(page))).inspection;
  await expectToolcraftInfinityCanvasImageExportEvidence(
    { finite, infinite },
    {
      expectedFiniteSize: { height: 2048, width: 3641 },
      expectedInfiniteSize: { height: 2048, width: 3641 },
      requirementId: "gl.infinity-export",
      target: "actions.output",
    },
  );
});

test("browser: chromaflow image export has selected pixels", async ({ page }) => {
  await openChromaflow(page);
  const session = await createToolcraftBrowserProofSession(page);
  for (const [format, resolution, edge] of [
    ["PNG", "2K", 2048],
    ["JPG", "4K", 4096],
    ["PNG", "8K", 8192],
  ] as const) {
    await setChoice(page, "export.image.format", format);
    await setChoice(page, "export.image.resolution", resolution);
    await expect(page.getByRole("button", { name: `Export ${format}`, exact: true })).toBeVisible();
    const height = Math.round(edge * (artboard.height / artboard.width));
    await expectToolcraftImageExportArtifact(
      session.targetAction("actions.output", () => downloadImage(page)),
      {
        backgroundRgba: backdrop,
        expectedBounds: { height: 1, width: 1, x: 0, y: 0 },
        expectedHeight: height,
        expectedMediaType: format === "PNG" ? "image/png" : "image/jpeg",
        expectedPixels: [{ rgba: backdrop, xRatio: 0.02, yRatio: 0.02 }],
        expectedWidth: edge,
        page,
        requirementId: "export.image.artifact",
      },
    );
  }
  await page.getByRole("button", { name: "Reset Image Export section", exact: true }).click();
  await expect(page.getByRole("button", { name: "Export PNG", exact: true })).toBeVisible();
});
