import type { Preset } from "@/data/presets";
import type { CropState } from "@/store/usePortraitStore";
import JSZip from "jszip";
import { findDuplicateFilename, isValidFilename, resolveVariantFilename } from "./filenames";

export async function generatePresetZip(
  preset: Preset,
  crops: Record<string, CropState | undefined>,
  portraitName: string,
): Promise<Blob> {
  const entries = preset.variants.flatMap((variant) => {
    const cropUrl = crops[variant.key]?.croppedBlobUrl;
    if (!cropUrl) {
      if (!variant.optional) {
        throw new Error(`Missing required variant: ${variant.label}`);
      }
      return [];
    }

    const filename = resolveVariantFilename(variant, portraitName);
    if (!isValidFilename(filename)) {
      throw new Error(
        `The filename for "${variant.label}" is invalid. Edit the preset or change the portrait name.`,
      );
    }
    return [{ filename, cropUrl }];
  });

  const duplicate = findDuplicateFilename(entries.map(({ filename }) => filename));
  if (duplicate) {
    throw new Error(
      `More than one portrait would be named "${duplicate}". Give the variants different filenames in the preset.`,
    );
  }

  const folder = preset.exportConfig.wrapInFolder ? portraitName : null;
  if (folder !== null && !isValidFilename(folder)) {
    throw new Error("The portrait name cannot be used as a folder name. Choose a different name.");
  }

  const files = await Promise.all(
    entries.map(async ({ filename, cropUrl }) => {
      const response = await fetch(cropUrl);
      if (!response.ok) throw new Error(`Could not read "${filename}". Crop the variant again.`);
      return { filename, blob: await response.blob() };
    }),
  );

  const zip = new JSZip();
  for (const { filename, blob } of files) {
    zip.file(folder === null ? filename : `${folder}/${filename}`, blob);
  }

  try {
    return await zip.generateAsync({ type: "blob" });
  } catch (e) {
    console.error("ZIP Generation failed:", e);
    throw new Error(
      "OOM: Failed to generate ZIP. The files might be too large for browser memory. Please use the individual download buttons below.",
    );
  }
}

export function triggerDownload(blobOrUrl: Blob | string, filename: string) {
  const isBlob = typeof blobOrUrl !== "string";
  const url = isBlob ? URL.createObjectURL(blobOrUrl as Blob) : (blobOrUrl as string);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (isBlob) {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
