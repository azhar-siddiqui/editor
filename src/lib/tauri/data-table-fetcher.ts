import { invoke, isTauri } from "@tauri-apps/api/core";

import type { DataTableFetcher, DataTablePage, DataTableQuery } from "@/lib/data-table/types";

/** True in the desktop app, where Rust commands are available. */
export const canInvoke = isTauri();

/** Calls a Rust command. Rejects with the command's error message. */
export async function invokeCommand<T>(command: string, args?: Record<string, unknown>) {
  if (!canInvoke) throw new Error(`"${command}" needs the desktop app.`);
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    // Commands reject with a plain string; make it an Error for toasts and error states.
    throw error instanceof Error ? error : new Error(String(error));
  }
}

export interface TauriFetcherOptions<TRow, TData> {
  /** Command returning a `DataTablePage<TRow>` for `{ query }`, e.g. "get_tasks". */
  pageCommand: string;
  /** Command returning every matching id for `{ query }`, e.g. "get_task_ids". */
  idsCommand?: string;
  /** Turns what Rust sends (e.g. epoch-ms dates) into the table's row type. */
  mapRow: (row: TRow) => TData;
}

/** A server-mode fetcher backed by Rust commands (see src-tauri/src/data_table.rs). */
export function createTauriFetcher<TRow, TData>({
  pageCommand,
  idsCommand,
  mapRow,
}: TauriFetcherOptions<TRow, TData>): DataTableFetcher<TData> {
  return {
    async fetchPage(query: DataTableQuery) {
      const page = await invokeCommand<DataTablePage<TRow>>(pageCommand, { query });
      return { ...page, rows: page.rows.map(mapRow) };
    },
    fetchIds: idsCommand
      ? (query: DataTableQuery) => invokeCommand<string[]>(idsCommand, { query })
      : undefined,
  };
}
