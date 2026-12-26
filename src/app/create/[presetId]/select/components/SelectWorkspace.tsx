"use client";

import { useMounted } from "@/hooks/useMounted";
import { Panel } from "@/components/ui/Panel";
import { Preset } from "@/data/presets";
import { loadImageFromUrl } from "@/lib/canvas";
import { usePortraitStore } from "@/store/usePortraitStore";
import { ROUTES } from "@/lib/routes";
import { Button } from "@/components/ui/Button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/AlertDialog";
import Link from "next/link";
import { ArrowLeft, ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 4096;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const IMAGE_REQUIREMENTS = "PNG, JPEG or WebP up to 10 MB and 4,096 pixels per side.";

interface SelectWorkspaceProps {
  preset: Preset;
}

export function SelectWorkspace({ preset }: SelectWorkspaceProps) {
  const router = useRouter();
  const mounted = useMounted();
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingImageUrl = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCheckingImage, setIsCheckingImage] = useState(false);
  const [isOpeningEditor, startTransition] = useTransition();

  const session = usePortraitStore();
  const same = session.presetId === preset.id;
  const next = preset.variants.find((v) => !session.crops[v.key]?.croppedBlobUrl && !v.optional);
  const resume = next ? ROUTES.create.crop(preset.id, next.key) : ROUTES.create.review(preset.id);
  const [replacement, setReplacement] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const openEditor = (file: File) => {
    const url = pendingImageUrl.current;
    if (!url) return;
    pendingImageUrl.current = null;
    setReplacement(null);
    session.startSession(preset.id, file, url);
    startTransition(() => router.push(ROUTES.create.crop(preset.id, preset.variants[0].key)));
  };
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

    let accepted = false;
    try {
      const image = await loadImageFromUrl(imageUrl);
      if (pendingImageUrl.current !== imageUrl) return;

      if (Math.max(image.naturalWidth, image.naturalHeight) > MAX_IMAGE_DIMENSION) {
        setError("The image is too large. Its width and height must each be 4,096 pixels or less.");
        return;
      }

      accepted = true;
      if (Object.keys(session.crops).length) setReplacement(file);
      else openEditor(file);
      setIsCheckingImage(false);
    } catch {
      if (pendingImageUrl.current === imageUrl) {
        setError("This image could not be opened. Try a different PNG, JPEG, or WebP file.");
      }
    } finally {
      if (pendingImageUrl.current === imageUrl && !accepted) {
        discardPendingImage();
        setIsCheckingImage(false);
      }
    }
  };

  const acceptDrop = useEffectEvent((data: DataTransfer) => {
    const file = data.files[0];
    const dropError = data.getData("text/uri-list")
      ? "Save the linked image to your device, then select the local file."
      : "Please drop a valid image file.";
    void handleFile(file, file ? undefined : dropError);
  });

  const dropBlocked = !!replacement || isOpeningEditor;
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const clear = () => setDragging(false);
    const dragOver = (event: DragEvent) => {
      const data = event.dataTransfer;
      if (!data) return;
      const file = data.types.includes("Files");
      if (!file && !data.types.includes("text/uri-list")) return;
      event.preventDefault();
      data.dropEffect = dropBlocked ? "none" : "copy";
      setDragging(file && !dropBlocked);
    };

    // The site header is outside the picker. Limit window-wide drops to this screen.
    window.addEventListener("dragenter", dragOver, { signal });
    window.addEventListener("dragover", dragOver, { signal });
    window.addEventListener(
      "dragleave",
      (event) => {
        if (!event.relatedTarget) clear();
      },
      { signal },
    );
    window.addEventListener("dragend", clear, { signal });
    window.addEventListener("blur", clear, { signal });
    window.addEventListener(
      "drop",
      (event) => {
        event.preventDefault();
        clear();
        if (!dropBlocked && event.dataTransfer) acceptDrop(event.dataTransfer);
      },
      { signal },
    );
    return () => controller.abort();
  }, [dropBlocked]);

  return (
    <section
      aria-label="Choose artwork"
      className="view-enter flex flex-1 flex-col items-center justify-center p-4 sm:py-10"
    >
      {dragging &&
        !dropBlocked &&
        createPortal(
          <div
            role="status"
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background/90 p-6 text-center backdrop-blur-sm"
          >
            <div className="absolute inset-3 rounded-3xl border-2 border-dashed border-highlight" />
            <ImagePlus className="size-12 text-highlight" />
            <p className="font-display text-2xl font-bold text-balance">Drop your image anywhere</p>
            <p className="text-sm text-balance text-muted-foreground">{IMAGE_REQUIREMENTS}</p>
          </div>,
          document.body,
        )}
      <Panel className="w-full max-w-xl gap-5 p-5 sm:p-8">
        <header>
          <Link
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-highlight hover:underline"
            href={ROUTES.home}
          >
            <ArrowLeft className="size-4" />
            Change game
          </Link>
          <h1 className="font-display text-2xl font-bold wrap-anywhere text-highlight">
            <span className="sr-only">Prepare a portrait for </span>
            {preset.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {preset.variants.length} {preset.variants.length === 1 ? "portrait" : "portraits"}
            {preset.exportConfig.wrapInFolder ? " in one folder" : ""}
          </p>
          <ul className="mt-3 grid gap-1 text-sm">
            {preset.variants.map((v) => (
              <li key={v.key} className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="wrap-anywhere">
                  {v.label}
                  {v.optional && " (optional)"}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {v.width}×{v.height} {v.format.toUpperCase()}
                </span>
              </li>
            ))}
          </ul>
        </header>
        {same && (
          <Button asChild>
            <Link href={resume}>{next ? "Resume cropping" : "Review portraits"}</Link>
          </Button>
        )}
        <label
          htmlFor="file-upload"
          className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted/30 px-3 py-7 text-center transition-colors focus-within:ring-2 focus-within:ring-ring hover:border-highlight hover:bg-muted sm:py-10"
        >
          <input
            id="file-upload"
            ref={fileInput}
            type="file"
            className="sr-only"
            disabled={!mounted || isOpeningEditor}
            aria-label={same ? "Change artwork" : "Choose an image"}
            aria-describedby={error ? "image-requirements image-error" : "image-requirements"}
            aria-invalid={!!error}
            accept={ACCEPTED_TYPES.join(",")}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (file) void handleFile(file);
            }}
          />
          <ImagePlus className="size-8 text-highlight" />
          <span className="font-semibold">{same ? "Change artwork" : "Choose an image"}</span>
          <span className="hidden text-sm text-muted-foreground pointer-fine:inline">
            or drop a file anywhere on this page
          </span>
          <span id="image-requirements" className="text-sm text-balance text-muted-foreground">
            {IMAGE_REQUIREMENTS}
          </span>
        </label>
        <div className="min-h-14 text-center text-sm">
          {error ? (
            <p id="image-error" role="alert" className="text-destructive">
              {error}
            </p>
          ) : (
            <p role="status" className="text-muted-foreground">
              {isCheckingImage
                ? "Checking image…"
                : isOpeningEditor
                  ? "Opening editor…"
                  : "Your artwork stays on this device. All cropping happens in your browser."}
            </p>
          )}
        </div>
      </Panel>
      <AlertDialog
        open={!!replacement}
        onOpenChange={(open) => {
          if (!open) {
            discardPendingImage();
            setReplacement(null);
          }
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            fileInput.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {same ? "Replace your artwork?" : "Switch to this game?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Opening this image will discard your current crops. Download any portraits you want to
              keep first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (replacement) openEditor(replacement);
              }}
            >
              Discard and continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
