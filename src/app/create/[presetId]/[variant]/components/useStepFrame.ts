import { useLayoutEffect, useRef, type RefObject } from "react";

interface Frame {
  image: HTMLImageElement;
  width: number;
  height: number;
}

// Adjacent crop routes unmount and mount in the same commit. Keep the decoded
// source only through that commit, never across navigation to another view.
let previous: Frame | undefined;

export function useStepFrame(stage: RefObject<HTMLDivElement | null>, imageUrl: string) {
  const placeholder = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const image = stage.current?.querySelector("img");
    const canvas = placeholder.current;
    if (canvas && previous?.image.src === imageUrl) {
      const frame = previous;
      canvas.width = frame.width;
      canvas.height = frame.height;
      canvas.style.transform = frame.image.style.transform;
      canvas.getContext("2d")?.drawImage(frame.image, 0, 0, frame.width, frame.height);
    }
    return () => {
      if (!image?.naturalWidth || !image.width || !image.height) return;
      previous = { image, width: image.width, height: image.height };
      queueMicrotask(() => {
        previous = undefined;
      });
    };
  }, [stage, imageUrl]);

  return placeholder;
}
