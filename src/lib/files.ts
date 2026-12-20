import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";

import { isDesktop } from "@/components/title-bar/use-app-window";

export interface FileType {
  /** Shown in the save dialog, e.g. "Word document". */
  name: string;
  /** Without the dot, e.g. "docx". */
  extension: string;
  /** MIME type, for the file picker and browser downloads. */
  mime: string;
}

/**
 * Saves a file the user names. The desktop app shows the native save dialog and writes the
 * file; the browser downloads it. Resolves to false when the user cancels.
 */
export async function saveFile(data: Blob, suggestedName: string, type: FileType) {
  const fileName = suggestedName.endsWith(`.${type.extension}`)
    ? suggestedName
    : `${suggestedName}.${type.extension}`;

  if (isDesktop) {
    const path = await save({
      defaultPath: fileName,
      filters: [{ name: type.name, extensions: [type.extension] }],
    });
    if (!path) return false;
    await writeFile(path, new Uint8Array(await data.arrayBuffer()));
    return true;
  }

  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Give the browser a moment to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

/** Asks the user for one file. Resolves to null when the picker is closed without a choice. */
export function pickFile(type: FileType): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = `.${type.extension},${type.mime}`;
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });
}

/** Turns a document title into a safe file name. */
export function toFileName(title: string) {
  const cleaned = title
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || "Document";
}
