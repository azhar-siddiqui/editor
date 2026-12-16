import { IconAlertTriangle } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatNumber } from "@/lib/format";
import { lowStock } from "./data";

export function LowStockCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Low stock</CardTitle>
        <CardDescription>{lowStock.length} items below reorder level</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm">
            Reorder
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4">
        {lowStock.map((item) => {
          const ratio = item.inStock / item.reorderAt;
          const critical = ratio < 0.3;
          return (
            <div key={item.sku} className="grid gap-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.sku}</p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    critical
                      ? "border-destructive/30 bg-destructive/10 text-destructive"
                      : "border-warning/30 bg-warning/10 text-warning"
                  }
                >
                  <IconAlertTriangle />
                  {formatNumber(item.inStock)} left
                </Badge>
              </div>
              <Progress
                value={Math.round(ratio * 100)}
                aria-label={`${item.name}: ${item.inStock} of ${item.reorderAt}`}
                className={
                  critical
                    ? "**:data-[slot=progress-indicator]:bg-destructive"
                    : "**:data-[slot=progress-indicator]:bg-warning"
                }
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
