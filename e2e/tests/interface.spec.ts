import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import JSZip from "jszip";
import { SelectWorkspacePage } from "../pages/SelectWorkspacePage";

async function start(page: Page) {
  await page.goto("/create/pathfinder-kingmaker/select");
  await new SelectWorkspacePage(page).uploadTestImage();
  await expect(page.getByRole("button", { name: /^Save/ })).toBeEnabled();
}

async function finish(page: Page) {
  for (const step of ["medium", "small", "review"]) {
    await page.getByRole("button", { name: /^Save/ }).click();
    await expect(page).toHaveURL(new RegExp(`/${step}$`));
  }
  await expect(page.locator("article img")).toHaveCount(3);
}

async function readPortrait(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Large" }).click(),
  ]);
  return readFile(await download.path());
}

test("a short screen produces three nonempty, correctly framed PNGs", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await start(page);
  const frame = page.locator(".reactEasyCrop_Container");
  await expect(frame).toBeInViewport({ ratio: 0.99 });
  expect((await frame.boundingBox())!.height).toBeGreaterThan(160);
  await expect(page.getByRole("button", { name: /^Save/ })).toBeInViewport({ ratio: 0.99 });
  await finish(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Download ZIP/ }).click(),
  ]);
  const zip = await JSZip.loadAsync(await readFile(await download.path()));
  const files = zip.file(/\.png$/);
  expect(files).toHaveLength(3);
  for (const file of files) {
    const pixel = await page.evaluate(
      async (data) => {
        const img = new Image();
        img.src = "data:image/png;base64," + data;
        await img.decode();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, -Math.floor(img.width / 2), -Math.floor(img.height / 2));
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      },
      await file.async("base64"),
    );
    expect(pixel).toEqual([242, 145, 73, 255]);
  }
});

test("typing zoom, panning and rotating survive Edit after a viewport change", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await start(page);
  const zoom = page.getByLabel("Zoom percent");
  await zoom.selectText();
  await zoom.pressSequentially("150");
  await zoom.press("Enter");
  await expect(zoom).toHaveValue("150");
  await expect(page.getByRole("slider", { name: "Zoom" })).toHaveAttribute("aria-valuenow", "150");
  const angle = page.getByLabel("Rotation degrees");
  await angle.fill("15");
  await angle.blur();
  const area = page.getByTestId("cropper");
  await area.focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press("Shift+ArrowRight");
  const relativeLeft = () =>
    page.locator(".reactEasyCrop_Image").evaluate((image) => {
      const frame = document.querySelector(".reactEasyCrop_CropArea")!.getBoundingClientRect();
      const media = image.getBoundingClientRect();
      return (frame.x + frame.width / 2 - media.x) / media.width;
    });
  const originalLeft = await relativeLeft();
  expect(originalLeft).toBeLessThan(0.499);
  await finish(page);
  const name = page.getByLabel("Folder name");
  await name.fill("Marin");

  const initial = await readPortrait(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const edit = page.getByRole("link", { name: "Edit Large" });
  await edit.click();
  await expect(zoom).toHaveValue("150");
  await expect(angle).toHaveValue("15");
  await expect.poll(relativeLeft).toBeCloseTo(originalLeft, 3);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(name).toHaveValue("Marin");
  expect((await readPortrait(page)).equals(initial)).toBe(true);
  await edit.click();
  await zoom.fill("225");
  await zoom.blur();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(name).toHaveValue("Marin");
  expect((await readPortrait(page)).equals(initial)).toBe(true);
});

test("a rotated wide source keeps the full crop across Edit and a live resize", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/create/pathfinder-kingmaker/select");
  await new SelectWorkspacePage(page).uploadTestImage(1800, 900);
  const angle = page.getByLabel("Rotation degrees");
  await angle.fill("45");
  await angle.press("Enter");
  const area = page.getByTestId("cropper");
  await area.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowRight");
  const framing = () =>
    page.locator(".reactEasyCrop_Image").evaluate((image) => {
      const media = image.getBoundingClientRect();
      const frame = document.querySelector(".reactEasyCrop_CropArea")!.getBoundingClientRect();
      return [(frame.left - media.left) / media.width, frame.height / media.height];
    });
  const [left, height] = await framing();
  expect(height).toBeCloseTo(1, 3);
  expect(left).toBeLessThan(0.15);
  await finish(page);
  const original = await readPortrait(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  const edit = page.getByRole("link", { name: "Edit Large" });
  await edit.click();
  await expect(angle).toHaveValue("45");
  const checkFrame = async () => {
    await expect.poll(async () => (await framing())[1]).toBeCloseTo(height, 3);
    await expect.poll(async () => (await framing())[0]).toBeCloseTo(left, 3);
  };
  await checkFrame();
  await page.getByRole("button", { name: "Save changes" }).click();
  expect((await readPortrait(page)).equals(original)).toBe(true);
  await edit.click();
  await checkFrame();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".reactEasyCrop_Container")).toHaveCSS("width", "390px");
  await checkFrame();
  await page.getByRole("button", { name: "Save changes" }).click();
  expect((await readPortrait(page)).equals(original)).toBe(true);
});

test("actual size stays available at maximum zoom and saving locks editor navigation", async ({
  page,
}) => {
  await page.goto("/create/pathfinder-kingmaker/select");
  await new SelectWorkspacePage(page).uploadTestImage(692, 1024);
  await finish(page);
  await page.getByRole("link", { name: "Edit Large" }).click();
  const zoom = page.getByLabel("Zoom percent");
  await zoom.fill("1000");
  await zoom.press("Enter");
  await page.getByRole("button", { name: "1:1", exact: true }).click();
  await expect(zoom).toHaveValue("100");
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      document.addEventListener("resume-encode", () => encode.call(this, ...args), { once: true });
      document.body.dataset.encoding = "true";
    };
  });
  const cancel = page.getByRole("link", { name: "Cancel" });
  const back = page.getByRole("link", { name: "Go back" });
  await expect(cancel).toBeVisible();
  await expect(back).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-encoding", "true");
  await expect(page.locator('a[aria-label="Go back"]')).toHaveAttribute("inert", "");
  await expect(page.locator("nav a").filter({ hasText: "Cancel" })).toHaveAttribute("inert", "");
  await page.evaluate(() => document.dispatchEvent(new Event("resume-encode")));
  await expect(page.locator("article")).toHaveCount(3);
});

test("name errors block downloads and the same ZIP can be retried", async ({ page }) => {
  await start(page);
  await finish(page);
  const name = page.getByLabel("Folder name");
  const zip = page.getByRole("button", { name: /Download ZIP/ });
  await name.fill("bad/name");
  await expect(page.locator("#name-error")).toBeVisible();
  await expect(zip).toBeDisabled();
  await expect(page.getByRole("button", { name: "Download Large" })).toBeDisabled();
  await name.fill("Marin");
  await page.evaluate(() => {
    document.addEventListener("click", (event) => {
      const link = event.target;
      if (link instanceof HTMLAnchorElement && link.download) {
        event.preventDefault();
        document.body.dataset.urls = (document.body.dataset.urls ?? "") + link.href + " ";
      }
    });
  });
  await zip.click();
  await page.getByRole("button", { name: "Download ZIP again" }).click();
  const urls = await page.evaluate(() => document.body.dataset.urls?.trim().split(" "));
  expect(urls).toHaveLength(2);
  expect(urls?.[0]).toEqual(urls?.[1]);
  await name.fill("Nova");
  await zip.click();
  await expect(page.getByRole("button", { name: "Download ZIP again" })).toBeVisible();
  const next = await page.evaluate(() => document.body.dataset.urls?.trim().split(" "));
  expect(next?.[2]).not.toBe(urls?.[0]);
  await page.getByRole("button", { name: "Start over" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  const attempted = await dialog.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished));
    const cancel = element.querySelector<HTMLButtonElement>('[data-slot="alert-dialog-cancel"]')!;
    const confirm = element.querySelector<HTMLButtonElement>('[data-slot="alert-dialog-action"]')!;
    // A second activation while Radix animates the dismissed dialog must be ignored.
    let clicked = false;
    const observer = new MutationObserver(() => {
      if (element.isConnected && element.dataset.state === "closed") {
        clicked = true;
        confirm.click();
      }
    });
    observer.observe(element, { attributeFilter: ["data-state"] });
    cancel.click();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    observer.disconnect();
    return clicked;
  });
  expect(attempted).toBe(true);
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start over" })).toBeFocused();
  await expect(name).toHaveValue("Nova");
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Start over" }).click();
  await expect(page.locator("#file-upload")).toBeAttached();
});

test("the next game stays clickable on hover with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const top = page.locator('a[href="/create/pathfinder-kingmaker/select"]');
  const below = page.locator('a[href="/create/pillars-of-eternity-2/select"]');
  await below.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const target = (await below.boundingBox())!;
  await top.hover();
  expect(await top.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
  await expect(page).toHaveURL(/pillars-of-eternity-2\/select$/);
});

test("phone preset fields are usable and optional portraits can be recovered", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/custom/new");
  const preset = page.getByLabel("Preset Name");
  for (const field of [preset, page.getByLabel("Width (px)"), page.getByLabel("Filename Base")]) {
    expect((await field.boundingBox())!.width).toBeGreaterThan(150);
  }
  await preset.fill("My preset");
  await page.getByRole("button", { name: "Add Variant" }).click();
  const label = "Portrait" + "X".repeat(46);
  await page.getByLabel("Label", { exact: true }).last().fill(label);
  await page.getByLabel("Optional portrait").last().click();
  await page.getByRole("button", { name: "Save and Continue" }).click();
  await new SelectWorkspacePage(page).uploadTestImage();
  await page.getByRole("button", { name: /^Save/ }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Download ZIP (1)" })).toBeEnabled();
  const recover = page.getByRole("link", { name: "Crop " + label });
  await expect(recover).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await recover.click();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(recover).toBeFocused();
  await recover.click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator("article")).toHaveCount(2);
  await page.getByRole("link", { name: "Crop & Quest home" }).click();
  for (const action of [
    page.getByRole("link", { name: "Edit My preset" }),
    page.getByRole("button", { name: "Delete My preset" }),
  ]) {
    await expect(action).toBeVisible();
    await expect
      .poll(() => action.evaluate((el) => el.checkVisibility({ checkOpacity: true })))
      .toBe(true);
  }
});

test("a wrapped invalid-crop warning stays visible while the phone frame resizes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/custom/new");
  await page.getByLabel("Preset Name").fill("Narrow portrait");
  await page.getByLabel("Width (px)").fill("1");
  await page.getByLabel("Height (px)").fill("4096");
  await page.getByRole("button", { name: "Save and Continue" }).click();
  await new SelectWorkspacePage(page).uploadTestImage();
  const warning = page.getByRole("status").filter({ hasText: /crop is too small/ });
  await expect(warning).toBeVisible();
  const watch = await warning.evaluateHandle((element) => {
    let changed = false;
    const observer = new MutationObserver(() => {
      changed = true;
    });
    observer.observe(element, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      return changed || !element.isConnected;
    };
  });
  const frame = page.locator(".reactEasyCrop_Container");
  const height = (await frame.boundingBox())!.height;
  await page.setViewportSize({ width: 320, height: 720 });
  await expect.poll(async () => (await frame.boundingBox())!.height).toBeLessThan(height);
  const changed = await watch.evaluate(async (stop) => {
    // Observe through the cropper's 250 ms resize debounce.
    await new Promise((resolve) => setTimeout(resolve, 350));
    return stop();
  });
  expect(changed).toBe(false);
  await expect(page.getByRole("button", { name: "Save & review" })).toBeDisabled();
  await expect(warning).toBeInViewport();
  await expect(page.getByRole("button", { name: "1:1", exact: true })).toBeDisabled();
});
