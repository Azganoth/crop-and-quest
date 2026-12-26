import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/Dialog";
import type { PortraitVariant } from "@/data/presets";
import { ROUTES } from "@/lib/routes";
import { Download, Edit2, Expand } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface PortraitPreviewCardProps {
  presetId: string;
  variant: PortraitVariant;
  previewUrl?: string;
  filename?: string;
  isUniformMode: boolean;
  onDownload?: () => void;
}

export function PortraitPreviewCard({
  presetId,
  variant,
  previewUrl,
  filename,
  isUniformMode,
  onDownload,
}: PortraitPreviewCardProps) {
  const { width, height, label, key } = variant;
  const dimensions = `${width}×${height}`;
  return (
    <article
      id={`portrait-${key}`}
      tabIndex={-1}
      className="flex w-full min-w-0 scroll-mt-20 flex-col overflow-hidden rounded-xl border bg-card shadow-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
      style={isUniformMode ? undefined : { maxWidth: Math.max(width + 2, 300) }}
    >
      {previewUrl ? (
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              aria-label={`Inspect ${label} at actual size`}
              className="relative flex w-full items-center justify-center bg-black/85 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              <Image
                src={previewUrl}
                alt={label}
                width={width}
                height={height}
                unoptimized
                className={isUniformMode ? "h-64 w-full object-contain" : "h-auto max-w-full"}
              />
              <span className="absolute right-2 bottom-2 rounded-md bg-black/75 p-2 text-white">
                <Expand className="size-4" />
              </span>
            </button>
          </DialogTrigger>
          <DialogContent
            style={{ width: Math.max(320, width + 32) }}
            className="max-h-[94dvh] max-w-[94vw] grid-rows-[auto_minmax(0,1fr)] sm:max-w-[94vw]"
          >
            <DialogHeader className="min-w-0 pr-9">
              <DialogTitle className="truncate">{label}</DialogTitle>
              <DialogDescription>{dimensions} px at actual size</DialogDescription>
            </DialogHeader>
            <div
              tabIndex={0}
              aria-label="Full size portrait"
              role="region"
              className="max-h-[70dvh] min-w-0 overflow-auto"
            >
              <Image
                src={previewUrl}
                alt={label}
                width={width}
                height={height}
                unoptimized
                onLoad={(event) => {
                  const view = event.currentTarget.parentElement;
                  if (view) {
                    view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
                    view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
                  }
                }}
                className="mx-auto max-w-none"
              />
            </div>
          </DialogContent>
        </Dialog>
      ) : (
        <p className="flex min-h-28 flex-1 items-center justify-center bg-secondary text-center font-semibold">
          Required crop missing
        </p>
      )}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <h2 className="font-display text-lg font-bold wrap-anywhere text-highlight">{label}</h2>
          <span className="font-mono text-sm text-muted-foreground">{dimensions}</span>
        </div>
        <p className="font-mono text-sm wrap-anywhere">{filename ?? "Check the export name"}</p>
        <div className="mt-auto flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link
              href={ROUTES.create.crop(presetId, key, { singleEdit: true })}
              aria-label={`${previewUrl ? "Edit" : "Crop"} ${label}`}
            >
              <Edit2 data-icon="inline-start" />
              {previewUrl ? "Edit" : "Crop"}
            </Link>
          </Button>
          {previewUrl && (
            <Button
              variant="outline"
              className="flex-1"
              aria-label={`Download ${label}`}
              disabled={!onDownload}
              onClick={onDownload}
            >
              <Download data-icon="inline-start" />
              Download
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
