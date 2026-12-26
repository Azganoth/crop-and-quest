import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { CropperWorkspacePage } from "../pages/CropperWorkspacePage";
import { CustomPresetPage } from "../pages/CustomPresetPage";
import { HomePage } from "../pages/HomePage";
import { SelectWorkspacePage } from "../pages/SelectWorkspacePage";

test.describe("Custom Presets Flow", () => {
  test("should create, use, and delete a custom preset", async ({ page }) => {
    const home = new HomePage(page);
    const customForm = new CustomPresetPage(page);

    const presetName = "My Custom RPG";

    await test.step("Create custom preset", async () => {
      await home.goto();
      await home.clickCustomPreset();
      await customForm.fillForm({
        name: presetName,
        label: "Portrait",
        width: "200",
        height: "300",
      });
      await customForm.saveAndContinue();
    });

    await test.step("Verify preset appears on home page", async () => {
      await home.goto();
      const presetCard = await home.getPresetCard(presetName);
      await expect(presetCard).toBeVisible({ timeout: 10000 });
    });

    await test.step("Delete custom preset", async () => {
      await home.deleteCustomPreset(presetName);
      const presetCard = await home.getPresetCard(presetName);
      await expect(presetCard).toBeHidden({ timeout: 10000 });
    });
  });

  test("requires unique filenames and exports both variants after the conflict is fixed", async ({
    page,
  }) => {
    const custom = new CustomPresetPage(page);
    const select = new SelectWorkspacePage(page);
    const cropper = new CropperWorkspacePage(page);
    await page.goto("/custom/new");
    await page.getByRole("button", { name: "Add Variant" }).click();
    await expect(page.getByLabel("Filename Base")).toHaveCount(2);
    await expect(page.getByLabel("Filename Base").last()).toHaveValue("{name}_2");
    await page.getByLabel("Filename Base").last().fill("{name}");
    await custom.nameInput.fill("Two Portraits");
    await custom.saveButton.click();
    await expect(page.getByText("Give each variant a unique output filename.")).toBeVisible();

    await page.getByLabel("Filename Base").nth(1).fill("{name}_small");
    await custom.saveAndContinue();
    await select.uploadTestImage();
    await cropper.clickSaveAndNext();
    await expect(page).toHaveURL(/\/variant-1$/);
    await cropper.clickSave();
    await expect(page).toHaveURL(/\/review$/);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download ZIP/ }).click(),
    ]);
    const zip = await JSZip.loadAsync(await readFile(await download.path()), { checkCRC32: true });
    expect(Object.keys(zip.files).sort()).toEqual([
      "custom_portrait.png",
      "custom_portrait_small.png",
    ]);
  });
});

test("saved presets reload and a resumable session stays protected outside the editor", async ({
  page,
}) => {
  const form = new CustomPresetPage(page);
  await page.goto("/custom/new");
  await form.nameInput.fill("Mariner");
  await form.saveAndContinue();
  const home = page.getByRole("link", { name: "Crop & Quest home" });
  await home.click();
  const edit = page.getByRole("link", { name: "Edit Mariner" });
  await edit.click();
  await expect(form.nameInput).toHaveValue("Mariner");
  await page.reload();
  await expect(form.nameInput).toHaveValue("Mariner");
  await home.click();
  await page.getByRole("link", { name: /^Mariner/ }).click();
  const select = new SelectWorkspacePage(page);
  await select.uploadTestImage();
  await page.getByRole("button", { name: "Save & review" }).click();
  await expect(page.locator("article img")).toHaveCount(1);
  await home.click();
  const guarded = () =>
    page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
  await expect(edit).toBeVisible();
  expect(await guarded()).toBe(true);
  await edit.click();
  await form.nameInput.fill("Mariner updated");
  const saveChanges = page.getByRole("button", { name: "Save Changes" });
  await saveChanges.click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(saveChanges).toBeFocused();
  expect(await guarded()).toBe(true);
  await home.click();
  await page.getByRole("link", { name: /^Mariner/ }).click();
  await select.uploadTestImage();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(select.fileInput).toBeFocused();
  await page.getByRole("link", { name: "Review portraits" }).click();
  await expect(page.locator("article img")).toHaveCount(1);
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Start over" }).click();
  await select.expectLoaded();
  await expect.poll(guarded).toBe(false);
});
