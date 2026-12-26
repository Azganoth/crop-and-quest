import { Button } from "@/components/ui/Button";
import { FieldLegend, FieldSet } from "@/components/ui/Field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/InputGroup";
import { Slider } from "@/components/ui/Slider";
import { ChevronDown, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { useState } from "react";

export const MAX_ZOOM = 10;

interface AdjustmentProps {
  kind: "Zoom" | "Rotation";
  value: number;
  onChange: (value: number) => void;
  actualSize?: number;
  expanded: boolean;
  onExpand: () => void;
}

export function AdjustmentControl({
  kind,
  value,
  onChange,
  actualSize,
  expanded,
  onExpand,
}: AdjustmentProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const zoom = kind === "Zoom";
  const min = zoom ? 100 : -180;
  const max = zoom ? MAX_ZOOM * 100 : 180;
  const step = zoom ? 10 : 5;
  const unit = zoom ? "%" : "°";
  const current = Math.round(value * (zoom ? 100 : 1));
  const change = (n: number) => onChange(Math.max(min, Math.min(max, n)) / (zoom ? 100 : 1));
  const canMatch = actualSize !== undefined && actualSize >= 1 && actualSize <= MAX_ZOOM;
  const Less = zoom ? ZoomOut : RotateCcw;
  const More = zoom ? ZoomIn : RotateCw;
  const lessLabel = zoom ? "Zoom out 10%" : "Rotate left 5 degrees";
  const moreLabel = zoom ? "Zoom in 10%" : "Rotate right 5 degrees";
  return (
    <FieldSet className="min-w-0 gap-0.5 roomy:gap-2">
      <FieldLegend className="sr-only">{kind}</FieldLegend>
      <div className="flex items-center gap-1">
        <span aria-hidden className="mr-auto hidden font-semibold roomy:inline">
          {kind}
        </span>
        <Button
          type="button"
          variant={expanded ? "secondary" : "ghost"}
          size="sm"
          aria-controls={kind + "-slider"}
          aria-expanded={expanded}
          onClick={onExpand}
          className="mr-auto px-2 roomy:hidden"
        >
          {kind}
          <ChevronDown className={cn("transition-transform", expanded && "rotate-180")} />
        </Button>
        {zoom && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={!canMatch}
            title={
              canMatch
                ? "Match one source pixel to one output pixel"
                : "Actual pixels are outside the 100–1,000% zoom range"
            }
            onClick={() => {
              if (canMatch) onChange(actualSize);
            }}
          >
            1:1
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Reset ${kind.toLowerCase()}`}
          onClick={() => change(zoom ? 100 : 0)}
        >
          Reset
        </Button>
        <InputGroup className="h-9 w-24 shrink-0">
          <InputGroupInput
            type="number"
            min={min}
            max={max}
            step={1}
            className="px-2 text-right tabular-nums"
            aria-label={zoom ? "Zoom percent" : "Rotation degrees"}
            value={draft ?? current}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              if (draft && Number.isFinite(Number(draft))) change(Number(draft));
              setDraft(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setDraft(null);
            }}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupText>{unit}</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
      </div>
      <div
        id={kind + "-slider"}
        className={cn("items-center gap-3 roomy:flex", expanded ? "step-enter flex" : "hidden")}
      >
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={current <= min}
          aria-label={lessLabel}
          title={lessLabel}
          onClick={() => change(current - step)}
        >
          <Less />
        </Button>
        <Slider
          value={[current]}
          min={min}
          max={max}
          step={1}
          aria-label={kind}
          aria-valuetext={current + unit}
          onValueChange={([n]) => change(n)}
          className="h-9 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={current >= max}
          aria-label={moreLabel}
          title={moreLabel}
          onClick={() => change(current + step)}
        >
          <More />
        </Button>
      </div>
    </FieldSet>
  );
}
