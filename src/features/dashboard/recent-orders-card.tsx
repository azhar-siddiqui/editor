import { useState } from "react";
import {
  IconArrowRight,
  IconCash,
  IconCircleCheck,
  IconClock,
  IconCreditCard,
  IconDots,
  IconPrinter,
  IconReceipt,
  IconReceiptOff,
  IconReceiptRefund,
  IconUser,
  IconWallet,
  type Icon,
} from "@tabler/icons-react";
import { cn } from "cn";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency, formatNumber } from "@/lib/format";
import { recentOrders, type Order, type OrderStatus } from "./data";

const STATUS: Record<OrderStatus, { label: string; icon: Icon; className: string }> = {
  paid: {
    label: "Paid",
    icon: IconCircleCheck,
    className: "border-success/25 bg-success/10 text-success",
  },
  pending: {
    label: "Pending",
    icon: IconClock,
    className: "border-warning/25 bg-warning/10 text-warning",
  },
  refunded: {
    label: "Refunded",
    icon: IconReceiptRefund,
    className: "border-destructive/25 bg-destructive/10 text-destructive",
  },
};

const PAYMENT_ICON: Record<Order["payment"], Icon> = {
  Card: IconCreditCard,
  Cash: IconCash,
  Wallet: IconWallet,
};

type Filter = "all" | OrderStatus;
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "refunded", label: "Refunded" },
];

/** Net sales shown in the header: refunded orders don't count. */
const netTotal = recentOrders
  .filter((o) => o.status !== "refunded")
  .reduce((sum, o) => sum + o.total, 0);

export function RecentOrdersCard() {
  const [filter, setFilter] = useState<Filter>("all");
  const count = (f: Filter) =>
    f === "all" ? recentOrders.length : recentOrders.filter((o) => o.status === f).length;
  const orders = filter === "all" ? recentOrders : recentOrders.filter((o) => o.status === filter);

  return (
    <Card className="gap-0 pb-0 lg:col-span-3">
      <CardHeader className="pb-4">
        <CardTitle>Recent orders</CardTitle>
        <CardDescription>
          Last {recentOrders.length} sales on this register ·{" "}
          <span className="font-medium text-foreground tabular-nums">
            {formatCurrency(netTotal)}
          </span>{" "}
          net
        </CardDescription>
        <CardAction>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList aria-label="Filter orders by status">
              {FILTERS.map((f) => (
                <TabsTrigger key={f.value} value={f.value} className="px-2.5">
                  {f.label}
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {count(f.value)}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>

      <CardContent className="px-0">
        {orders.length === 0 ? (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconReceiptOff />
              </EmptyMedia>
              <EmptyTitle>No {filter} orders</EmptyTitle>
              <EmptyDescription>Orders with this status will show up here.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table className="[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4">
            <TableHeader className="bg-muted/50 [&_tr]:border-0">
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-9 text-xs text-muted-foreground">Customer</TableHead>
                <TableHead className="h-9 text-xs text-muted-foreground">Payment</TableHead>
                <TableHead className="h-9 text-xs text-muted-foreground">Status</TableHead>
                <TableHead className="h-9 text-right text-xs text-muted-foreground">
                  Total
                </TableHead>
                <TableHead className="h-9 w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="[&_tr]:border-border/50">
              {orders.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <CardFooter className="justify-between border-border/50 bg-transparent py-2.5 text-xs text-muted-foreground">
        <span>
          Showing {orders.length} of {formatNumber(recentOrders.length)} recent orders
        </span>
        <Button variant="ghost" size="sm" className="-mr-1.5">
          View all orders
          <IconArrowRight data-icon="inline-end" />
        </Button>
      </CardFooter>
    </Card>
  );
}

function OrderRow({ order }: { order: Order }) {
  const status = STATUS[order.status];
  const PaymentIcon = PAYMENT_ICON[order.payment];
  const refunded = order.status === "refunded";

  return (
    <TableRow>
      {/* Customer + order meta: who, which order, when, how many items */}
      <TableCell className="py-2.5">
        <div className="flex items-center gap-3">
          <Avatar className="after:hidden">
            <AvatarFallback
              className={cn(
                "text-xs font-medium",
                order.customer ? "bg-accent text-accent-foreground" : "text-muted-foreground",
              )}
            >
              {order.customer ? initials(order.customer) : <IconUser className="size-4" />}
            </AvatarFallback>
          </Avatar>
          <div className="grid min-w-0 gap-0.5">
            <span
              className={cn(
                "truncate font-medium",
                !order.customer && "font-normal text-muted-foreground",
              )}
            >
              {order.customer ?? "Walk-in customer"}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {order.id} · {order.time} · {order.items} {order.items === 1 ? "item" : "items"}
            </span>
          </div>
        </div>
      </TableCell>

      <TableCell>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <PaymentIcon className="size-4" />
          {order.payment}
        </span>
      </TableCell>

      <TableCell>
        <Badge variant="outline" className={status.className}>
          <status.icon />
          {status.label}
        </Badge>
      </TableCell>

      <TableCell
        className={cn(
          "text-right font-semibold tabular-nums",
          refunded && "font-normal text-muted-foreground line-through",
        )}
      >
        {formatCurrency(order.total)}
      </TableCell>

      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Actions for order ${order.id}`}
                className="text-muted-foreground"
              >
                <IconDots />
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem>
              <IconReceipt /> View receipt
            </DropdownMenuItem>
            <DropdownMenuItem>
              <IconPrinter /> Print receipt
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={refunded}>
              <IconReceiptRefund /> Refund order
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
