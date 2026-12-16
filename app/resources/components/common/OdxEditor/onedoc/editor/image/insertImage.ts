import { $insertNodes, type LexicalEditor } from "lexical";
import { $createImageNode } from "./ImageNode";

const MAX_EDGE = 1600;
export const IMAGE_ACCEPT = "image/png,image/jpeg,image/gif,image/webp,image/svg+xml";

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the image."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That file is not a readable image."));
    img.src = src;
  });
}

/**
 * Embeds the picture in the document (so a .odx stays one self-contained
 * file). Big photos are scaled down to keep documents light; GIFs and SVGs are
 * kept as they are so animation and vectors survive.
 */
export async function prepareImage(file: File): Promise<{ src: string; alt: string }> {
  const alt = file.name.replace(/\.[^.]+$/, "") || "Image";
  const original = await readAsDataUrl(file);
  if (file.type === "image/gif" || file.type === "image/svg+xml") return { src: original, alt };
  const img = await loadImage(original);
  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  if (longest <= MAX_EDGE) return { src: original, alt };
  const scale = MAX_EDGE / longest;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  return { src: canvas.toDataURL(type, 0.88), alt };
}

export async function insertImageFiles(editor: LexicalEditor, files: File[]): Promise<void> {
  for (const file of files) {
    try {
      const { src, alt } = await prepareImage(file);
      editor.update(() => $insertNodes([$createImageNode(src, alt)]));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not insert that image.");
    }
  }
}

export function imageFilesFrom(transfer: DataTransfer | null): File[] {
  return Array.from(transfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
}
