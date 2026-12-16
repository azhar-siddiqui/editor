import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { formatCompactCurrency, formatCurrency, formatNumber } from "@/lib/format";
import { hourlySales, type HourlySales } from "./data";

const chartConfig = {
  revenue: { label: "Revenue", color: "var(--primary)" },
} satisfies ChartConfig;

export function SalesChart() {
  const peak = hourlySales.reduce((best, h) => (h.revenue > best.revenue ? h : best));

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Sales by hour</CardTitle>
        <CardDescription>
          Today · busiest hour {peak.hour} ({formatCurrency(peak.revenue)})
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
          <BarChart data={hourlySales} margin={{ left: 0, right: 0, top: 8 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="hour"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width="auto"
              tickFormatter={(v: number) => formatCompactCurrency(v)}
            />
            <ChartTooltip cursor={{ className: "fill-muted" }} content={<SalesTooltip />} />
            <Bar
              dataKey="revenue"
              fill="var(--color-revenue)"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function SalesTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: HourlySales }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="grid min-w-36 gap-1.5 rounded-lg bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md ring-1 ring-foreground/10">
      <span className="font-medium">{point.hour}</span>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Revenue</span>
        <span className="font-medium tabular-nums">{formatCurrency(point.revenue)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Orders</span>
        <span className="font-medium tabular-nums">{formatNumber(point.orders)}</span>
      </div>
    </div>
  );
}
