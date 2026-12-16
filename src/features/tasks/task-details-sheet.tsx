import { format } from "date-fns";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatNumber } from "@/lib/format";
import { TASK_PRIORITY_OPTIONS, TASK_STATUS_OPTIONS, type Task } from "./data";

interface TaskDetailsSheetProps {
  task: Task | null;
  onOpenChange: (open: boolean) => void;
}

function optionLabel(options: { value: string; label: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

/** Read-only task details, opened by double-clicking a row or choosing "View". */
export function TaskDetailsSheet({ task, onOpenChange }: TaskDetailsSheetProps) {
  return (
    <Sheet open={task !== null} onOpenChange={onOpenChange}>
      <SheetContent>
        {task && (
          <>
            <SheetHeader>
              <SheetDescription className="tabular-nums">{task.code}</SheetDescription>
              <SheetTitle>{task.title}</SheetTitle>
            </SheetHeader>
            <dl className="grid grid-cols-3 gap-x-4 gap-y-3 px-4 text-sm">
              <Detail label="Label">
                <Badge variant="outline" className="capitalize">
                  {task.label}
                </Badge>
              </Detail>
              <Detail label="Status">{optionLabel(TASK_STATUS_OPTIONS, task.status)}</Detail>
              <Detail label="Priority">{optionLabel(TASK_PRIORITY_OPTIONS, task.priority)}</Detail>
              <Detail label="Estimate">
                <span className="tabular-nums">{formatNumber(task.estimatedHours)} hrs</span>
              </Detail>
              <Detail label="Created">
                <span className="tabular-nums">{format(task.createdAt, "PPp")}</span>
              </Detail>
            </dl>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2">{children}</dd>
    </>
  );
}
