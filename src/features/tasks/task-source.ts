import { createMemoryFetcher } from "@/lib/data-table/memory-fetcher";
import type { DataTableFetcher } from "@/lib/data-table/types";
import { canInvoke, createTauriFetcher, invokeCommand } from "@/lib/tauri/data-table-fetcher";
import { generateTasks, simulateSave, type Task } from "./data";

export type TaskPatch = Partial<Pick<Task, "status" | "priority">>;

/** Changes the demo can make, whichever source holds the tasks. */
export interface TaskMutations {
  update: (ids: string[], patch: TaskPatch) => Promise<void>;
  remove: (ids: string[]) => Promise<void>;
  duplicate: (task: Task) => Promise<void>;
}

export const DATABASE_TASK_COUNT = 50_000;

/** What `get_tasks` sends: dates as epoch milliseconds. */
interface TaskRow extends Omit<Task, "createdAt"> {
  createdAt: number;
}

/** A copy of a task with a new id and code, created now (like the Rust `duplicate_task`). */
export function copyTask(task: Task, count: number): Task {
  return {
    ...task,
    id: `${task.id}-copy-${count}`,
    code: `TASK-${String(1000 + count)}`,
    title: `${task.title} (copy)`,
    createdAt: new Date(),
  };
}

export interface DatabaseTaskSource {
  fetcher: DataTableFetcher<Task>;
  mutations: TaskMutations;
  /** True in the browser, where an in-memory stand-in plays the database. */
  simulated: boolean;
}

function createDesktopSource(): DatabaseTaskSource {
  return {
    simulated: false,
    fetcher: createTauriFetcher<TaskRow, Task>({
      pageCommand: "get_tasks",
      idsCommand: "get_task_ids",
      mapRow: (row) => ({ ...row, createdAt: new Date(row.createdAt) }),
    }),
    mutations: {
      update: async (ids, patch) => {
        await invokeCommand<number>("update_tasks", { ids, patch });
      },
      remove: async (ids) => {
        await invokeCommand<number>("delete_tasks", { ids });
      },
      duplicate: async (task) => {
        await invokeCommand<TaskRow>("duplicate_task", { id: task.id });
      },
    },
  };
}

/** Browser stand-in with the same query semantics (see createMemoryFetcher), generated lazily. */
function createSimulatedSource(): DatabaseTaskSource {
  let rows: Task[] | null = null;
  const all = () => {
    rows = rows ?? generateTasks(DATABASE_TASK_COUNT);
    return rows;
  };
  return {
    simulated: true,
    fetcher: createMemoryFetcher<Task>({
      getRows: all,
      getRowId: (task) => task.id,
      searchColumns: ["code", "title", "status", "priority"],
      facetColumns: ["status", "priority"],
      rangeColumns: ["estimatedHours"],
      latencyMs: 120,
    }),
    mutations: {
      update: async (ids, patch) => {
        await simulateSave();
        const selected = new Set(ids);
        rows = all().map((task) => (selected.has(task.id) ? { ...task, ...patch } : task));
      },
      remove: async (ids) => {
        await simulateSave();
        const doomed = new Set(ids);
        rows = all().filter((task) => !doomed.has(task.id));
      },
      duplicate: async (task) => {
        await simulateSave(200);
        const current = all();
        rows = [...current, copyTask(task, current.length)];
      },
    },
  };
}

/** The 50,000-task database: SQLite through Rust in the desktop app, simulated in the browser. */
export const databaseTasks: DatabaseTaskSource = canInvoke
  ? createDesktopSource()
  : createSimulatedSource();
