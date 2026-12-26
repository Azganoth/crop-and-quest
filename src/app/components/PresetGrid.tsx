"use client";

import { Button } from "@/components/ui/Button";
import {
  ConfirmationDialog,
  ConfirmationDialogContent,
  ConfirmationDialogTrigger,
} from "@/components/ui/ConfirmationDialog";
import { Input } from "@/components/ui/Input";
import { PRESETS, type Preset } from "@/data/presets";
import { useMounted } from "@/hooks/useMounted";
import { ROUTES } from "@/lib/routes";
import { useCustomPresetsStore } from "@/store/useCustomPresetsStore";
import { usePortraitStore } from "@/store/usePortraitStore";
import { Pencil, Search, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

export function PresetGrid() {
  const mounted = useMounted();
  const customPresets = useCustomPresetsStore((s) => s.customPresets);
  const [query, setQuery] = useState("");
  const matches = (p: Preset) => p.name.toLowerCase().includes(query.trim().toLowerCase());
  const games = PRESETS.filter(matches);
  const custom = mounted ? customPresets.filter(matches) : [];
  const grid = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
  return (
    <div className="flex flex-col gap-5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
        <Input
          id="game-filter"
          disabled={!mounted}
          type="search"
          aria-label="Search games and presets"
          placeholder="Search games and presets"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="bg-card pl-10"
        />
      </div>
      <p role="status" className="sr-only">
        {custom.length + games.length} matching presets
      </p>
      {custom.length > 0 && (
        <section>
          <h3 className="mb-3 font-display text-lg font-semibold">Saved presets</h3>
          <div className={grid}>
            {custom.map((preset) => (
              <PresetCard key={preset.id} preset={preset} custom />
            ))}
          </div>
        </section>
      )}
      {games.length > 0 && (
        <section aria-label="Built-in games">
          {custom.length > 0 && <h3 className="mb-3 font-display text-lg font-semibold">Games</h3>}
          <div className={grid}>
            {games.map((preset) => (
              <PresetCard key={preset.id} preset={preset} />
            ))}
          </div>
        </section>
      )}
      {!games.length && !custom.length && (
        <div className="flex flex-wrap items-center gap-3">
          <p>No matching presets. Try a shorter title or create a custom preset.</p>
          <Button variant="outline" onClick={() => setQuery("")}>
            Clear search
          </Button>
        </div>
      )}
    </div>
  );
}

function PresetCard({ preset, custom = false }: { preset: Preset; custom?: boolean }) {
  const current = usePortraitStore((s) => s.presetId === preset.id);
  const formats = [...new Set(preset.variants.map((v) => v.format.toUpperCase()))].join(", ");
  const count = preset.variants.length;
  const remove = () => {
    if (current) usePortraitStore.getState().clearSession();
    useCustomPresetsStore.getState().removeCustomPreset(preset.id);
    document.getElementById("create-preset")?.focus();
  };
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-[border-color,box-shadow] duration-150 focus-within:ring-2 focus-within:ring-ring hover:border-highlight hover:shadow-md">
      <Link
        href={ROUTES.create.select(preset.id)}
        className="group flex flex-1 flex-col focus-visible:outline-none"
      >
        <div
          className={
            preset.cover
              ? "relative isolate flex min-h-32 flex-1 items-center justify-center bg-black px-4 py-5 text-center text-white sm:min-h-36"
              : "flex flex-1 items-center bg-linear-to-br from-primary/15 to-card p-5"
          }
        >
          {preset.cover && (
            <Image
              src={preset.cover}
              alt=""
              fill
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 320px"
              placeholder={typeof preset.cover === "string" ? "empty" : "blur"}
              className="-z-10 object-cover opacity-40 transition-opacity duration-150 group-hover:opacity-30 group-focus-visible:opacity-30"
            />
          )}
          <h4 className="font-display text-xl font-bold text-balance wrap-anywhere">
            {preset.name}
          </h4>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm text-muted-foreground">
          <span>
            {count} {count === 1 ? "portrait" : "portraits"}
          </span>
          <span className="font-mono text-xs">{formats}</span>
          {current && <span className="font-semibold text-highlight">Resume</span>}
        </div>
      </Link>
      {custom && (
        <div className="flex gap-2 border-t p-2">
          <Button asChild variant="outline" className="flex-1">
            <Link href={ROUTES.custom.edit(preset.id)} aria-label={`Edit ${preset.name}`}>
              <Pencil data-icon="inline-start" />
              Edit
            </Link>
          </Button>
          <ConfirmationDialog>
            <ConfirmationDialogTrigger asChild>
              <Button variant="destructive" aria-label={`Delete ${preset.name}`}>
                <Trash2 data-icon="inline-start" />
                Delete
              </Button>
            </ConfirmationDialogTrigger>
            <ConfirmationDialogContent title="Delete Custom Preset" onConfirm={remove}>
              Delete <strong>{preset.name}</strong>
              {current ? " and its active portraits" : ""}? This cannot be undone.
            </ConfirmationDialogContent>
          </ConfirmationDialog>
        </div>
      )}
    </article>
  );
}
