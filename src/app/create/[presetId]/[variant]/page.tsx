"use client";

import { CropperWorkspace } from "@/app/create/[presetId]/[variant]/components/CropperWorkspace";
import { usePresetResolver } from "@/hooks/usePresetResolver";
import { ROUTES } from "@/lib/routes";
import { usePortraitStore } from "@/store/usePortraitStore";
import { useRouter } from "next/navigation";
import { use, useEffect } from "react";

export default function CropVariantPage({
  params,
  searchParams,
}: {
  params: Promise<{ presetId: string; variant: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { presetId, variant: variantKey } = use(params);
  const unwrappedSearchParams = use(searchParams);
  const isSingleEdit = unwrappedSearchParams.singleEdit === "true";
  const { preset, isLoading } = usePresetResolver(presetId);
  const router = useRouter();

  const variantIndex = preset?.variants.findIndex((v) => v.key === variantKey) ?? -1;
  const variant = variantIndex >= 0 ? preset!.variants[variantIndex] : undefined;
  const nextVariant = preset?.variants[variantIndex + 1];

  const { imageUrl } = usePortraitStore();

  useEffect(() => {
    if (!isLoading && !preset) {
      router.replace(ROUTES.home);
    } else if (preset && !variant) {
      router.replace(ROUTES.create.select(preset.id));
    } else if (!imageUrl) {
      router.replace(ROUTES.create.select(presetId));
    }
  }, [preset, isLoading, variant, imageUrl, router, presetId]);

  if (isLoading || !preset || !variant || !imageUrl) {
    return null;
  }

  return (
    <CropperWorkspace
      key={`${preset.id}/${variantKey}/${imageUrl}`}
      preset={preset}
      variant={variant}
      variantIndex={variantIndex}
      totalVariants={preset.variants.length}
      nextVariant={nextVariant}
      variantKey={variantKey}
      isSingleEdit={isSingleEdit}
      imageUrl={imageUrl}
    />
  );
}
