import type { Table } from "@tanstack/react-table";
import { IconDownload, IconFileTypeCsv, IconJson } from "@tabler/icons-react";
import { useState } from "react";

import { ShortcutTooltip, ToolbarLabel } from "@/components/data-table/data-table-shortcut";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { shortcutTarget, TABLE_SHORTCUTS } from "@/hooks/use-table-keyboard";
import { exportTableToFile, getExportRows, type ExportFormat } from "@/lib/data-table/export";
import { getSelectedCount } from "@/lib/data-table/selection";
import { formatNumber } from "@/lib/format";
import { canSaveFiles, revealFile } from "@/lib/tauri/files";

interface DataTableExportMenuProps<TData> {
  table: Table<TData>;
  /** File name without extension. Defaults to `<table id>-<date>`. */
  fileName?: string;
  /**
   * Loads every matching row. Server-mode tables do this through their fetcher already; without
   * either, the export covers the rows the table has, after filters and sorting.
   */
  getAllRows?: () => Promise<TData[]>;
}

/**
 * Export the table's rows as CSV or JSON through the native save dialog: all matching rows or
 * only the selected ones, visible columns or all of them. Desktop app only.
 */
export function DataTableExportMenu<TData>({
  table,
  fileName,
  getAllRows,
}: DataTableExportMenuProps<TData>) {
  const selectedCount = getSelectedCount(table);
  const [onlySelected, setOnlySelected] = useState(false);
  const [onlyVisibleColumns, setOnlyVisibleColumns] = useState(true);
  const [pending, setPending] = useState<ExportFormat | null>(null);
  const useSelected = onlySelected && selectedCount > 0;

  // Tables holding one page (server mode) load every matching row first.
  const loadAll = getAllRows ?? table.options.meta?.server?.fetchAllRows;
  const loadRows = async () => {
    if (!loadAll) return getExportRows(table, useSelected);
    const all = await loadAll();
    if (!useSelected) return all;
    const { rowSelection } = table.getState();
    const getRowId = table.options.getRowId ?? ((_row: TData, index: number) => String(index));
    return all.filter((row, index) => rowSelection[getRowId(row, index)] === true);
  };

  const run = async (format: ExportFormat) => {
    setPending(format);
    try {
      const rows = await loadRows();
      const path = await exportTableToFile(table, { format, fileName, onlyVisibleColumns, rows });
      if (path === null) return; // Cancelled in the save dialog.
      toast.add({
        title: `Exported ${formatNumber(rows.length)} row(s)`,
        description: path,
        type: "success",
        actionProps: { children: "Show in folder", onClick: () => void revealFile(path) },
      });
    } catch (error) {
      toast.add({
        title: "Couldn't export",
        description: error instanceof Error ? error.message : String(error),
        type: "error",
      });
    } finally {
      setPending(null);
    }
  };

  return (
    <DropdownMenu>
      <ShortcutTooltip label="Export" shortcut={TABLE_SHORTCUTS.export}>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="sm" disabled={pending !== null} />}
          {...shortcutTarget("export")}
        >
          {pending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <IconDownload data-icon="inline-start" />
          )}
          <ToolbarLabel>Export</ToolbarLabel>
        </DropdownMenuTrigger>
      </ShortcutTooltip>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {canSaveFiles ? "Export rows" : "Export is available in the desktop app"}
          </DropdownMenuLabel>
          <DropdownMenuItem disabled={!canSaveFiles} onClick={() => void run("csv")}>
            <IconFileTypeCsv />
            CSV (Excel, Sheets)
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!canSaveFiles} onClick={() => void run("json")}>
            <IconJson />
            JSON
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem
            checked={useSelected}
            disabled={selectedCount === 0}
            onCheckedChange={setOnlySelected}
            closeOnClick={false}
          >
            Only selected rows
            {selectedCount > 0 && (
              <DropdownMenuShortcut className="tabular-nums">
                {formatNumber(selectedCount)}
              </DropdownMenuShortcut>
            )}
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={onlyVisibleColumns}
            onCheckedChange={setOnlyVisibleColumns}
            closeOnClick={false}
          >
            Only visible columns
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
