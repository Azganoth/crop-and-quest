"use client";

import {
  Form,
  FormField,
  FormFieldControl,
  FormFieldDescription,
  FormFieldError,
  FormFieldLabel,
  FormGlobalError,
  FormSubmitButton,
  useAppForm,
} from "@/components/Form";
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
import { useMounted } from "@/hooks/useMounted";
import { Button } from "@/components/ui/Button";
import { FieldContent, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { usePortraitStore } from "@/store/usePortraitStore";
import { resolveVariantFilename } from "@/lib/filenames";
import { Preset, type PortraitExportFormat } from "@/data/presets";
import { getAspectRatioString } from "@/lib/math";
import { ROUTES } from "@/lib/routes";
import { useCustomPresetsStore } from "@/store/useCustomPresetsStore";
import { revalidateLogic } from "@tanstack/react-form";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import * as v from "valibot";
import {
  buildFilenameTemplate,
  getDefaultVariant,
  presetInputSchema,
  type PresetInput,
} from "../schema";

export function CustomPresetForm({
  mode,
  initialData,
}: {
  mode: "create" | "edit";
  initialData?: Preset;
}) {
  const router = useRouter();
  const { addCustomPreset, updateCustomPreset } = useCustomPresetsStore();

  const isEditMode = mode === "edit";
  const mounted = useMounted();
  const submit = useRef<HTMLButtonElement>(null);
  const [pendingEdit, setPendingEdit] = useState<Preset | null>(null);
  const saveChanges = (preset: Preset) => {
    const session = usePortraitStore.getState();
    if (session.presetId === preset.id) session.clearSession();
    updateCustomPreset(preset.id, preset);
    router.push(ROUTES.home);
  };

  const defaultValues = useMemo<PresetInput>(
    () => ({
      name: initialData?.name ?? "",
      defaultName: initialData?.exportConfig?.defaultName ?? "custom_portrait",
      maxLength: initialData?.exportConfig?.maxLength?.toString() ?? "",
      wrapInFolder: initialData?.exportConfig?.wrapInFolder ?? false,
      variants: initialData
        ? initialData.variants.map((v) => ({
            label: v.label,
            width: v.width.toString(),
            height: v.height.toString(),
            format: v.format,
            filename: v.filename,
            optional: v.optional ?? false,
          }))
        : [getDefaultVariant()],
    }),
    [initialData],
  );

  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: presetInputSchema,
    },
    onSubmit: ({ value }) => {
      const parsedValue = v.parse(presetInputSchema, value);
      const presetId = isEditMode && initialData ? initialData.id : `custom-${crypto.randomUUID()}`;

      const newPreset: Preset = {
        id: presetId,
        name: parsedValue.name,
        exportConfig: {
          wrapInFolder: parsedValue.wrapInFolder,
          defaultName: parsedValue.defaultName,
          maxLength: parsedValue.maxLength,
        },
        variants: parsedValue.variants.map((variant, index) => ({
          ...variant,
          key: `variant-${index}`,
        })),
      };

      if (isEditMode && initialData) {
        if (usePortraitStore.getState().presetId === presetId) setPendingEdit(newPreset);
        else saveChanges(newPreset);
      } else {
        addCustomPreset(newPreset);
        router.push(ROUTES.create.select(presetId));
      }
    },
  });

  return (
    <div className="view-enter mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-7 md:py-12">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold text-highlight md:text-4xl">
          {mode === "create" ? "Create Custom Preset" : "Edit Custom Preset"}
        </h1>
        <p className="text-lg text-muted-foreground">
          {mode === "create"
            ? "Define the exact dimensions required by your game or mod."
            : "Update dimensions or filenames for this preset."}
        </p>
      </header>

      <form.AppForm>
        <Form>
          <fieldset disabled={!mounted} className="flex min-w-0 flex-col gap-8">
            <Panel asChild className="p-4 sm:p-6">
              <section>
                <h2 className="font-display text-xl font-bold">General Settings</h2>
                <FieldGroup className="grid grid-cols-1 gap-6 md:grid-cols-3">
                  <form.AppField name="name">
                    {(field) => (
                      <FormField className="md:col-span-2">
                        <FormFieldLabel>Preset Name</FormFieldLabel>
                        <FormFieldControl>
                          <Input
                            name={field.name}
                            value={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(e) => field.handleChange(e.target.value)}
                            placeholder="e.g. Arcanum"
                            autoComplete="off"
                          />
                        </FormFieldControl>
                        <FormFieldError />
                      </FormField>
                    )}
                  </form.AppField>
                  <form.AppField name="defaultName">
                    {(field) => (
                      <FormField className="md:col-span-2">
                        <FormFieldLabel>Default Portrait Name</FormFieldLabel>
                        <FormFieldControl>
                          <Input
                            name={field.name}
                            value={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(e) => field.handleChange(e.target.value)}
                            placeholder="e.g. PORTRAIT"
                            autoComplete="off"
                          />
                        </FormFieldControl>
                        <FormFieldError />
                      </FormField>
                    )}
                  </form.AppField>
                  <form.AppField name="maxLength">
                    {(field) => (
                      <FormField>
                        <FormFieldLabel>Portrait name limit (optional)</FormFieldLabel>
                        <FormFieldControl>
                          <Input
                            type="number"
                            name={field.name}
                            value={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(e) => field.handleChange(e.target.value)}
                            autoComplete="off"
                          />
                        </FormFieldControl>
                        <FormFieldError errors={field.state.meta.errors} />
                      </FormField>
                    )}
                  </form.AppField>
                  <form.AppField name="wrapInFolder">
                    {(field) => (
                      <FormField orientation="horizontal" className="md:col-start-3 md:row-start-1">
                        <FieldContent>
                          <FormFieldLabel>Wrap in Folder</FormFieldLabel>
                          <FormFieldDescription>
                            Places the images inside a folder in the ZIP.
                          </FormFieldDescription>
                          <FormFieldError />
                        </FieldContent>
                        <FormFieldControl>
                          <Switch
                            name={field.name}
                            checked={field.state.value}
                            onCheckedChange={field.handleChange}
                            onBlur={field.handleBlur}
                            className="my-auto"
                          />
                        </FormFieldControl>
                      </FormField>
                    )}
                  </form.AppField>
                </FieldGroup>
              </section>
            </Panel>

            <form.AppField name="variants" mode="array">
              {(field) => (
                <Panel asChild className="p-4 sm:p-6">
                  <section>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-xl font-bold">Portrait Variants</h2>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const length = field.state.value.length;
                          let index = length + 1;
                          while (
                            field.state.value.some(
                              (v) =>
                                v.filename === getDefaultVariant(index).filename ||
                                v.filename === `_${index}` ||
                                v.label === `Portrait ${index}`,
                            )
                          )
                            index++;
                          field.pushValue(getDefaultVariant(index));
                          requestAnimationFrame(() =>
                            document.getElementById(`variants[${length}].label`)?.focus(),
                          );
                        }}
                      >
                        <Plus className="mr-1 size-5" />
                        Add Variant
                      </Button>
                    </div>

                    <div className="flex flex-col gap-6">
                      {field.state.value.map((variant, i, arr) => (
                        <FieldSet
                          key={i}
                          className="step-enter min-w-0 rounded-lg border bg-background/50 p-3 sm:p-4"
                        >
                          <div className="flex min-h-10 items-center gap-4">
                            <FieldLegend className="font-semibold text-muted-foreground">
                              Variant {i + 1}
                            </FieldLegend>
                            {variant.width && variant.height && (
                              <span className="font-mono text-sm text-muted-foreground">
                                {getAspectRatioString(
                                  Number(variant.width),
                                  Number(variant.height),
                                )}
                              </span>
                            )}
                            {arr.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
                                aria-label={`Remove variant ${i + 1}`}
                                onClick={() => {
                                  field.removeValue(i);
                                  requestAnimationFrame(() =>
                                    document
                                      .getElementById(
                                        `variants[${Math.min(i, arr.length - 2)}].label`,
                                      )
                                      ?.focus(),
                                  );
                                }}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </div>

                          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
                            <form.AppField name={`variants[${i}].label`}>
                              {(subField) => (
                                <FormField className="sm:col-span-2">
                                  <FormFieldLabel>Label</FormFieldLabel>
                                  <FormFieldControl>
                                    <Input
                                      name={subField.name}
                                      value={subField.state.value}
                                      onBlur={subField.handleBlur}
                                      onChange={(e) => subField.handleChange(e.target.value)}
                                      placeholder="e.g. Large Portrait"
                                      autoComplete="off"
                                    />
                                  </FormFieldControl>
                                  <FormFieldError />
                                </FormField>
                              )}
                            </form.AppField>
                            <form.AppField name={`variants[${i}].width`}>
                              {(subField) => (
                                <FormField>
                                  <FormFieldLabel>Width (px)</FormFieldLabel>
                                  <FormFieldControl>
                                    <Input
                                      type="number"
                                      name={subField.name}
                                      value={subField.state.value}
                                      onBlur={subField.handleBlur}
                                      onChange={(e) => subField.handleChange(e.target.value)}
                                    />
                                  </FormFieldControl>
                                  <FormFieldError />
                                </FormField>
                              )}
                            </form.AppField>
                            <form.AppField name={`variants[${i}].height`}>
                              {(subField) => (
                                <FormField>
                                  <FormFieldLabel>Height (px)</FormFieldLabel>
                                  <FormFieldControl>
                                    <Input
                                      type="number"
                                      name={subField.name}
                                      value={subField.state.value}
                                      onBlur={subField.handleBlur}
                                      onChange={(e) => subField.handleChange(e.target.value)}
                                    />
                                  </FormFieldControl>
                                  <FormFieldError />
                                </FormField>
                              )}
                            </form.AppField>
                            <form.AppField name={`variants[${i}].format`}>
                              {(subField) => (
                                <FormField>
                                  <FieldContent>
                                    <FormFieldLabel>Format</FormFieldLabel>
                                    <FormFieldError />
                                  </FieldContent>
                                  <Select
                                    value={subField.state.value}
                                    onValueChange={(val) => {
                                      subField.handleChange(val as PortraitExportFormat);
                                    }}
                                  >
                                    <FormFieldControl>
                                      <SelectTrigger>
                                        <SelectValue />
                                      </SelectTrigger>
                                    </FormFieldControl>
                                    <SelectContent>
                                      <SelectGroup>
                                        <SelectItem value="png">PNG</SelectItem>
                                        <SelectItem value="jpeg">JPEG</SelectItem>
                                        <SelectItem value="webp">WEBP</SelectItem>
                                        <SelectItem value="bmp">BMP</SelectItem>
                                        <SelectItem value="tga">TGA</SelectItem>
                                      </SelectGroup>
                                    </SelectContent>
                                  </Select>
                                </FormField>
                              )}
                            </form.AppField>
                            <form.Subscribe selector={(state) => state.values.wrapInFolder}>
                              {(wrapInFolder) => (
                                <form.AppField name={`variants[${i}].filename`}>
                                  {(subField) => (
                                    <FormField className="md:col-span-3">
                                      <FieldContent>
                                        <FormFieldLabel>Filename Base</FormFieldLabel>
                                        <FormFieldDescription>
                                          {wrapInFolder
                                            ? "The folder uses the portrait name. Enter the file name here."
                                            : "Use {name} where the portrait name should appear."}
                                        </FormFieldDescription>
                                      </FieldContent>
                                      <FormFieldControl>
                                        <Input
                                          name={subField.name}
                                          value={subField.state.value}
                                          onBlur={subField.handleBlur}
                                          onChange={(e) => subField.handleChange(e.target.value)}
                                          placeholder={
                                            wrapInFolder ? "e.g. Fulllength" : "e.g. {name}_L"
                                          }
                                          autoComplete="off"
                                        />
                                      </FormFieldControl>
                                      <FormFieldError />
                                    </FormField>
                                  )}
                                </form.AppField>
                              )}
                            </form.Subscribe>
                          </FieldGroup>
                          <form.AppField name={`variants[${i}].optional`}>
                            {(optional) => (
                              <FormField orientation="horizontal">
                                <FormFieldControl>
                                  <Switch
                                    checked={optional.state.value}
                                    onCheckedChange={optional.handleChange}
                                  />
                                </FormFieldControl>
                                <FormFieldLabel>Optional portrait</FormFieldLabel>
                              </FormField>
                            )}
                          </form.AppField>
                          <form.Subscribe
                            selector={(state) =>
                              [
                                state.values.defaultName,
                                state.values.wrapInFolder,
                                state.values.variants[i],
                              ] as const
                            }
                          >
                            {([name, wrap, v]) => {
                              if (!v) return null;
                              const base = name.trim() || "custom_portrait";
                              const filename = buildFilenameTemplate(
                                { ...v, label: v.label.trim(), filename: v.filename.trim() },
                                wrap,
                              );
                              return (
                                <p className="text-sm text-muted-foreground">
                                  Output{" "}
                                  <code className="wrap-anywhere">
                                    {wrap ? base + "/" : ""}
                                    {resolveVariantFilename({ filename, format: v.format }, base)}
                                  </code>
                                </p>
                              );
                            }}
                          </form.Subscribe>
                        </FieldSet>
                      ))}
                    </div>
                  </section>
                </Panel>
              )}
            </form.AppField>

            <FormGlobalError>
              {(errors) => (
                <Panel
                  role="alert"
                  className="border-destructive/50 bg-destructive/10 p-4 text-center"
                >
                  <p className="font-medium text-destructive">{errors.join(", ")}</p>
                </Panel>
              )}
            </FormGlobalError>

            <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
              <Button type="button" variant="ghost" size="lg" asChild>
                <Link href={ROUTES.home}>Cancel</Link>
              </Button>
              <FormSubmitButton size="lg" ref={submit}>
                {mode === "create" ? "Save and Continue" : "Save Changes"}
              </FormSubmitButton>
            </div>
          </fieldset>
        </Form>
      </form.AppForm>
      <AlertDialog
        open={!!pendingEdit}
        onOpenChange={(open) => {
          if (!open) setPendingEdit(null);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            submit.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Save changes to this preset?</AlertDialogTitle>
            <AlertDialogDescription>
              Changing the active preset will discard its artwork and crops. Download your portraits
              first if you want to keep them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingEdit) saveChanges(pendingEdit);
              }}
            >
              Discard crops and save
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
