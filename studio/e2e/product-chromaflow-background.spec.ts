import { expect, test } from "./toolcraft-product-test";
import { createToolcraftBrowserProofSession } from "./browser-proof-session";
import { expectToolcraftProductObservableToChange } from "./product-observable-helpers";
import { expectToolcraftBackgroundOutputSemantics } from "./browser-background-output-evidence";
import {
  chromaflowSelector,
  downloadImage,
  field,
  inspectImage,
  openChromaflow,
  setChoice,
} from "./chromaflow-test-helpers";

test("browser: chromaflow background matches preview and artifact", async ({ page }) => {
  await openChromaflow(page);
  const session = await createToolcraftBrowserProofSession(page);
  await setChoice(page, "export.image.resolution", "2K");
  const includeBackground = field(page, "export.includeBackground");
  await includeBackground.getByRole("switch").check();
  await expectToolcraftProductObservableToChange(
    session,
    session.controlAction("appearance.background", async () => {
      const input = page.getByRole("textbox", { name: "Background color hex" });
      await input.fill("#12203A");
      await input.press("Enter");
    }),
    { requirementId: "background.color", selector: "[data-toolcraft-editable-canvas]" },
  );
  const observation = session.observe((root) => {
    const layer = root.querySelector<HTMLElement>("[data-toolcraft-finite-background-layer]");
    return {
      backgroundVisible: Boolean(layer),
      outputSignature: layer ? getComputedStyle(layer).backgroundColor : "transparent-foreground",
    };
  });
  await expectToolcraftBackgroundOutputSemantics(
    observation,
    session.controlAction("export.includeBackground", async (control) => {
      await control.getByRole("switch").uncheck();
    }),
    { backgroundVisible: false, outputSignature: "transparent-foreground" },
    session.targetAction("actions.output", () => downloadImage(page)),
    async (download) => {
      const image = await inspectImage(page, download, [0, 0, 0, 0]);
      expect(image.observation.nonBackgroundBounds).not.toBeNull();
      return {
        backgroundAlpha: image.observation.normalizedPixels[3],
        contentHash: image.inspection.decodedPixelHash,
      };
    },
    { requirementId: "background.include" },
  );
  await includeBackground.getByRole("switch").check();
  await expect(field(page, "appearance.background")).toBeVisible();
  await expect(page.locator(chromaflowSelector)).toBeVisible();
});
