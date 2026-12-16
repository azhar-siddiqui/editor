import {
  IconArrowDown,
  IconArrowRight,
  IconArrowUp,
  IconCircle,
  IconCircleCheck,
  IconCircleX,
  IconProgress,
} from "@tabler/icons-react";
import { subDays, subMinutes } from "date-fns";

import type { Option } from "@/lib/data-table/types";
import { pick, seededRandom } from "@/lib/random";

export type TaskStatus = "todo" | "in-progress" | "done" | "canceled";
export type TaskPriority = "low" | "medium" | "high";
export type TaskLabel = "bug" | "feature" | "enhancement" | "documentation";

export interface Task {
  id: string;
  code: string;
  title: string;
  label: TaskLabel;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedHours: number;
  createdAt: Date;
}

export const TASK_STATUS_OPTIONS: Option[] = [
  { value: "todo", label: "Todo", icon: IconCircle, tone: "neutral" },
  { value: "in-progress", label: "In progress", icon: IconProgress, tone: "info" },
  { value: "done", label: "Done", icon: IconCircleCheck, tone: "success" },
  { value: "canceled", label: "Canceled", icon: IconCircleX, tone: "destructive" },
];

export const TASK_PRIORITY_OPTIONS: Option[] = [
  { value: "low", label: "Low", icon: IconArrowDown, tone: "neutral" },
  { value: "medium", label: "Medium", icon: IconArrowRight, tone: "warning" },
  { value: "high", label: "High", icon: IconArrowUp, tone: "destructive" },
];

export const TASK_LABELS: TaskLabel[] = ["bug", "feature", "enhancement", "documentation"];

export const TASK_HOURS_RANGE: [number, number] = [0, 24];

const VERBS = ["Fix", "Add", "Refactor", "Document", "Speed up", "Redesign", "Test", "Audit"];
const SUBJECTS = [
  "receipt printing",
  "barcode scanner input",
  "cash drawer kick",
  "refund flow",
  "loyalty points",
  "end-of-day report",
  "tax rounding",
  "offline sync",
  "split payments",
  "low stock alerts",
  "customer lookup",
  "discount codes",
];
const STATUSES: TaskStatus[] = ["todo", "in-progress", "done", "canceled"];
const PRIORITIES: TaskPriority[] = ["low", "medium", "high"];

/** Deterministic mock tasks for the demo table. */
export function generateTasks(count: number, seed = 42): Task[] {
  const next = seededRandom(seed);
  const now = new Date();
  return Array.from({ length: count }, (_, index) => ({
    id: `task-${index + 1}`,
    code: `TASK-${String(1000 + index)}`,
    title: `${pick(VERBS, next)} ${pick(SUBJECTS, next)}`,
    label: pick(TASK_LABELS, next),
    status: pick(STATUSES, next),
    priority: pick(PRIORITIES, next),
    estimatedHours: Math.round(next() * TASK_HOURS_RANGE[1] * 2) / 2,
    createdAt: subMinutes(subDays(now, Math.floor(next() * 180)), Math.floor(next() * 1440)),
  }));
}

/** Pretend round trip so the demo's pending states are visible. Tasks have no backend yet. */
export function simulateSave(ms = 500) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
