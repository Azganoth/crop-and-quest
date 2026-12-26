import { PresetGrid } from "@/app/components/PresetGrid";
import { BackgroundDecorations } from "@/components/layout/BackgroundDecorations";
import { Button } from "@/components/ui/Button";
import { ROUTES } from "@/lib/routes";
import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";

export default function Home() {
  return (
    <div className="view-enter relative flex-1 py-8 sm:py-12">
      <BackgroundDecorations />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-10 xl:px-16">
        <header className="mx-auto mb-7 max-w-xl text-center sm:mb-10">
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-highlight sm:text-6xl">
            Crop &amp; Quest
          </h1>
          <p className="mt-3 text-balance text-muted-foreground sm:text-lg">
            Turn one image into game-ready portraits. Your artwork stays on this device.
          </p>
          <details className="group mt-3">
            <summary className="mx-auto flex w-fit cursor-pointer list-none items-center gap-2 text-sm font-semibold text-highlight">
              How it works{" "}
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <ol className="step-enter mt-3 list-inside list-decimal text-sm leading-relaxed">
              <li>Choose a game or define a custom portrait size.</li>
              <li>Choose a local image and frame each portrait.</li>
              <li>Review the files, then download them individually or as a ZIP.</li>
            </ol>
          </details>
        </header>
        <section aria-labelledby="preset-selection-heading">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2
              id="preset-selection-heading"
              className="font-display text-xl font-bold sm:text-3xl"
            >
              Choose a game
            </h2>
            <Button asChild>
              <Link href={ROUTES.custom.new} id="create-preset">
                <Plus data-icon="inline-start" />
                Create custom preset
              </Link>
            </Button>
          </div>
          <PresetGrid />
        </section>
      </div>
    </div>
  );
}
