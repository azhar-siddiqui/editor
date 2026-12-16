import { IconArrowDownRight, IconArrowUpRight, type Icon } from "@tabler/icons-react";
import { cn } from "cn";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatChange } from "@/lib/format";

type StatCardProps = {
  label: string;
  value: string;
  icon: Icon;
  /** Ratio vs the comparison period, e.g. 0.12 for +12%. */
  change: number;
  comparison?: string;
};

export function StatCard({
  label,
  value,
  icon: Icon,
  change,
  comparison = "vs yesterday",
}: StatCardProps) {
  const up = change >= 0;
  const Trend = up ? IconArrowUpRight : IconArrowDownRight;

  return (
    <Card>
      <CardHeader className="gap-3">
        <CardDescription className="flex items-center justify-between">
          {label}
          <Icon className="size-4" />
        </CardDescription>
        <CardTitle className="text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </CardTitle>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-medium tabular-nums",
              up ? "text-success" : "text-destructive",
            )}
          >
            <Trend className="size-3.5" />
            {formatChange(change)}
          </span>
          {comparison}
        </p>
      </CardHeader>
    </Card>
  );
}
