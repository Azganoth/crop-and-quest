import { expect, type Locator, type Page } from "@playwright/test";

export class SelectWorkspacePage {
  readonly page: Page;
  readonly heading: Locator;
  readonly fileInput: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: /Prepare a portrait/i });
    this.fileInput = page.locator("#file-upload");
  }

  async expectLoaded() {
    // In dev mode, Next.js might take >5s to compile the page on first visit
    await expect(this.heading).toBeVisible({ timeout: 15000 });
    await expect(this.fileInput).toBeEnabled();
  }

  async uploadTestImage(width = 960, height = 1200) {
    await this.expectLoaded();
    const data = await this.page.evaluate(
      ([width, height]) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d")!;
        const gradient = context.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, "#234b80");
        gradient.addColorStop(1, "#61b397");
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);
        context.fillStyle = "#f29149";
        context.fillRect(width * 0.375, height * 0.35, width * 0.25, height * 0.3);
        return canvas.toDataURL().split(",")[1];
      },
      [width, height],
    );
    await this.fileInput.setInputFiles({
      name: "portrait.png",
      mimeType: "image/png",
      buffer: Buffer.from(data, "base64"),
    });
  }
}
