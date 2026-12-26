import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { CropperWorkspacePage } from "../pages/CropperWorkspacePage";
import { HomePage } from "../pages/HomePage";
import { ReviewWorkspacePage } from "../pages/ReviewWorkspacePage";
import { SelectWorkspacePage } from "../pages/SelectWorkspacePage";

test.describe("Portrait Generation Flow", () => {
  test("accepts image drops across the picker and validates drops outside the file box", async ({
    page,
  }) => {
    await page.goto("/create/pathfinder-kingmaker/select");
    await new SelectWorkspacePage(page).expectLoaded();
    const header = page.getByRole("banner");
    const artwork = page.getByRole("region", { name: "Choose artwork" });
    const cue = page.getByText("Drop your image anywhere");
    const error = page.locator("#image-error");

    await header.evaluate((element) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(["image"], "portrait.png", { type: "image/png" }));
      element.dispatchEvent(new DragEvent("dragenter", { bubbles: true, dataTransfer }));
    });
    await expect(cue).toBeVisible();
    await header.dispatchEvent("dragleave");
    await expect(cue).toBeHidden();

    await header.drop({ data: { "text/uri-list": "https://example.com/image.png" } });
    await expect(error).toContainText("Save the linked image");
    await artwork.drop(
      { files: { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("notes") } },
      { position: { x: 4, y: 4 } },
    );
    await expect(error).toContainText("Unsupported file format");
    await expect(cue).toBeHidden();
    await header.drop({ files: "e2e/fixtures/test-image.png" });
    await expect(page).toHaveURL(/\/pathfinder-kingmaker\/large$/, { timeout: 15000 });
  });

  test("should generate and download a ZIP file for Baldur's Gate", async ({ page }) => {
    const home = new HomePage(page);
    const select = new SelectWorkspacePage(page);
    const cropper = new CropperWorkspacePage(page);
    const review = new ReviewWorkspacePage(page);

    await test.step("Navigate and select preset", async () => {
      await home.goto();
      await home.selectPreset("Baldur's Gate I");
    });

    await test.step("Upload image", async () => {
      await select.uploadTestImage();
    });

    await test.step("Crop variants", async () => {
      // Variant 1: Large
      await cropper.clickSaveAndNext();
      // Variant 2: Medium
      await cropper.clickSaveAndNext();
      // Variant 3: Small
      await cropper.clickSave();
    });

    await test.step("Review and download", async () => {
      await review.expectLoaded();
      const filename = await review.downloadAll();
      expect(filename).toBe("baldurs-gate-1-portraits.zip");
    });
  });

  test("keeps another preset's portraits out of review when navigating back", async ({ page }) => {
    const select = new SelectWorkspacePage(page);
    const cropper = new CropperWorkspacePage(page);
    const home = new HomePage(page);
    await page.goto("/create/pathfinder-kingmaker/select");
    await select.uploadTestImage();
    for (const step of ["medium", "small", "review"]) {
      await cropper.clickSaveAndNext();
      await expect(page).toHaveURL(new RegExp(`/pathfinder-kingmaker/${step}$`));
    }

    await page.locator('header a[href="/"]').first().click();
    await home.selectPreset("Tyranny");
    await select.expectLoaded();
    await page
      .getByRole("region", { name: "Choose artwork" })
      .drop({ files: "e2e/fixtures/test-image.png" }, { position: { x: 4, y: 4 } });
    await page.getByRole("alertdialog").drop({
      files: { name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) },
    });
    await page.getByRole("button", { name: "Discard and continue" }).click();
    await cropper.clickSaveAndNext();
    await expect(page).toHaveURL(/\/tyranny\/small$/);

    await page.evaluate(() => window.history.go(-4));
    await expect(page).toHaveURL(/\/pathfinder-kingmaker\/select$/);
    await expect(select.fileInput).toBeVisible();
  });

  test("shows a readable preview while downloading a TGA portrait", async ({ page }) => {
    const select = new SelectWorkspacePage(page);
    const cropper = new CropperWorkspacePage(page);
    const review = new ReviewWorkspacePage(page);
    await page.goto("/create/neverwinter-nights-2/select");
    await select.uploadTestImage();
    await expect(page).toHaveURL(/\/neverwinter-nights-2\/large$/, { timeout: 15000 });
    await cropper.clickSave();
    await review.expectLoaded();

    const dimensions = await review.previewImages
      .first()
      .evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      });
    expect(dimensions).toEqual([128, 128]);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /^Download Large$/i }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("custom.tga");
    const portrait = await readFile(await download.path());
    expect([portrait.readUInt16LE(12), portrait.readUInt16LE(14)]).toEqual(dimensions);
    expect(portrait[2]).toBe(2);
  });

  test("supports keyboard selection and rejects unreadable or oversized images", async ({
    page,
  }) => {
    const select = new SelectWorkspacePage(page);
    await page.goto("/create/pathfinder-kingmaker/select");
    await select.expectLoaded();
    await select.fileInput.focus();
    await expect(select.fileInput).toBeFocused();
    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"),
      select.fileInput.press("Enter"),
    ]);
    await picker.setFiles({
      name: "unreadable.png",
      mimeType: "image/png",
      buffer: Buffer.from("Unreadable image"),
    });
    const error = page.locator("#image-error");
    await expect(error).toContainText("This image could not be opened");
    await expect(page).toHaveURL(/\/select$/);

    const oversized = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 4097;
      canvas.height = 64;
      return canvas.toDataURL().split(",")[1];
    });
    await select.fileInput.setInputFiles({
      name: "oversized.png",
      mimeType: "image/png",
      buffer: Buffer.from(oversized, "base64"),
    });
    await expect(error).toContainText("4,096 pixels or less");
    await expect(page).toHaveURL(/\/select$/);

    await select.uploadTestImage();
    await expect(page).toHaveURL(/\/pathfinder-kingmaker\/large$/);
  });
});
