import type { Table } from "@tanstack/react-table";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { clearSelection, getSelectedCount } from "@/lib/data-table/selection";
import { formatNumber } from "@/lib/format";

/**
 * Gmail-style banner: once every row on the page is selected, offer to select all matching rows
 * (and to clear them again). In server mode the ids of rows on other pages come from the
 * backend (`fetcher.fetchIds`). Renders nothing without a select column, or with one page.
 */
export function DataTableSelectionBanner<TData>({ table }: { table: Table<TData> }) {
  const [pending, setPending] = useState(false);
  const server = table.options.meta?.server;
  const hasSelectColumn = table.getAllLeafColumns().some((column) => column.id === "select");
  const pageRows = table.getRowModel().rows.length;
  const matching = table.getRowCount();
  const selected = getSelectedCount(table);
  if (!hasSelectColumn || pageRows === 0 || matching <= pageRows) return null;
  // Server mode can only select what it can list.
  if (server && !server.fetchIds) return null;

  const allMatching = server ? selected >= matching : table.getIsAllRowsSelected();
  if (!allMatching && !table.getIsAllPageRowsSelected()) return null;

  const selectAllMatching = async () => {
    if (!server?.fetchIds) {
      table.toggleAllRowsSelected(true);
      return;
    }
    setPending(true);
    try {
      const ids = await server.fetchIds();
      table.setRowSelection(Object.fromEntries(ids.map((id) => [id, true])));
    } catch (error) {
      toast.add({
        title: "Couldn't select all rows",
        description: error instanceof Error ? error.message : String(error),
        type: "error",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <output className="flex flex-wrap items-center justify-center gap-x-2 rounded-md bg-muted px-3 py-1 text-sm">
      <span className="tabular-nums">
        {allMatching
          ? `All ${formatNumber(matching)} matching rows are selected.`
          : `All ${formatNumber(pageRows)} rows on this page are selected.`}
      </span>
      {allMatching ? (
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0 text-foreground underline"
          onClick={() => clearSelection(table)}
        >
          Clear selection
        </Button>
      ) : (
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0 text-foreground tabular-nums underline"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={() => void selectAllMatching()}
        >
          {pending && <Spinner data-icon="inline-start" />}
          Select all {formatNumber(matching)} matching rows
        </Button>
      )}
    </output>
  );
}
