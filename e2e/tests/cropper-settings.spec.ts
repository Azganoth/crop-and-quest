import { expect, test } from "@playwright/test";
import { CropperWorkspacePage } from "../pages/CropperWorkspacePage";
import { HomePage } from "../pages/HomePage";
import { SelectWorkspacePage } from "../pages/SelectWorkspacePage";

test.describe("Cropper Interactivity", () => {
  test("should allow interacting with zoom controls", async ({ page }) => {
    const home = new HomePage(page);
    const select = new SelectWorkspacePage(page);
    const cropper = new CropperWorkspacePage(page);

    await test.step("Navigate and upload image", async () => {
      await home.goto();
      await home.selectPreset("Baldur's Gate I");
      await select.uploadTestImage();
    });

    await test.step("Verify initial zoom state", async () => {
      await cropper.expectZoomVisible();
      await cropper.expectZoomValue("100");
    });

    await test.step("Interact with zoom control", async () => {
      await cropper.setZoom("150");
      await cropper.expectZoomValue("150");
    });

    await test.step("Restore the saved crop after returning from the next variant", async () => {
      const rotation = page
        .locator('fieldset:has(legend:has-text("Rotation"))')
        .getByRole("spinbutton");
      await rotation.fill("15");
      await cropper.clickSaveAndNext();
      await expect(page).toHaveURL(/\/medium$/);
      await page.getByRole("link", { name: "Go back" }).click();
      await expect(page).toHaveURL(/\/large$/);
      await cropper.expectZoomValue("150");
      await expect(rotation).toHaveValue("15");
    });

    await test.step("Reset zoom", async () => {
      await cropper.resetZoom();
      await cropper.expectZoomValue("100");
    });
  });

  test("waits for updated crop coordinates after resizing", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto("/create/baldurs-gate-1/select");
    const select = new SelectWorkspacePage(page);
    const cropper = new CropperWorkspacePage(page);
    await select.expectLoaded();
    const image = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      // After rotation and resizing, 1:1 must remain within the zoom range.
      canvas.width = 1250;
      canvas.height = 500;
      return canvas.toDataURL().split(",")[1];
    });
    await select.fileInput.setInputFiles({
      name: "landscape.png",
      mimeType: "image/png",
      buffer: Buffer.from(image, "base64"),
    });

    await expect(page).toHaveURL(/\/large$/);
    await page
      .locator(".reactEasyCrop_Image")
      .evaluate((element: HTMLImageElement) => element.decode());
    const rotation = page
      .locator('fieldset:has(legend:has-text("Rotation"))')
      .getByRole("spinbutton");
    await rotation.fill("90");
    await rotation.blur();
    await expect(cropper.saveBtn).toBeEnabled();
    const actualSizeZoom = page.getByRole("button", { name: "1:1", exact: true });
    const cropArea = page.locator(".reactEasyCrop_CropArea");
    const widthBeforeResize = await cropArea.evaluate((element) => element.clientWidth);
    const controlsWaitedForCrop = await page.evaluate(
      async ({ container, saveButton, zoomButton }) => {
        // Let the cropper receive its initial ResizeObserver notification.
        await new Promise<void>((resolve) => {
          const initialSizeObserver = new ResizeObserver(() => {
            initialSizeObserver.disconnect();
            resolve();
          });
          initialSizeObserver.observe(container);
        });
        return new Promise<boolean>((resolve) => {
          const observer = new MutationObserver(() => {
            if (saveButton.hasAttribute("disabled") && zoomButton.hasAttribute("disabled")) {
              clearTimeout(deadline);
              observer.disconnect();
              resolve(true);
            }
          });
          const deadline = setTimeout(() => {
            observer.disconnect();
            resolve(false);
          }, 2000);
          observer.observe(saveButton, { attributeFilter: ["disabled"] });
          observer.observe(zoomButton, { attributeFilter: ["disabled"] });
          container.style.width = "400px";
          container.style.height = "160px";
        });
      },
      {
        container: await page.locator(".reactEasyCrop_Container").elementHandle(),
        saveButton: await cropper.saveBtn.elementHandle(),
        zoomButton: await actualSizeZoom.elementHandle(),
      },
    );
    await expect
      .poll(() => cropArea.evaluate((element) => element.clientWidth))
      .not.toBe(widthBeforeResize);
    expect(controlsWaitedForCrop).toBe(true);
    await expect(actualSizeZoom).toBeEnabled();
    await cropper.clickSaveAndNext();
    await expect(page).toHaveURL(/\/medium$/);
  });
});
