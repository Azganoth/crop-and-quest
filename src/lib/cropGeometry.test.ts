import { expect, it } from "vitest";
import { cropScale, normalizeRotation } from "./cropGeometry";

const target = { width: 692, height: 1024 };

it("keeps a twist continuous when two fingers cross the angle boundary", () => {
  expect(normalizeRotation(-358)).toBe(2);
  expect(normalizeRotation(358)).toBe(-2);
  expect(normalizeRotation(182.5)).toBe(-177.5);
  expect(normalizeRotation(-181)).toBe(179);
  expect(normalizeRotation(-180)).toBe(-180);
  expect(normalizeRotation(180)).toBe(180);
});

it("fits a rotated landscape crop to a shorter viewport without changing the source area", () => {
  const media = { naturalWidth: 1200, naturalHeight: 800, width: 864, height: 576 };
  const frame = { width: (743 * 692) / 1024, height: 743 };
  const scale = cropScale(media, frame, target, 90);
  expect(scale.base).toBeCloseTo(frame.width / 576);
  expect(scale.actualSize).toBeCloseTo(800 / 692);
});

it("calculates actual size from source dimensions before rounding crop pixels", () => {
  const media = { naturalWidth: 692, naturalHeight: 1024, width: 346, height: 512 };
  const frame = { width: 346, height: 512 };
  expect(cropScale(media, frame, target, 0).actualSize).toBe(1);
  expect(
    cropScale({ ...media, naturalWidth: 1800, naturalHeight: 2500 }, frame, target, 0).actualSize,
  ).toBe(2500 / 1024);
});
