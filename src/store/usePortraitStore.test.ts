import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePortraitStore, type CropState } from "./usePortraitStore";

const savedCrop: CropState = {
  x: 0,
  y: 0,
  zoom: 1,
  rotation: 0,
  croppedBlobUrl: "blob:download",
  previewUrl: "blob:preview",
};

describe("usePortraitStore", () => {
  beforeEach(() => {
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });

  it("sets the preset and its validated image together", () => {
    const file = new File(["image"], "test.png", { type: "image/png" });
    usePortraitStore.getState().startSession("test-preset", file, "blob:image");

    expect(usePortraitStore.getState()).toMatchObject({
      presetId: "test-preset",
      imageFile: file,
      imageUrl: "blob:image",
      crops: {},
    });
  });

  it("releases the previous image and both crop URLs when switching presets", () => {
    const file = new File(["image"], "test.png", { type: "image/png" });
    const store = usePortraitStore.getState();
    store.startSession("old-preset", file, "blob:old-image");
    store.setCrop("large", savedCrop);

    store.startSession("new-preset", file, "blob:new-image");

    expect(usePortraitStore.getState()).toMatchObject({
      presetId: "new-preset",
      imageUrl: "blob:new-image",
      crops: {},
    });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:old-image");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:download");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith("blob:new-image");
  });

  it("releases replaced crop files and clears the active session", () => {
    const file = new File(["image"], "test.png", { type: "image/png" });
    const store = usePortraitStore.getState();
    store.startSession("test-preset", file, "blob:image");
    store.setCrop("large", savedCrop);
    const updatedCrop = {
      ...savedCrop,
      croppedBlobUrl: "blob:new-download",
      previewUrl: "blob:new-preview",
    };
    store.setCrop("large", updatedCrop);

    expect(usePortraitStore.getState().crops.large).toEqual(updatedCrop);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:download");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");

    store.clearSession();

    expect(usePortraitStore.getState()).toMatchObject({
      presetId: "",
      imageFile: null,
      imageUrl: null,
      crops: {},
    });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:image");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:new-download");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:new-preview");
  });

  it("keeps the name when skipping a previously saved optional crop, then clears it on replacement", () => {
    const file = new File(["image"], "test.png", { type: "image/png" });
    const store = usePortraitStore.getState();
    store.startSession("preset", file, "blob:first");
    store.setPortraitName("Marin");
    store.setCrop("optional", savedCrop);
    store.removeCrop("optional");
    expect(usePortraitStore.getState()).toMatchObject({ portraitName: "Marin", crops: {} });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:download");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
    store.startSession("preset", file, "blob:replacement");
    expect(usePortraitStore.getState().portraitName).toBeNull();
  });
});
