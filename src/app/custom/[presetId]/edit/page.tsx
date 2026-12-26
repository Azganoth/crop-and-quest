"use client";

import { CustomPresetForm } from "@/app/custom/components/CustomPresetForm";
import { useMounted } from "@/hooks/useMounted";
import { useCustomPresetsStore } from "@/store/useCustomPresetsStore";
import { ROUTES } from "@/lib/routes";
import { useRouter } from "next/navigation";
import { use, useEffect } from "react";

export default function EditCustomPresetPage({
  params,
}: {
  params: Promise<{ presetId: string }>;
}) {
  const { presetId } = use(params);
  const router = useRouter();
  const mounted = useMounted();
  const customPresets = useCustomPresetsStore((s) => s.customPresets);

  const preset = customPresets.find((p) => p.id === presetId);

  useEffect(() => {
    if (mounted && !preset) {
      router.replace(ROUTES.home);
    }
  }, [mounted, preset, router]);

  if (!mounted || !preset) return null;

  return <CustomPresetForm mode="edit" initialData={preset} />;
}
