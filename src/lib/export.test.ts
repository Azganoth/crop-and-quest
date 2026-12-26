import type { PortraitVariant } from "@/data/presets";
import { createMockCustomPreset } from "@/test/factories";
import { describe, expect, it, vi } from "vitest";
import { generatePresetZip } from "./export";
import { resolveVariantFilename } from "./filenames";

describe("resolveVariantFilename", () => {
  it("replaces {name} with the provided portrait name", () => {
    const variant = {
      filename: "{name}_M",
      format: "png",
    } as PortraitVariant;

    expect(resolveVariantFilename(variant, "Garrus")).toBe("Garrus_M.png");
  });

  it("handles filenames without {name}", () => {
    const variant = {
      filename: "fixed_portrait",
      format: "webp",
    } as PortraitVariant;

    expect(resolveVariantFilename(variant, "Garrus")).toBe("fixed_portrait.webp");
  });

  it("handles multiple {name} tokens if they exist", () => {
    const variant = {
      filename: "{name}_portrait_{name}",
      format: "jpeg",
    } as PortraitVariant;

    expect(resolveVariantFilename(variant, "Hero")).toBe("Hero_portrait_{name}.jpeg");
    // Note: String.replace() only replaces the first occurrence by default.
    // This test ensures we document that known behavior.
  });
});

it("rejects filenames that collide in a case-insensitive ZIP destination before reading blobs", async () => {
  const sharedVariant = { width: 128, height: 128, format: "png" } as const;
  const preset = createMockCustomPreset({
    variants: [
      { ...sharedVariant, key: "first", label: "First", filename: "{name}" },
      { ...sharedVariant, key: "second", label: "Second", filename: "HERO" },
    ],
  });
  const crop = { x: 0, y: 0, rotation: 0, zoom: 1, croppedBlobUrl: "blob:portrait" };
  const fetch = vi.spyOn(globalThis, "fetch");

  await expect(generatePresetZip(preset, { first: crop, second: crop }, "Hero")).rejects.toThrow(
    'More than one portrait would be named "HERO.png"',
  );
  expect(fetch).not.toHaveBeenCalled();
});
