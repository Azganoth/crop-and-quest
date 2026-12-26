import { create } from "zustand";

export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropState {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
  croppedBlobUrl?: string;
  previewUrl?: string;
  croppedAreaPixels?: CropArea;
}

export type CropStateMap = Record<string, CropState>;

export interface PortraitSession {
  presetId: string;
  imageFile: File | null;
  imageUrl: string | null;
  crops: Partial<CropStateMap>;

  startSession: (presetId: string, imageFile: File, imageUrl: string) => void;
  setCrop: (variantKey: string, crop: CropState) => void;
  clearSession: () => void;
}

const releaseCrop = (crop: CropState | undefined) => {
  if (crop?.croppedBlobUrl) URL.revokeObjectURL(crop.croppedBlobUrl);
  if (crop?.previewUrl) URL.revokeObjectURL(crop.previewUrl);
};

const releaseSession = ({ imageUrl, crops }: PortraitSession) => {
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  Object.values(crops).forEach(releaseCrop);
};

export const usePortraitStore = create<PortraitSession>((set, get) => ({
  presetId: "",
  imageFile: null,
  imageUrl: null,
  crops: {},

  startSession: (presetId, imageFile, imageUrl) => {
    releaseSession(get());
    set({ presetId, imageFile, imageUrl, crops: {} });
  },

  setCrop: (variantKey, crop) =>
    set((state) => {
      releaseCrop(state.crops[variantKey]);
      return {
        crops: {
          ...state.crops,
          [variantKey]: crop,
        },
      };
    }),

  clearSession: () => {
    releaseSession(get());
    set({
      presetId: "",
      imageFile: null,
      imageUrl: null,
      crops: {},
    });
  },
}));
