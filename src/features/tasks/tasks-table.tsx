import { useCallback, useMemo, useState } from "react";

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton";
import { useDataTable } from "@/hooks/use-data-table";
import type { DataTableFetcher, FilterStyle } from "@/lib/data-table/types";
import { generateTasks, simulateSave, type Task } from "./data";
import { copyTask, databaseTasks, type TaskMutations } from "./task-source";
import { TasksTableView, useTasksScreen } from "./tasks-table-view";

export type TaskSource = "memory" | "memory-large" | "database";

/** Client mode at scale: as many rows as the database demo, all in memory. */
const LARGE_MEMORY_COUNT = 50_000;

const INITIAL_STATE = { sorting: [{ id: "createdAt", desc: true }] };

interface TasksTableProps {
  filterStyle: FilterStyle;
  source: TaskSource;
}

/** The Tasks demo: client mode over 1,000 or 50,000 tasks in memory, or server mode. */
export function TasksTable({ filterStyle, source }: TasksTableProps) {
  switch (source) {
    case "database":
      return <DatabaseTasksTable filterStyle={filterStyle} />;
    case "memory-large":
      return (
        <MemoryTasksTable id="tasks-large" count={LARGE_MEMORY_COUNT} filterStyle={filterStyle} />
      );
    case "memory":
      return <MemoryTasksTable id="tasks" count={1000} filterStyle={filterStyle} />;
  }
}

/** Client mode: every row in memory; filtering, sorting and paging run in the browser. */
function MemoryTasksTable({
  id,
  count,
  filterStyle,
}: {
  id: string;
  count: number;
  filterStyle: FilterStyle;
}) {
  const [tasks, setTasks] = useState(() => generateTasks(count));
  const mutations = useMemo<TaskMutations>(
    () => ({
      update: async (ids, patch) => {
        await simulateSave();
        const selected = new Set(ids);
        setTasks((current) =>
          current.map((task) => (selected.has(task.id) ? { ...task, ...patch } : task)),
        );
      },
      remove: async (ids) => {
        await simulateSave();
        const doomed = new Set(ids);
        setTasks((current) => current.filter((task) => !doomed.has(task.id)));
      },
      duplicate: async (task) => {
        setTasks((current) => {
          const index = current.findIndex((t) => t.id === task.id);
          const copy = copyTask(task, current.length);
          return [...current.slice(0, index + 1), copy, ...current.slice(index + 1)];
        });
      },
    }),
    [],
  );
  const screen = useTasksScreen(mutations);
  const { table, isReady } = useDataTable<Task>({
    id,
    columns: screen.columns,
    data: tasks,
    getRowId: (task) => task.id,
    initialState: INITIAL_STATE,
  });

  // Saved layout loads asynchronously on first open; avoid flashing the default layout.
  if (!isReady) return <DataTableSkeleton columnCount={screen.columns.length} filterCount={3} />;
  return (
    <TasksTableView table={table} screen={screen} mutations={mutations} filterStyle={filterStyle} />
  );
}

/** Server mode: one page at a time from SQLite (desktop) or the browser stand-in. */
function DatabaseTasksTable({ filterStyle }: { filterStyle: FilterStyle }) {
  const { mutations } = databaseTasks;
  // A new fetcher object after each change makes the table load the current page again.
  const [fetcher, setFetcher] = useState<DataTableFetcher<Task>>(() => ({
    ...databaseTasks.fetcher,
  }));
  const onChanged = useCallback(() => setFetcher({ ...databaseTasks.fetcher }), []);

  const screen = useTasksScreen(mutations, onChanged);
  const { table, isReady } = useDataTable<Task>({
    id: "tasks-db",
    columns: screen.columns,
    fetcher,
    getRowId: (task) => task.id,
    initialState: INITIAL_STATE,
  });

  if (!isReady) return <DataTableSkeleton columnCount={screen.columns.length} filterCount={3} />;
  return (
    <TasksTableView
      table={table}
      screen={screen}
      mutations={mutations}
      filterStyle={filterStyle}
      onChanged={onChanged}
    />
  );
}
