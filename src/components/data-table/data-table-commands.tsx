import type { Table } from "@tanstack/react-table";
import {
  IconArrowsSort,
  IconDownload,
  IconFilter,
  IconFilterOff,
  IconLayoutList,
  IconListCheck,
  IconSearch,
  IconSquareOff,
} from "@tabler/icons-react";
import { useEffect, useState, type RefObject } from "react";

import { ShortcutKbd } from "@/components/data-table/data-table-shortcut";
import { useRegisterCommands, type PaletteCommand } from "@/hooks/use-command-registry";
import {
  getShortcutTargets,
  runTableShortcut,
  TABLE_SHORTCUTS,
  type TableShortcutTarget,
} from "@/hooks/use-table-keyboard";
import { isTableFiltered, resetTableFilters } from "@/lib/data-table/filter-feature";
import { clearSelection, getSelectedCount } from "@/lib/data-table/selection";
import { useTableViews } from "@/lib/data-table/store";
import { selectView } from "@/lib/data-table/views";

const TARGET_COMMANDS: Record<TableShortcutTarget, Pick<PaletteCommand, "label" | "icon">> = {
  search: { label: "Search", icon: IconSearch },
  filter: { label: "Add filter", icon: IconFilter },
  sort: { label: "Sort", icon: IconArrowsSort },
  export: { label: "Export", icon: IconDownload },
};

/**
 * Registers a table's actions in the ⌘K palette under `heading`: the toolbar's shortcut
 * targets (search, filter, sort, export), selection, reset, and its saved views.
 */
export function useDataTableCommands<TData>(
  table: Table<TData>,
  rootRef: RefObject<HTMLElement | null>,
  heading: string | undefined,
) {
  const { views } = useTableViews(table.options.meta?.dataTableId);
  // Which toolbar controls exist depends on the toolbar the screen renders.
  const [targets, setTargets] = useState<TableShortcutTarget[]>([]);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !heading) return;
    const update = () => {
      const next = getShortcutTargets(root);
      setTargets((current) => (current.join() === next.join() ? current : next));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [rootRef, heading]);

  const run = (name: TableShortcutTarget) => () => {
    if (rootRef.current) runTableShortcut(rootRef.current, name);
  };

  const commands: PaletteCommand[] = [
    ...targets.map((name) => ({
      id: name,
      ...TARGET_COMMANDS[name],
      shortcut: <ShortcutKbd shortcut={TABLE_SHORTCUTS[name]} />,
      run: run(name),
    })),
    {
      id: "select-page",
      label: "Select all rows on this page",
      icon: IconListCheck,
      disabled: !table.options.enableRowSelection,
      run: () => table.toggleAllPageRowsSelected(true),
    },
    {
      id: "clear-selection",
      label: "Clear selection",
      icon: IconSquareOff,
      disabled: getSelectedCount(table) === 0,
      run: () => clearSelection(table),
    },
    {
      id: "reset-filters",
      label: "Reset filters",
      icon: IconFilterOff,
      disabled: !isTableFiltered(table),
      run: () => resetTableFilters(table),
    },
    ...[null, ...views].map((view) => ({
      id: `view-${view?.id ?? "all"}`,
      label: `Show view: ${view?.name ?? "All rows"}`,
      icon: IconLayoutList,
      keywords: ["saved view", "layout"],
      run: () => selectView(table, view),
    })),
  ];

  useRegisterCommands(
    `data-table:${table.options.meta?.dataTableId ?? heading}`,
    heading ? { heading, commands } : null,
  );
}
