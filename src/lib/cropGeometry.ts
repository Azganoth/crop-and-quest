import type { MediaSize, Size } from "react-easy-crop";

export function normalizeRotation(degrees: number) {
  const angle = degrees % 360;
  if (angle > 180) return angle - 360;
  if (angle < -180) return angle + 360;
  return angle;
}

export function rotatedSize({ width, height }: Size, rotation: number): Size {
  if (rotation % 180 === 0) return { width, height };
  if (rotation % 90 === 0) return { width: height, height: width };
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  return { width: width * cos + height * sin, height: width * sin + height * cos };
}

export function cropScale(media: MediaSize, frame: Size, target: Size, rotation: number) {
  const rendered = rotatedSize(media, rotation);
  const source = rotatedSize({ width: media.naturalWidth, height: media.naturalHeight }, rotation);
  const fit = (size: Size) => Math.min(size.width / target.width, size.height / target.height);

  // The cropper clips its frame to the viewport after rotation. Define 100% as
  // the largest crop in the rotated source so it means the same on every screen.
  const base = fit(frame) / fit(rendered);
  return {
    base: Number.isFinite(base) && base > 0 ? base : 1,
    actualSize: fit(source),
  };
}
