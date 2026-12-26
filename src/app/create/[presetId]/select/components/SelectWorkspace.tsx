"use client";

import { Panel } from "@/components/ui/Panel";
import { Preset } from "@/data/presets";
import { loadImageFromUrl } from "@/lib/canvas";
import { usePortraitStore } from "@/store/usePortraitStore";
import { ROUTES } from "@/lib/routes";
import { Image as ImageIcon, ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 4096;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];

interface SelectWorkspaceProps {
  preset: Preset;
}

export function SelectWorkspace({ preset }: SelectWorkspaceProps) {
  const router = useRouter();
  const pendingImageUrl = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCheckingImage, setIsCheckingImage] = useState(false);
  const [isOpeningEditor, startTransition] = useTransition();
  const startSession = usePortraitStore((state) => state.startSession);

  const discardPendingImage = useCallback(() => {
    if (pendingImageUrl.current) URL.revokeObjectURL(pendingImageUrl.current);
    pendingImageUrl.current = null;
  }, []);

  useEffect(() => discardPendingImage, [discardPendingImage]);

  const handleFile = async (file: File | undefined, dropError?: string) => {
    if (isOpeningEditor) return;
    discardPendingImage();
    setError(dropError ?? null);
    setIsCheckingImage(false);
    if (!file) return;

    if (file.size === 0) {
      setError("The selected file is empty (0 bytes).");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("File is too large. Maximum size is 10MB.");
      return;
    }

    if (
      file.type === "image/heic" ||
      file.type === "image/heif" ||
      file.name.toLowerCase().endsWith(".heic") ||
      file.name.toLowerCase().endsWith(".heif")
    ) {
      setError(
        "HEIC/HEIF format from iPhones is not supported in browser. Please convert to JPEG or PNG first.",
      );
      return;
    }

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Unsupported file format. Please select a PNG, JPEG, or WebP image.");
      return;
    }

    const firstVariant = preset.variants[0];
    if (!firstVariant) return;

    const imageUrl = URL.createObjectURL(file);
    pendingImageUrl.current = imageUrl;
    setIsCheckingImage(true);

    try {
      const image = await loadImageFromUrl(imageUrl);
      if (pendingImageUrl.current !== imageUrl) return;

      if (Math.max(image.naturalWidth, image.naturalHeight) > MAX_IMAGE_DIMENSION) {
        setError("The image is too large. Its width and height must each be 4,096 pixels or less.");
        return;
      }

      startSession(preset.id, file, imageUrl);
      pendingImageUrl.current = null;
      setIsCheckingImage(false);
      startTransition(() => router.push(ROUTES.create.crop(preset.id, firstVariant.key)));
    } catch {
      if (pendingImageUrl.current === imageUrl) {
        setError("This image could not be opened. Try a different PNG, JPEG, or WebP file.");
      }
    } finally {
      if (pendingImageUrl.current === imageUrl) {
        discardPendingImage();
        setIsCheckingImage(false);
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();

    const file = e.dataTransfer.files[0];
    const dropError = e.dataTransfer.getData("text/uri-list")
      ? "Save the linked image to your device, then select the local file."
      : "Please drop a valid image file.";
    void handleFile(file, file ? undefined : dropError);
  };

  return (
    <section
      aria-label="Upload Artwork"
      className="flex flex-1 flex-col items-center justify-center p-4"
    >
      <Panel className="w-full max-w-xl items-center p-10 text-center">
        <header>
          <h1 className="font-display text-2xl font-bold text-primary">
            Prepare a portrait for{" "}
            <span className="capitalize underline decoration-primary/70 underline-offset-4">
              {preset.name}
            </span>
          </h1>
          <p className="mt-2 max-w-md text-muted-foreground">
            Select the base artwork for your character. It will be used to generate all the required
            portrait variants.
          </p>
        </header>
        <label
          htmlFor="file-upload"
          className="group relative flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-muted-foreground/25 bg-muted/20 py-16 transition-all focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 hover:border-primary/50 hover:bg-muted/40"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          <input
            id="file-upload"
            type="file"
            className="sr-only"
            disabled={isOpeningEditor}
            aria-label="Choose an image"
            aria-describedby={error ? "image-requirements image-error" : "image-requirements"}
            aria-invalid={!!error}
            accept={ACCEPTED_TYPES.join(",")}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (file) void handleFile(file);
            }}
          />
          <div className="mb-4 transition-transform group-hover:scale-110">
            <ImagePlus className="size-8 text-muted-foreground transition-colors group-hover:text-primary" />
          </div>
          <span className="mb-1 font-semibold">Choose an image</span>
          <p className="text-muted-foreground">or drag and drop an image here</p>
          <div
            id="image-requirements"
            className="mt-6 flex items-center gap-2 text-muted-foreground"
          >
            <ImageIcon className="size-4" />
            <span>PNG, JPEG, or WebP. Up to 10 MB and 4,096 pixels per side.</span>
          </div>
        </label>

        {(isCheckingImage || isOpeningEditor) && (
          <p role="status">{isCheckingImage ? "Checking image…" : "Opening crop editor…"}</p>
        )}
        {error && (
          <div
            id="image-error"
            role="alert"
            className="mt-6 w-full border border-destructive/30 bg-destructive/15 p-4 text-sm text-destructive"
          >
            {error}
          </div>
        )}
      </Panel>
    </section>
  );
}
