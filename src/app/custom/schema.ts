import { findDuplicateFilename, isValidFilename, resolveVariantFilename } from "@/lib/filenames";
import * as v from "valibot";

export const presetVariantInputSchema = v.object({
  label: v.pipe(v.string(), v.trim(), v.minLength(1, "Label is required")),
  width: v.pipe(v.string(), v.transform(Number), v.minValue(1, "Must be at least 1")),
  height: v.pipe(v.string(), v.transform(Number), v.minValue(1, "Must be at least 1")),
  format: v.picklist(["png", "jpeg", "webp", "bmp", "tga"], "Invalid format"),
  filename: v.pipe(v.string(), v.trim()),
  optional: v.boolean(),
});

const presetFields = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, "Preset name is required")),
  variants: v.pipe(
    v.array(presetVariantInputSchema),
    v.minLength(1, "At least one variant is required"),
  ),
  defaultName: v.pipe(v.string(), v.trim()),
  maxLength: v.union([
    v.pipe(
      v.string(),
      v.trim(),
      v.literal(""),
      v.transform(() => undefined),
    ),
    v.pipe(v.string(), v.transform(Number), v.minValue(1, "Must be at least 1")),
  ]),
  wrapInFolder: v.boolean(),
});

const buildFilenameTemplate = (
  { filename, format, label }: v.InferOutput<typeof presetVariantInputSchema>,
  wrapInFolder: boolean,
) => {
  const extension = `.${format}`;
  const base = filename.endsWith(extension) ? filename.slice(0, -extension.length) : filename;

  if (wrapInFolder) {
    return (
      base.replaceAll("{name}", "").trim() ||
      label.replace(/[^a-zA-Z0-9.\-_ ]/g, "").replace(/\s+/g, "_")
    );
  }
  return base.includes("{name}") ? base : `{name}${base}`;
};

export const presetInputSchema = v.pipe(
  presetFields,
  v.transform((preset) => ({
    ...preset,
    defaultName: preset.defaultName || "custom_portrait",
    variants: preset.variants.map((variant) => ({
      ...variant,
      filename: buildFilenameTemplate(variant, preset.wrapInFolder),
    })),
  })),
  v.check(
    ({ defaultName, variants, wrapInFolder }) =>
      (!wrapInFolder || isValidFilename(defaultName)) &&
      variants.every((variant) => isValidFilename(resolveVariantFilename(variant, defaultName))),
    "Use valid filenames and a valid folder name for this preset.",
  ),
  v.check(
    ({ defaultName, variants }) =>
      !findDuplicateFilename(
        variants.map((variant) => resolveVariantFilename(variant, defaultName)),
      ),
    "Give each variant a unique output filename.",
  ),
);

export type PresetVariantInput = v.InferInput<typeof presetVariantInputSchema>;
export type PresetInput = Omit<v.InferInput<typeof presetInputSchema>, "variants"> & {
  variants: PresetVariantInput[];
};

export const getDefaultVariant = (): PresetVariantInput => ({
  label: "Portrait",
  width: "256",
  height: "256",
  format: "png",
  filename: "{name}",
  optional: false,
});
