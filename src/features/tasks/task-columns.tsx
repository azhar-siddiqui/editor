import type { ColumnDef } from "@tanstack/react-table";

import {
  actionsColumn,
  badgeColumn,
  dateColumn,
  numberColumn,
  selectColumn,
  textColumn,
} from "@/components/data-table/column-helpers";
import { Badge } from "@/components/ui/badge";
import type { DataTableRowAction, DataTableRowActionVariant } from "@/lib/data-table/types";
import { TASK_HOURS_RANGE, TASK_PRIORITY_OPTIONS, TASK_STATUS_OPTIONS, type Task } from "./data";

/** Row actions the demo implements; shared by the "…" menu and the right-click menu. */
export const TASK_ROW_ACTIONS: DataTableRowActionVariant[] = ["view", "duplicate", "delete"];

interface TaskColumnsOptions {
  onRowAction: (action: DataTableRowAction<Task>) => void;
}

export function getTaskColumns({ onRowAction }: TaskColumnsOptions): ColumnDef<Task>[] {
  return [
    selectColumn<Task>(),
    textColumn<Task>("code", {
      label: "Task",
      size: 110,
      cell: (task) => <span className="font-medium tabular-nums">{task.code}</span>,
    }),
    textColumn<Task>("title", {
      label: "Title",
      cell: (task) => (
        <span className="flex min-w-0 items-center gap-2">
          <Badge variant="outline" className="capitalize">
            {task.label}
          </Badge>
          <span className="truncate">{task.title}</span>
        </span>
      ),
    }),
    badgeColumn<Task>("status", { label: "Status", options: TASK_STATUS_OPTIONS }),
    badgeColumn<Task>("priority", { label: "Priority", options: TASK_PRIORITY_OPTIONS, size: 120 }),
    numberColumn<Task>("estimatedHours", {
      label: "Est. hours",
      unit: "hrs",
      range: TASK_HOURS_RANGE,
      size: 120,
    }),
    dateColumn<Task>("createdAt", { label: "Created", size: 130 }),
    actionsColumn<Task>({ onAction: onRowAction, actions: TASK_ROW_ACTIONS, showShortcuts: true }),
  ];
}
