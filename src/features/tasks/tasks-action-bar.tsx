import type { Table } from "@tanstack/react-table";
import { IconArrowUp, IconCircleCheck, IconTrash } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";

import {
  DataTableActionBar,
  DataTableActionBarAction,
} from "@/components/data-table/data-table-action-bar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Option } from "@/lib/data-table/types";
import { TASK_PRIORITY_OPTIONS, TASK_STATUS_OPTIONS, type Task } from "./data";

type Patch = Partial<Pick<Task, "status" | "priority">>;

interface TasksActionBarProps {
  table: Table<Task>;
  onUpdate: (ids: string[], patch: Patch) => Promise<void>;
  /** Asks for confirmation; the screen owns the dialog. */
  onDelete: (ids: string[]) => void;
}

/** Bulk actions for selected tasks: set status, set priority, delete. */
export function TasksActionBar({ table, onUpdate, onDelete }: TasksActionBarProps) {
  const [pending, setPending] = useState<"status" | "priority" | null>(null);
  const ids = Object.keys(table.getState().rowSelection);

  const update = async (field: "status" | "priority", patch: Patch) => {
    setPending(field);
    try {
      await onUpdate(ids, patch);
    } finally {
      setPending(null);
    }
  };

  return (
    <DataTableActionBar table={table}>
      <OptionsMenu
        label="Status"
        icon={<IconCircleCheck data-icon="inline-start" />}
        options={TASK_STATUS_OPTIONS}
        isPending={pending === "status"}
        disabled={pending === "priority"}
        onPick={(value) => void update("status", { status: value as Task["status"] })}
      />
      <OptionsMenu
        label="Priority"
        icon={<IconArrowUp data-icon="inline-start" />}
        options={TASK_PRIORITY_OPTIONS}
        isPending={pending === "priority"}
        disabled={pending === "status"}
        onPick={(value) => void update("priority", { priority: value as Task["priority"] })}
      />
      <DataTableActionBarAction
        variant="destructive"
        tooltip="Delete selected tasks"
        disabled={pending !== null}
        onClick={() => onDelete(ids)}
      >
        <IconTrash data-icon="inline-start" />
        Delete
      </DataTableActionBarAction>
    </DataTableActionBar>
  );
}

function OptionsMenu({
  label,
  icon,
  options,
  isPending,
  disabled,
  onPick,
}: {
  label: string;
  icon: ReactNode;
  options: Option[];
  isPending: boolean;
  disabled: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<DataTableActionBarAction isPending={isPending} disabled={disabled} />}
      >
        {!isPending && icon}
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-40">
        {options.map((option) => (
          <DropdownMenuItem key={option.value} onClick={() => onPick(option.value)}>
            {option.icon && <option.icon />}
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
