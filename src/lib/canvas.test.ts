import { expect, it } from "vitest";
import { exportCroppedImage, isUsableCrop } from "./canvas";

it("rejects empty or non-finite geometry before drawing", async () => {
  const area = { x: 0, y: 0, width: 120, height: 240 };
  expect(isUsableCrop(area)).toBe(true);
  for (const invalid of [{ width: 0 }, { height: -1 }, { x: NaN }, { y: Infinity }]) {
    await expect(
      exportCroppedImage("blob:example", { ...area, ...invalid }, 0, 60, 120),
    ).rejects.toThrow("The crop is empty");
  }
});
