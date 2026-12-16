import type { Table } from "@tanstack/react-table";
import { useCallback, useMemo, useState } from "react";

import { DataTable } from "@/components/data-table/data-table";
import { DataTableAdvancedToolbar } from "@/components/data-table/data-table-advanced-toolbar";
import { DataTableConfirmDialog } from "@/components/data-table/data-table-confirm-dialog";
import { DataTableExportMenu } from "@/components/data-table/data-table-export-menu";
import { DataTableFilterList } from "@/components/data-table/data-table-filter-list";
import { DataTableFilterMenu } from "@/components/data-table/data-table-filter-menu";
import { DataTableRowContextMenuItems } from "@/components/data-table/data-table-row-actions";
import { DataTableSortList } from "@/components/data-table/data-table-sort-list";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { DataTableViewsMenu } from "@/components/data-table/data-table-views-menu";
import { toast } from "@/components/ui/toast";
import type { DataTableRowAction, FilterStyle } from "@/lib/data-table/types";
import { formatNumber } from "@/lib/format";
import type { Task } from "./data";
import { TaskDetailsSheet } from "./task-details-sheet";
import { getTaskColumns, TASK_ROW_ACTIONS } from "./task-columns";
import type { TaskMutations, TaskPatch } from "./task-source";
import { TasksActionBar } from "./tasks-action-bar";

/** Tasks waiting for delete confirmation: one from a row, or a selection (maybe not all loaded). */
interface PendingDelete {
  ids: string[];
  /** The task, when exactly one known task is being deleted. */
  task?: Task;
}

function describeError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Row actions and dialogs for the Tasks screen, whichever source holds the tasks.
 * `onChanged` runs after every successful change (server mode refetches there).
 */
export function useTasksScreen(mutations: TaskMutations, onChanged?: () => void) {
  const [viewing, setViewing] = useState<Task | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const onRowAction = useCallback(
    ({ row, variant }: DataTableRowAction<Task>) => {
      const task = row.original;
      switch (variant) {
        case "view":
          setViewing(task);
          break;
        case "delete":
          setPendingDelete({ ids: [task.id], task });
          break;
        case "duplicate":
          mutations.duplicate(task).then(
            () => {
              onChanged?.();
              toast.add({ title: `Duplicated ${task.code}`, type: "success" });
            },
            (error: unknown) =>
              toast.add({
                title: "Couldn't duplicate",
                description: describeError(error),
                type: "error",
              }),
          );
          break;
        case "update":
          // Not offered by this demo (see TASK_ROW_ACTIONS).
          break;
      }
    },
    [mutations, onChanged],
  );

  const columns = useMemo(() => getTaskColumns({ onRowAction }), [onRowAction]);

  return { columns, onRowAction, viewing, setViewing, pendingDelete, setPendingDelete };
}

type TasksScreen = ReturnType<typeof useTasksScreen>;

interface TasksTableViewProps {
  table: Table<Task>;
  screen: TasksScreen;
  mutations: TaskMutations;
  filterStyle: FilterStyle;
  onChanged?: () => void;
}

/** The Tasks screen around a table built with `useDataTable` (client or server mode). */
export function TasksTableView({
  table,
  screen,
  mutations,
  filterStyle,
  onChanged,
}: TasksTableViewProps) {
  const { onRowAction, viewing, setViewing, pendingDelete, setPendingDelete } = screen;

  const updateTasks = async (ids: string[], patch: TaskPatch) => {
    try {
      await mutations.update(ids, patch);
      onChanged?.();
      toast.add({ title: `Updated ${formatNumber(ids.length)} task(s)`, type: "success" });
    } catch (error) {
      toast.add({
        title: "Couldn't update tasks",
        description: describeError(error),
        type: "error",
      });
    }
  };

  // Errors propagate: the confirm dialog shows them and stays open.
  const deleteTasks = async ({ ids, task }: PendingDelete) => {
    await mutations.remove(ids);
    const doomed = new Set(ids);
    table.setRowSelection((current) =>
      Object.fromEntries(Object.entries(current).filter(([id]) => !doomed.has(id))),
    );
    onChanged?.();
    toast.add({
      title: task ? `Deleted ${task.code}` : `Deleted ${formatNumber(ids.length)} tasks`,
      type: "success",
    });
  };

  const toolbarActions = (
    <>
      <DataTableViewsMenu table={table} />
      <DataTableExportMenu table={table} />
    </>
  );

  return (
    <>
      <DataTable
        table={table}
        commandGroup="Tasks"
        onRowOpen={(row) => setViewing(row.original)}
        onDeleteRows={(rows) =>
          setPendingDelete({
            ids: rows.map((row) => row.id),
            task: rows.length === 1 ? rows[0]?.original : undefined,
          })
        }
        renderContextMenu={(row) => (
          <DataTableRowContextMenuItems
            row={row}
            onAction={onRowAction}
            actions={TASK_ROW_ACTIONS}
            showShortcuts
          />
        )}
        pageSizeOptions={[20, 50, 100, 500]}
        actionBar={
          <TasksActionBar
            table={table}
            onUpdate={updateTasks}
            onDelete={(ids) => {
              const only =
                ids.length === 1 ? table.getRowModel().rowsById[ids[0] ?? ""] : undefined;
              setPendingDelete({ ids, task: only?.original });
            }}
          />
        }
      >
        {filterStyle === "plain" && (
          <DataTableToolbar table={table} searchPlaceholder="Search tasks…">
            {toolbarActions}
          </DataTableToolbar>
        )}
        {filterStyle === "advanced" && (
          <DataTableAdvancedToolbar
            table={table}
            searchPlaceholder="Search tasks…"
            actions={toolbarActions}
          >
            <DataTableFilterList table={table} />
            <DataTableSortList table={table} />
          </DataTableAdvancedToolbar>
        )}
        {filterStyle === "command" && (
          <DataTableAdvancedToolbar
            table={table}
            searchPlaceholder="Search tasks…"
            actions={
              <>
                <DataTableSortList table={table} />
                {toolbarActions}
              </>
            }
          >
            <DataTableFilterMenu table={table} />
          </DataTableAdvancedToolbar>
        )}
      </DataTable>
      <TaskDetailsSheet task={viewing} onOpenChange={(open) => !open && setViewing(null)} />
      <DataTableConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={
          pendingDelete?.task
            ? `Delete ${pendingDelete.task.code}?`
            : `Delete ${formatNumber(pendingDelete?.ids.length ?? 0)} tasks?`
        }
        description={
          pendingDelete?.task
            ? `“${pendingDelete.task.title}” will be removed. This can't be undone.`
            : "The selected tasks will be removed. This can't be undone."
        }
        onConfirm={() => (pendingDelete ? deleteTasks(pendingDelete) : undefined)}
      />
    </>
  );
}
