import type { PortraitVariant } from "@/data/presets";

export function resolveVariantFilename(
  variant: Pick<PortraitVariant, "filename" | "format">,
  portraitName: string,
): string {
  return `${variant.filename.replace("{name}", portraitName)}.${variant.format}`;
}

export function isValidFilename(filename: string): boolean {
  const windowsDeviceName = /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i;
  return (
    filename.length > 0 &&
    !/[<>:"/\\|?*]/.test(filename) &&
    !/[. ]$/.test(filename) &&
    !windowsDeviceName.test(filename) &&
    Array.from(filename).every((character) => character.charCodeAt(0) >= 32)
  );
}

export function findDuplicateFilename(filenames: string[]): string | undefined {
  const seen = new Set<string>();
  for (const filename of filenames) {
    const key = filename.normalize("NFC").toLowerCase();
    if (seen.has(key)) return filename;
    seen.add(key);
  }
}
