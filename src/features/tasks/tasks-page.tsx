import { useLayout } from "@/components/appearance/appearance-provider";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { IconFlask } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePersistedState } from "@/hooks/use-persisted-state";
import type { FilterStyle } from "@/lib/data-table/types";
import { formatNumber } from "@/lib/format";
import { DATABASE_TASK_COUNT, databaseTasks } from "./task-source";
import { TasksTable, type TaskSource } from "./tasks-table";

const SOURCES: { value: TaskSource; label: string }[] = [
  { value: "memory", label: "Memory · 1,000" },
  { value: "memory-large", label: "Memory · 50,000" },
  { value: "database", label: "Database · 50,000" },
];

const SOURCE_DESCRIPTION: Record<TaskSource, string> = {
  memory: "1,000 tasks in memory · client mode",
  "memory-large": `${formatNumber(DATABASE_TASK_COUNT)} tasks in memory · client mode`,
  database: databaseTasks.simulated
    ? `${formatNumber(DATABASE_TASK_COUNT)} tasks · server mode (simulated in the browser)`
    : `${formatNumber(DATABASE_TASK_COUNT)} tasks in SQLite · server mode`,
};

const SOURCE_SHORT_LABEL: Record<TaskSource, string> = {
  memory: "Memory",
  "memory-large": "Memory 50k",
  database: "Database",
};

const FILTER_STYLES: { value: FilterStyle; label: string }[] = [
  { value: "plain", label: "Plain" },
  { value: "advanced", label: "Advanced" },
  { value: "command", label: "Command" },
];

/** Demo screen for the shared data table. Fills the window; the table scrolls on its own. */
export function TasksPage() {
  const layout = useLayout();
  const [filterStyle, setFilterStyle] = usePersistedState<FilterStyle>(
    "pos-tasks-filter-style",
    "plain",
  );
  const [source, setSource] = usePersistedState<TaskSource>("pos-tasks-source", "memory");

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 p-6">
      <header className="flex items-center gap-3">
        {layout.sidebarToggle && (
          <>
            <SidebarTrigger className="-ml-1.5" />
            <Separator
              orientation="vertical"
              className="data-vertical:h-5 data-vertical:self-center"
            />
          </>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight">Tasks</h1>
          <p className="truncate text-sm text-muted-foreground">{SOURCE_DESCRIPTION[source]}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            <IconFlask data-icon="inline-start" />
            Demo
            <span className="text-muted-foreground">
              {SOURCE_SHORT_LABEL[source]} ·{" "}
              {FILTER_STYLES.find((style) => style.value === filterStyle)?.label}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuRadioGroup
              value={source}
              onValueChange={(value: string) => {
                const next = SOURCES.find((option) => option.value === value);
                if (next) setSource(next.value);
              }}
            >
              <DropdownMenuLabel>Data source</DropdownMenuLabel>
              {SOURCES.map((option) => (
                <DropdownMenuRadioItem key={option.value} value={option.value} closeOnClick>
                  {option.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={filterStyle}
              onValueChange={(value: string) => {
                const next = FILTER_STYLES.find((style) => style.value === value);
                if (next) setFilterStyle(next.value);
              }}
            >
              <DropdownMenuLabel>Filter style</DropdownMenuLabel>
              {FILTER_STYLES.map((style) => (
                <DropdownMenuRadioItem key={style.value} value={style.value} closeOnClick>
                  {style.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <TasksTable key={source} filterStyle={filterStyle} source={source} />
    </div>
  );
}
