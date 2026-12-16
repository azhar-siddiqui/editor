import { isTauri } from "@tauri-apps/api/core";
import { downloadDir, join } from "@tauri-apps/api/path";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { revealItemInDir } from "@tauri-apps/plugin-opener";

/** Saving files needs the desktop app: browsers get no native save dialog or file access. */
export const canSaveFiles = isTauri();

export interface SaveTextFileOptions {
  /** Suggested file name, e.g. `tasks-2026-12-16.csv`. Opens in the Downloads folder. */
  fileName: string;
  contents: string;
  /** Shown in the dialog's file type list, e.g. `{ name: "CSV", extensions: ["csv"] }`. */
  filter?: { name: string; extensions: string[] };
}

/**
 * Asks where to save with the native dialog, then writes the file. Returns the chosen path, or
 * `null` when the user cancels. Only the chosen file becomes writable (the dialog grants it).
 */
export async function saveTextFile({ fileName, contents, filter }: SaveTextFileOptions) {
  if (!canSaveFiles) throw new Error("Saving files is only available in the desktop app.");
  const defaultPath = await join(await downloadDir(), fileName);
  const path = await save({ defaultPath, filters: filter ? [filter] : undefined });
  if (path === null) return null;
  await writeTextFile(path, contents);
  return path;
}

/** Shows the file in Finder / Explorer. */
export function revealFile(path: string) {
  return revealItemInDir(path);
}
