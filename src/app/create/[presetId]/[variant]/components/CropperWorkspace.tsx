"use client";

import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import type { PortraitVariant, Preset } from "@/data/presets";
import { exportCroppedImage, isUsableCrop } from "@/lib/canvas";
import { cropScale, normalizeRotation } from "@/lib/cropGeometry";
import { usePortraitStore } from "@/store/usePortraitStore";
import { ROUTES } from "@/lib/routes";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import Cropper, { type Area, type MediaSize, type Point, type Size } from "react-easy-crop";
import { useStepFrame } from "./useStepFrame";
import { AdjustmentControl, MAX_ZOOM } from "./AdjustmentControl";

interface CropperWorkspaceProps {
  preset: Preset;
  variant: PortraitVariant;
  variantIndex: number;
  totalVariants: number;
  nextVariant?: PortraitVariant;
  variantKey: string;
  isSingleEdit: boolean;
  imageUrl: string;
}

interface Selection {
  percentages: Area;
  pixels: Area;
}

export function CropperWorkspace({
  preset,
  variant,
  variantIndex,
  totalVariants,
  nextVariant,
  variantKey,
  isSingleEdit,
  imageUrl,
}: CropperWorkspaceProps) {
  const router = useRouter();
  const savedCrop = usePortraitStore((state) => state.crops[variantKey]);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(savedCrop?.zoom ?? 1);
  const [rotation, setRotation] = useState(savedCrop?.rotation ?? 0);
  const [selection, setSelection] = useState<Selection | null>();
  const [media, setMedia] = useState<MediaSize>();
  const [frame, setFrame] = useState<Size>();
  const [measuring, setMeasuring] = useState(true);
  const [resizing, setResizing] = useState(false);
  const ready = selection && !measuring && !resizing;
  const previousFrame = useRef<{ size: Size; rotation: number }>(null);
  const [processing, setProcessing] = useState(false);
  const [busyLabel, setBusyLabel] = useState(false);
  const [slider, setSlider] = useState<"zoom" | "rotation">("zoom");
  const [error, setError] = useState("");
  const active = useRef(false);
  const [pending, startTransition] = useTransition();
  const busy = processing || pending;
  const reviewHref =
    ROUTES.create.review(preset.id) + (isSingleEdit ? `#portrait-${variantKey}` : "");
  const nextHref =
    !isSingleEdit && nextVariant ? ROUTES.create.crop(preset.id, nextVariant.key) : reviewHref;
  const previousVariant = preset.variants[variantIndex - 1];
  const backHref = isSingleEdit
    ? reviewHref
    : previousVariant
      ? ROUTES.create.crop(preset.id, previousVariant.key)
      : ROUTES.create.select(preset.id);
  const stage = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const placeholder = useStepFrame(stage, imageUrl);

  useLayoutEffect(() => {
    if (!resizing) return;
    // The zoom update can publish a crop before the new pan has been painted.
    const id = requestAnimationFrame(() => setResizing(false));
    return () => cancelAnimationFrame(id);
  }, [resizing, frame]);

  useLayoutEffect(() => {
    const previous = previousFrame.current;
    if (!frame || frame === previous?.size) return;
    previousFrame.current = { size: frame, rotation };
    // A simultaneous zoom and viewport change makes the cropper report the
    // old pixel offset. Keep the pan proportional to the new frame instead.
    if (
      previous?.rotation === rotation &&
      previous.size.width &&
      previous.size.height &&
      (frame.width !== previous.size.width || frame.height !== previous.size.height)
    ) {
      setResizing(true);
      setCrop({
        x: (crop.x * frame.width) / previous.size.width,
        y: (crop.y * frame.height) / previous.size.height,
      });
    }
  }, [crop, frame, rotation]);

  useEffect(() => {
    active.current = true;
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setBusyLabel(true), 180);
    return () => clearTimeout(timer);
  }, [busy]);

  const advance = () => startTransition(() => router.push(nextHref));
  const save = async () => {
    if (!ready || !stage.current?.clientHeight || !stage.current.clientWidth || busy) return;
    try {
      setProcessing(true);
      setError("");
      const { download, preview } = await exportCroppedImage(
        imageUrl,
        selection.pixels,
        rotation,
        variant.width,
        variant.height,
        variant.format,
        variant.quality,
      );
      const session = usePortraitStore.getState();
      if (!active.current || session.presetId !== preset.id || session.imageUrl !== imageUrl)
        return;
      session.setCrop(variantKey, {
        x: crop.x,
        y: crop.y,
        zoom,
        rotation,
        croppedAreaPixels: selection.pixels,
        croppedAreaPercentages: selection.percentages,
        croppedBlobUrl: URL.createObjectURL(download),
        previewUrl: preview ? URL.createObjectURL(preview) : undefined,
      });
      advance();
    } catch {
      if (active.current) setError("Could not save the portrait. Try a smaller image.");
    } finally {
      setProcessing(false);
      setBusyLabel(false);
    }
  };

  const valid = (percentages: Area, pixels: Area) =>
    isUsableCrop(percentages) && isUsableCrop(pixels) ? { percentages, pixels } : null;
  const pixels = selection?.pixels;
  const upscaling = pixels && (pixels.width < variant.width || pixels.height < variant.height);
  const scale = media && frame ? cropScale(media, frame, variant, rotation) : undefined;
  const base = scale?.base ?? 1;
  const actualSize = scale?.actualSize;
  const outsideRange = actualSize !== undefined && (actualSize < 1 || actualSize > MAX_ZOOM);
  const step = `Step ${variantIndex + 1} of ${totalVariants}`;
  return (
    <section
      aria-label="Crop Portrait"
      className="flex min-h-[calc(100dvh-3.5625rem)] flex-1 flex-col sm:h-[calc(100dvh-3.5625rem)] sm:flex-none sm:flex-row"
    >
      <div
        ref={stage}
        inert={busy}
        className="relative min-h-44 min-w-0 flex-1 overflow-hidden bg-black"
      >
        {!media?.naturalWidth && (
          <canvas
            aria-hidden
            ref={placeholder}
            width={0}
            height={0}
            className="pointer-events-none absolute inset-0 m-auto max-w-none"
          />
        )}
        <Cropper
          image={imageUrl}
          classes={{ containerClassName: media?.naturalWidth ? "crop-stage" : "" }}
          crop={crop}
          zoom={zoom * base}
          rotation={rotation}
          aspect={variant.width / variant.height}
          initialCroppedAreaPercentages={savedCrop?.croppedAreaPercentages}
          onCropChange={setCrop}
          setMediaSize={(size) => {
            setMedia(size);
            // Keep the last warning visible. Clearing a wrapped warning would
            // resize the frame again before the new measurement can settle.
            setMeasuring(true);
          }}
          setCropSize={setFrame}
          onCropComplete={(percentages, pixels) => {
            setSelection(valid(percentages, pixels));
            setMeasuring(false);
          }}
          onCropAreaChange={(percentages, pixels) => {
            if (!measuring) setSelection(valid(percentages, pixels));
          }}
          onZoomChange={(value) => {
            // Initial restoration already has a saved user zoom. The cropper
            // measures its viewport scale during that same callback sequence.
            if (scale) setZoom(value / base);
          }}
          onRotationChange={(n) => setRotation(normalizeRotation(n))}
          cropperProps={{
            role: "group",
            "aria-label": "Position portrait. Drag or use arrow keys to pan.",
          }}
          zoomSpeed={0.2 * base}
          minZoom={scale ? base : 0}
          maxZoom={MAX_ZOOM * base}
        />
      </div>
      <Panel
        asChild
        className="w-full shrink-0 gap-2 overflow-visible rounded-none p-3 sm:w-80 sm:overflow-y-auto md:w-88 lg:w-96 roomy:m-4 roomy:gap-6 roomy:rounded-2xl roomy:p-4"
      >
        <aside>
          <header className="flex flex-col gap-2 roomy:gap-4">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" asChild>
                <Link
                  href={backHref}
                  aria-label="Go back"
                  inert={busy}
                  aria-disabled={busy}
                  className="aria-disabled:opacity-50"
                >
                  <ArrowLeft />
                </Link>
              </Button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-muted-foreground" title={preset.name}>
                  {preset.name}
                </p>
                <h1
                  ref={title}
                  tabIndex={-1}
                  className="step-enter font-display text-lg font-bold wrap-anywhere text-highlight outline-none roomy:text-2xl"
                >
                  {variant.label}
                  <span className="sr-only">, {isSingleEdit ? "Edit portrait" : step}</span>
                </h1>
              </div>
              <span aria-hidden className="step-enter text-sm text-muted-foreground tabular-nums">
                {isSingleEdit ? "Editing" : step}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-secondary">
              <div
                className="step-enter h-full rounded-full bg-primary"
                style={{ width: `${(100 * (variantIndex + 1)) / totalVariants}%` }}
              />
            </div>
          </header>

          <div className="flex flex-col gap-2 roomy:gap-6" inert={busy}>
            <AdjustmentControl
              kind="Zoom"
              expanded={slider === "zoom"}
              onExpand={() => setSlider("zoom")}
              value={zoom}
              onChange={setZoom}
              actualSize={ready ? actualSize : undefined}
            />
            <AdjustmentControl
              kind="Rotation"
              expanded={slider === "rotation"}
              onExpand={() => setSlider("rotation")}
              value={rotation}
              onChange={setRotation}
            />
          </div>

          <div className="mt-auto text-sm tabular-nums">
            <dl className="flex flex-wrap justify-between gap-1 text-muted-foreground">
              <div>
                <dt className="inline">Target </dt>
                <dd className="inline font-medium text-foreground">
                  {variant.width}×{variant.height}
                </dd>
              </div>
              <div>
                <dt className="inline">Source </dt>
                <dd className="inline font-medium text-foreground">
                  {media ? `${media.naturalWidth}×${media.naturalHeight}` : "…"}
                </dd>
              </div>
            </dl>
            <p role="status" className="min-h-5 text-xs text-highlight">
              {selection === null
                ? "This crop is too small. Zoom out or choose a larger image."
                : upscaling
                  ? "Enlarging this crop may soften detail."
                  : outsideRange
                    ? "1:1 is outside the 100–1,000% zoom range."
                    : variant.optional
                      ? "Optional portrait"
                      : ""}
            </p>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
          </div>
          <nav aria-label="Cropper Actions" className="flex gap-2">
            {isSingleEdit ? (
              <Button variant="outline" asChild>
                <Link
                  href={backHref}
                  inert={busy}
                  aria-disabled={busy}
                  className="aria-disabled:opacity-50"
                >
                  Cancel
                </Link>
              </Button>
            ) : (
              variant.optional && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    usePortraitStore.getState().removeCrop(variantKey);
                    advance();
                  }}
                >
                  Skip
                </Button>
              )
            )}
            <Button
              onClick={save}
              aria-busy={busy}
              disabled={!ready || busy}
              className="min-w-0 flex-1"
            >
              <span className="truncate">
                {busy && busyLabel
                  ? "Saving…"
                  : isSingleEdit
                    ? "Save changes"
                    : nextVariant
                      ? `Save & crop ${nextVariant.label}`
                      : "Save & review"}
              </span>
              {!isSingleEdit && <ArrowRight data-icon="inline-end" />}
            </Button>
          </nav>
        </aside>
      </Panel>
    </section>
  );
}
