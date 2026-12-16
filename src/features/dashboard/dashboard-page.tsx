import { format } from "date-fns";
import { useState } from "react";
import {
  IconCash,
  IconDownload,
  IconPackage,
  IconPlus,
  IconReceipt,
  IconShoppingCart,
} from "@tabler/icons-react";

import { useLayout } from "@/components/appearance/appearance-provider";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { formatCurrency, formatNumber } from "@/lib/format";
import { today, yesterday } from "./data";
import { LowStockCard } from "./low-stock-card";
import { RecentOrdersCard } from "./recent-orders-card";
import { SalesChart } from "./sales-chart";
import { StatCard } from "./stat-card";

const change = (now: number, before: number) => (now - before) / before;

export function DashboardPage() {
  const layout = useLayout();
  // Read the clock once per mount, not on every render.
  const [now] = useState(() => new Date());
  const avgOrder = today.revenue / today.orders;
  const avgOrderYesterday = yesterday.revenue / yesterday.orders;

  return (
    <div className="flex flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center gap-3">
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
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">{format(now, "EEEE, MMMM d")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline">
            <IconDownload data-icon="inline-start" />
            Export
          </Button>
          <Button>
            <IconPlus data-icon="inline-start" />
            New sale
          </Button>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4" aria-label="Today's summary">
        <StatCard
          label="Revenue"
          icon={IconCash}
          value={formatCurrency(today.revenue)}
          change={change(today.revenue, yesterday.revenue)}
        />
        <StatCard
          label="Orders"
          icon={IconReceipt}
          value={formatNumber(today.orders)}
          change={change(today.orders, yesterday.orders)}
        />
        <StatCard
          label="Average order"
          icon={IconShoppingCart}
          value={formatCurrency(avgOrder)}
          change={change(avgOrder, avgOrderYesterday)}
        />
        <StatCard
          label="Items sold"
          icon={IconPackage}
          value={formatNumber(today.itemsSold)}
          change={change(today.itemsSold, yesterday.itemsSold)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <SalesChart />
        <LowStockCard />
        <RecentOrdersCard />
      </section>
    </div>
  );
}
