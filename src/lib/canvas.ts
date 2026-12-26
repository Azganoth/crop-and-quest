import type { PortraitVariant } from "@/data/presets";
import type { CropArea } from "@/store/usePortraitStore";
import { rotatedSize } from "./cropGeometry";
import { encodeBMP, encodeTGA } from "./encoders";

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  const { promise, resolve, reject } = Promise.withResolvers<HTMLImageElement>();

  const image = new Image();

  image.addEventListener("load", () => resolve(image));
  image.addEventListener("error", (error) => reject(error));
  // Important for cross-origin if we ever load external images, though ours are local object URLs
  image.setAttribute("crossOrigin", "anonymous");

  image.src = url;

  return promise;
}

export function degreesToRadians(degreeValue: number): number {
  return (degreeValue * Math.PI) / 180;
}

interface RenderedPortrait {
  download: Blob;
  preview?: Blob;
}

const encodeCanvas = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.type === type) resolve(blob);
        else reject(new Error(`Could not encode a portrait as ${type}`));
      },
      type,
      quality,
    );
  });

export function isUsableCrop(area: CropArea) {
  return (
    [area.x, area.y, area.width, area.height].every(Number.isFinite) &&
    area.width > 0 &&
    area.height > 0
  );
}

export async function exportCroppedImage(
  imageSrc: string,
  pixelCrop: CropArea,
  rotation = 0,
  variantWidth: number,
  variantHeight: number,
  format: PortraitVariant["format"] = "png",
  quality = 1.0,
): Promise<RenderedPortrait> {
  if (!isUsableCrop(pixelCrop) || !Number.isFinite(rotation)) {
    throw new Error("The crop is empty. Adjust the image and try again.");
  }
  const image = await loadImageFromUrl(imageSrc);

  const { width: bBoxWidth, height: bBoxHeight } = rotatedSize(image, rotation);

  const interCanvas = document.createElement("canvas");
  interCanvas.width = bBoxWidth;
  interCanvas.height = bBoxHeight;
  const interCtx = interCanvas.getContext("2d");
  if (!interCtx) throw new Error("Failed to get intermediate canvas context");

  interCtx.translate(bBoxWidth / 2, bBoxHeight / 2);
  interCtx.rotate(degreesToRadians(rotation));
  interCtx.translate(-image.width / 2, -image.height / 2);
  interCtx.drawImage(image, 0, 0);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to get final canvas context");

  canvas.width = variantWidth;
  canvas.height = variantHeight;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.drawImage(
    interCanvas,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    variantWidth,
    variantHeight,
  );

  if (format === "bmp") {
    const imageData = ctx.getImageData(0, 0, variantWidth, variantHeight);
    return { download: encodeBMP(imageData) };
  }

  if (format === "tga") {
    const imageData = ctx.getImageData(0, 0, variantWidth, variantHeight);
    // The canvas provides a browser-readable preview of the same TGA crop.
    return { download: encodeTGA(imageData), preview: await encodeCanvas(canvas, "image/png") };
  }

  return { download: await encodeCanvas(canvas, `image/${format}`, quality) };
}
