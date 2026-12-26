# Documentation

This document is the technical specification for developers and contributors building Crop & Quest.

## Related Documents

- [README.md](./README.md): Project overview and feature status.
- [CONTRIBUTING.md](./CONTRIBUTING.md): Setup instructions, commands, and contribution process.

## Product Specification

### Product Goal

Crop & Quest is a local-first portrait preparation tool for RPGs and CRPGs. The application takes one source image and exports correctly sized, correctly named portrait files for a selected game preset.

### Core Workflow

```mermaid
flowchart TD
    S[Select Preset] --> A[Select Image]
    A --> B[Crop Required Variants]
    B --> C[Review Generated Portraits]
    C --> D[Export Individual Files or ZIP]
```

1. **Select Image**
   - Home lists saved custom presets first and filters all games and presets by name. Each card has a fixed hit area and describes its output count and formats. The picker lists exact dimensions and optional portraits.
   - Returning to the active picker offers a way to resume. Choosing another game leaves completed work intact until the replacement image passes validation and the user confirms the switch.
   - Choose a local PNG, JPEG, or WebP file with the keyboard-accessible picker or drop it anywhere on the image selection page. A full-screen cue appears during file drags. Both methods accept images up to 10 MB and 4,096 pixels per side.
   - The application decodes the image and checks its dimensions before starting the editor session. The validated local object URL is reused by the cropper.
   - Changing the source image mid-session resets all existing crops to prevent coordinate mismatch.
   - Unsupported formats via drag-and-drop, or corrupted/0-byte images, must trigger an explicit validation error. Dragged items must be validated as local files; cross-origin image URLs must be rejected to prevent CORS tainted canvas errors.

2. **Crop Variants**
   - The application guides the user sequentially through the `variants` array defined by the preset via "Next" and "Back" navigation.
   - Source images must have their EXIF orientation normalized before being passed to the cropper and canvas to prevent rotation mismatch.
   - Each crop is constrained to the variant's aspect ratio.
   - Optional variants can be bypassed using a "Skip" action. Skipped variants are omitted from the review grid, completion count and ZIP. Separate links let users recover them. At least one saved portrait is needed for export.
   - Browser back and forward navigation preserve crop progress for the active preset.
   - Users pan by dragging or using arrow keys. Zoom is limited to 100–1,000% and rotation to −180° through 180°. Numeric edits commit on blur or Enter and Escape cancels a draft. Actual-size zoom is disabled when it falls outside the supported range.
   - Small screens share one visible slider between zoom and rotation. The image has a minimum visible area and invalid or empty crop coordinates cannot be exported.
   - Restore saved framing from percentages of the rotated source. At 100%, the frame covers the largest area of the rotated image bounds that matches the portrait aspect ratio. Resizing keeps the same source area and pan. Only saving replaces the stored crop. Back and Cancel are unavailable while a save is in progress. Cancel returns to the edited card without changing the output.
   - After a resize, Save and 1:1 zoom wait for crop coordinates that match the visible crop.
   - If the source image is smaller than the required variant dimensions, upscaling is permitted but should display a subtle quality warning. If the user zooms out causing the image to not fully fill the crop box, the canvas export must use a solid black background fill to prevent transparency artifacts in formats lacking alpha channels.

3. **Review**
   - Review follows preset order and defaults to uniform, proportionally fitted cards. Users can switch layouts and inspect each image at its actual pixel size. Each card includes dimensions, filename, edit action, and export action.
   - The portrait or folder name belongs to the in-memory session and survives an edit. Invalid names display an inline error and block downloads. Start Over requires confirmation.
   - ZIP Export is disabled if any non-optional variants are uncropped.
   - The UI must include a "Start Over" action to clear the session and return to image selection.

4. **Export**
   - User can download individual portraits.
   - User can download all variants as a ZIP. To prevent browser freezing from concurrent generation attempts, the "ZIP Export" button must immediately enter a disabled, visually distinct loading state when clicked.
   - If a browser blocks the automatic download, the export button state must persist so the user can manually re-trigger the download without regenerating the ZIP.
   - Review keeps the generated ZIP object URL until the name changes or the view unmounts. A repeat download uses the same URL. Editing any crop leaves the review and invalidates the prepared archive.
   - Exported files must use preset-defined filenames and the specified MIME type.

### Routes & Navigation

```txt
/                         Home
/create/[presetId]/select Select source image
/create/[presetId]/[variant] Crop a specific portrait variant
/create/[presetId]/review Review and export
/custom/new               Create a custom preset
/custom/[presetId]/edit    Edit a saved custom preset
```

The editor keeps one active portrait session. Crop and review routes require an image belonging to the preset in the URL. Otherwise they return the user to that preset's image picker. Users navigate between variants sequentially, but must complete all non-optional variants to unlock global export.

### Interface behavior

- New views fade in with a small upward movement. Step changes and preview layout changes use brief fades. Direct image manipulation stays immediate. The reduced-motion preference disables transitions and animations.
- The theme control toggles the resolved theme and offers a return to the system setting. Theme choice, custom presets and the review layout are local browser preferences.
- Custom preset authors can mark individual portraits optional, see resolved filenames, and assign a default name within the same character and length rules used for export. Editing or deleting the active preset requires confirmation before discarding its session.

### Error Scenarios & UX

The UI should handle edge cases with clear, actionable, and recoverable feedback written for non-technical users:

- **Invalid file type / unreadable image:** Show an error and prompt for a valid PNG, JPEG, or WebP. Explicitly validate against 0-byte files, and actively catch image `onerror` decode failures to surface a "Corrupted image data" error.
- **Missing image mid-session:** Redirect user back to the `/create/[presetId]/select` step.
- **Incomplete required crops:** Disable ZIP Export and highlight missing variants on the review screen.
- **Failed canvas export:** Display an error and suggest trying a smaller image. Object URLs must be immediately revoked upon encountering an error to prevent memory leaks before prompting the user to retry.
- **Failed ZIP generation (Memory Limits):** If ZIP generation fails (e.g., OOM on mobile), recommend the user download the individual files instead.
- **Unsupported browser APIs:** Display a clear message recommending a modern browser (Chrome, Firefox, Safari).

## Technical Architecture

### Tech Stack & Project Structure

The application uses Next.js, React, TypeScript, Tailwind CSS, Zustand, Valibot, [react-easy-crop](https://github.com/ricardo-ch/react-easy-crop), and [JSZip](https://stuk.github.io/jszip/).

**Prerequisites:** Refer to [CONTRIBUTING.md](./CONTRIBUTING.md) for required Node version and package manager details.

Use feature-based organization:

```txt
src/app/                         routes, pages, layouts
src/components/ui/               generic UI primitives
src/components/layout/           site-wide layout components
src/features/game-presets/       preset data and helpers
src/features/portrait-editor/    cropper, session, canvas, export logic
src/hooks/                       generic shared hooks
src/lib/                         generic utilities
src/types/                       shared cross-feature types
```

### Runtime Model

- **Image upload**: Browser File API.
- **Preview**: Use local object URLs and revoke them when a source image or crop is replaced, discarded, or cleared. TGA portraits use a PNG preview of the same crop and retain the TGA file for downloads.
- **Crop UI**: `react-easy-crop`.
- **Processing**: Render selected crop area to a hidden `<canvas>`. The `<canvas>` must be explicitly hard-sized to the preset variant's exact `width` and `height` to prevent floating-point off-by-one pixel rounding errors. Developers must carefully implement precise matrix transformations when applying `rotation` state to the canvas context to avoid misaligned exports. For iOS Safari devices with strict canvas memory constraints, implement a progressive downscaling fallback if canvas context creation fails.
- **Export**: Convert canvas output to `Blob` utilizing the variant's `format` property to determine the precise MIME type (e.g., `image/png`). Client-side conversion libraries must be used to support BMP and TGA formats natively.
- **ZIP Export**: Bundle generated portrait blobs locally with `jszip`. Before creating the archive, reject invalid path components and resolved filenames that collide on case-insensitive filesystems. The export identifies the conflict so an existing preset can be corrected without losing a file.

### Editor Session State

The editor session is ephemeral and client-side. While the session is active, the app requests a browser warning before a reload or tab closure, including on Home and the custom preset form. If the user refreshes the page and the `imageFile` state is lost, the editor routes return to the image picker. Entering another picker preserves the previous session until a validated replacement is accepted. Replacing the image starts a new session with an empty crop list.

Use Zustand for portrait editor session state. Because `imageFile` (File object) is non-serializable, avoid using Zustand DevTools or persistence middlewares for this slice to prevent runtime errors. Do not persist raw user image data by default.

```ts
export type CropStateMap = Record<string, CropState>;

export interface PortraitSession {
  presetId: string;
  imageFile: File | null;
  imageUrl: string | null;
  portraitName: string | null;
  // Keys must correspond exactly to the 'key' strings defined in the current Preset's variants array
  crops: Partial<CropStateMap>;
}

export interface CropState {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
  croppedBlobUrl?: string;
  previewUrl?: string;
  croppedAreaPercentages?: { x: number; y: number; width: number; height: number };
  croppedAreaPixels?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}
```

### Game Presets

Game presets define dimensions, aspect ratios, filenames, and game-specific notes. Presets should be plain TypeScript data that can be imported from server or client components. Variant keys must be unique within a preset. Custom presets require each variant to produce a distinct filename for the default portrait name, including the file extension. ZIP export repeats that check with the actual portrait name and the crops being exported.

```ts
export interface Preset {
  id: string;
  name: string;
  description?: string;
  cover?: StaticImageData;
  exportConfig: {
    wrapInFolder: boolean;
    defaultName: string;
    maxLength?: number;
  };
  variants: PortraitVariant[];
  installNotes?: React.ReactNode;
  sourceUrl?: string;
}

export interface PortraitVariant {
  key: string;
  label: string;
  width: number;
  height: number;
  format: "png" | "jpeg" | "webp" | "bmp" | "tga";
  quality?: number; // 0.0 to 1.0 for lossy formats
  filename: string;
  optional?: boolean;
}
```

Example:

```ts
export const pathfinderKingmakerPreset: Preset = {
  id: "pathfinder-kingmaker",
  name: "Pathfinder: Kingmaker",
  exportConfig: {
    wrapInFolder: true,
    defaultName: "0001",
  },
  variants: [
    {
      key: "large",
      label: "Large",
      width: 692,
      height: 1024,
      format: "png",
      filename: "Fulllength.png",
    },
    {
      key: "medium",
      label: "Medium",
      width: 330,
      height: 432,
      format: "png",
      filename: "Medium.png",
    },
    {
      key: "small",
      label: "Small",
      width: 185,
      height: 242,
      format: "png",
      filename: "Small.png",
    },
  ],
};
```

## Security & Privacy

The application avoids uploading images for cropping or export. This reduces privacy risk, but users should still avoid using sensitive images on untrusted devices or modified deployments. As a privacy benefit, exporting crops via HTML `<canvas>` inherently strips EXIF metadata (such as GPS coordinates) from the final images.

The application should not require:

- user accounts
- databases
- cloud storage
- server-side image processing

## Backlog

- Batch portrait creation
- Support multiple portrait assignments from a single image batch
- Optional portrait reference links for supported games
