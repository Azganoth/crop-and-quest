"use client";

import { PortraitPreviewCard } from "@/app/create/components/PortraitPreviewCard";
import { Button } from "@/components/ui/Button";
import {
  ConfirmationDialog,
  ConfirmationDialogContent,
  ConfirmationDialogTrigger,
} from "@/components/ui/ConfirmationDialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";
import { Switch } from "@/components/ui/Switch";
import type { Preset } from "@/data/presets";
import { generatePresetZip, triggerDownload } from "@/lib/export";
import { findDuplicateFilename, isValidFilename, resolveVariantFilename } from "@/lib/filenames";
import { usePortraitStore } from "@/store/usePortraitStore";
import { useSettingsStore } from "@/store/useSettingsStore";
import { ROUTES } from "@/lib/routes";
import { FileArchive, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import * as v from "valibot";
import { buildPortraitNameSchema } from "../../../schema";

export function ReviewWorkspace({ preset }: { preset: Preset }) {
  const router = useRouter();
  const { crops, clearSession, portraitName, setPortraitName } = usePortraitStore();
  const { isUniformMode, setUniformMode } = useSettingsStore();
  const active = useRef(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [archive, setArchive] = useState<string>();
  const { wrapInFolder, defaultName, maxLength = 50 } = preset.exportConfig;
  const name = portraitName ?? defaultName;
  const parsed = v.safeParse(buildPortraitNameSchema(maxLength), { portraitName: name });
  const base = parsed.success ? parsed.output.portraitName : "";
  const included = preset.variants.filter((v) => !v.optional || crops[v.key]?.croppedBlobUrl);
  const skipped = preset.variants.filter((v) => v.optional && !crops[v.key]?.croppedBlobUrl);
  const completedCount = included.filter((v) => crops[v.key]?.croppedBlobUrl).length;
  const filenames = included.map((v) => resolveVariantFilename(v, base));
  const duplicate = findDuplicateFilename(filenames);
  const nameError = !parsed.success
    ? parsed.issues[0].message
    : wrapInFolder && !isValidFilename(base)
      ? "Choose a valid folder name."
      : filenames.some((f) => !isValidFilename(f))
        ? "Choose a name that produces valid filenames."
        : duplicate
          ? `Two files would be named ${duplicate}. Change the name or preset.`
          : "";
  const canExport = !nameError && completedCount > 0 && completedCount === included.length;

  useEffect(() => {
    active.current = true;
    const id = window.location.hash.slice(1);
    if (id.startsWith("portrait-")) {
      const target = document.getElementById(id);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "nearest" });
    } else window.scrollTo(0, 0);
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (archive) URL.revokeObjectURL(archive);
    },
    [archive],
  );

  const downloadZip = async () => {
    if (busy || !canExport) return;
    const filename = `${preset.id}-portraits.zip`;
    if (archive) {
      triggerDownload(archive, filename);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const blob = await generatePresetZip(preset, crops, base);
      if (!active.current || usePortraitStore.getState().crops !== crops) return;
      const url = URL.createObjectURL(blob);
      setArchive(url);
      triggerDownload(url, filename);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not prepare the ZIP. Download the portraits individually.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Review and Export"
      className="view-enter mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:gap-5 sm:px-8 sm:py-7"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-highlight">Review portraits</h1>
          <p className="mt-1 wrap-anywhere text-muted-foreground">{preset.name}</p>
        </div>
        <ConfirmationDialog>
          <ConfirmationDialogTrigger asChild>
            <Button variant="outline" disabled={busy}>
              <RefreshCw data-icon="inline-start" />
              Start over
            </Button>
          </ConfirmationDialogTrigger>
          <ConfirmationDialogContent
            title="Start over?"
            confirmText="Start over"
            onConfirm={() => {
              clearSession();
              router.replace(ROUTES.create.select(preset.id));
            }}
          >
            This will discard the artwork and all crops in this session. Your downloaded files will
            stay on your device.
          </ConfirmationDialogContent>
        </ConfirmationDialog>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">
          {completedCount} of {included.length} portraits ready
        </p>
        <label className="flex items-center gap-3 text-sm">
          Uniform cards
          <Switch checked={isUniformMode} onCheckedChange={setUniformMode} />
        </label>
      </div>
      {included.length > 0 && (
        <div
          key={isUniformMode ? "fit" : "native"}
          className={
            isUniformMode
              ? "step-enter grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              : "step-enter flex flex-wrap items-start justify-center gap-5"
          }
        >
          {included.map((variant, i) => {
            const crop = crops[variant.key];
            const downloadUrl = crop?.croppedBlobUrl;
            const filename = nameError ? undefined : filenames[i];
            return (
              <PortraitPreviewCard
                key={variant.key}
                presetId={preset.id}
                variant={variant}
                previewUrl={crop?.previewUrl ?? downloadUrl}
                filename={filename}
                isUniformMode={isUniformMode}
                onDownload={
                  downloadUrl && filename ? () => triggerDownload(downloadUrl, filename) : undefined
                }
              />
            );
          })}
        </div>
      )}
      {skipped.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Skipped optional portraits</h2>
          <div className="flex flex-wrap gap-2">
            {skipped.map((v) => (
              <Button
                key={v.key}
                variant="outline"
                className="h-auto min-h-10 max-w-full wrap-anywhere whitespace-normal"
                asChild
              >
                <Link
                  id={`portrait-${v.key}`}
                  href={ROUTES.create.crop(preset.id, v.key, { singleEdit: true })}
                >
                  Crop {v.label}
                </Link>
              </Button>
            ))}
          </div>
        </section>
      )}
      <Panel className="gap-2 p-4 sm:px-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void downloadZip();
          }}
          className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <Field data-invalid={!!nameError} className="max-w-md">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <FieldLabel htmlFor="portraitName">
                {wrapInFolder ? "Folder name" : "Portrait name"}
              </FieldLabel>
              <span id="name-limit" className="text-sm text-muted-foreground">
                Up to {maxLength} characters
              </span>
            </div>
            <Input
              id="portraitName"
              value={name}
              placeholder={defaultName}
              autoComplete="off"
              disabled={busy}
              aria-invalid={!!nameError}
              aria-describedby={nameError ? "name-limit name-error" : "name-limit"}
              onChange={(e) => {
                setPortraitName(e.target.value);
                setError("");
                setArchive(undefined);
              }}
            />
            {nameError && <FieldError id="name-error">{nameError}</FieldError>}
          </Field>
          <Button
            type="submit"
            size="lg"
            disabled={!canExport || busy}
            aria-busy={busy}
            className="sm:mt-5"
          >
            <FileArchive data-icon="inline-start" />
            {busy
              ? "Preparing ZIP…"
              : archive
                ? "Download ZIP again"
                : `Download ZIP (${completedCount})`}
          </Button>
        </form>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <p role="status" className="text-sm text-muted-foreground">
          {!completedCount
            ? "Crop at least one portrait to export."
            : completedCount < included.length
              ? "Finish the required portraits to download a ZIP."
              : busy
                ? "Preparing your files…"
                : archive
                  ? "ZIP ready. If the download didn’t start, try again."
                  : wrapInFolder && !nameError
                    ? `ZIP folder: ${base}/`
                    : ""}
        </p>
      </Panel>
      {preset.installNotes && (
        <Panel className="gap-3 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Installation notes</h2>
          <div className="flex flex-col gap-2 [&_p]:leading-relaxed [&_pre]:mt-1 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:border [&_pre]:bg-background [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-sm [&_pre]:break-all [&_pre]:whitespace-pre-wrap">
            {preset.installNotes}
          </div>
        </Panel>
      )}
    </section>
  );
}
