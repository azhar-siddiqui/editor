// Static sample data for the dashboard. Replace with real queries when the backend exists.

export type HourlySales = { hour: string; revenue: number; orders: number };

export const hourlySales: HourlySales[] = [
  { hour: "8 AM", revenue: 182.4, orders: 9 },
  { hour: "9 AM", revenue: 356.1, orders: 17 },
  { hour: "10 AM", revenue: 498.75, orders: 22 },
  { hour: "11 AM", revenue: 612.3, orders: 26 },
  { hour: "12 PM", revenue: 948.6, orders: 41 },
  { hour: "1 PM", revenue: 1024.15, orders: 44 },
  { hour: "2 PM", revenue: 701.9, orders: 29 },
  { hour: "3 PM", revenue: 534.2, orders: 23 },
  { hour: "4 PM", revenue: 588.45, orders: 25 },
  { hour: "5 PM", revenue: 812.7, orders: 34 },
  { hour: "6 PM", revenue: 905.35, orders: 38 },
  { hour: "7 PM", revenue: 643.8, orders: 27 },
  { hour: "8 PM", revenue: 371.55, orders: 16 },
  { hour: "9 PM", revenue: 164.25, orders: 8 },
];

/** Same metrics for yesterday, used for the "vs yesterday" comparison. */
export const yesterday = { revenue: 7612.4, orders: 341, itemsSold: 812 };
export const today = {
  revenue: hourlySales.reduce((sum, h) => sum + h.revenue, 0),
  orders: hourlySales.reduce((sum, h) => sum + h.orders, 0),
  itemsSold: 903,
};

export type OrderStatus = "paid" | "pending" | "refunded";

export type Order = {
  id: string;
  /** `null` for walk-in (anonymous) sales. */
  customer: string | null;
  time: string;
  items: number;
  payment: "Card" | "Cash" | "Wallet";
  status: OrderStatus;
  total: number;
};

export const recentOrders: Order[] = [
  {
    id: "#1048",
    customer: null,
    time: "9:42 PM",
    items: 3,
    payment: "Card",
    status: "paid",
    total: 24.5,
  },
  {
    id: "#1047",
    customer: "Maya Chen",
    time: "9:31 PM",
    items: 7,
    payment: "Wallet",
    status: "paid",
    total: 86.2,
  },
  {
    id: "#1046",
    customer: null,
    time: "9:18 PM",
    items: 1,
    payment: "Cash",
    status: "paid",
    total: 4.75,
  },
  {
    id: "#1045",
    customer: "Jordan Lee",
    time: "9:05 PM",
    items: 4,
    payment: "Card",
    status: "pending",
    total: 41.9,
  },
  {
    id: "#1044",
    customer: "Sam Rivera",
    time: "8:52 PM",
    items: 2,
    payment: "Card",
    status: "refunded",
    total: 18,
  },
  {
    id: "#1043",
    customer: null,
    time: "8:40 PM",
    items: 5,
    payment: "Cash",
    status: "paid",
    total: 52.35,
  },
];

export type StockItem = { name: string; sku: string; inStock: number; reorderAt: number };

export const lowStock: StockItem[] = [
  { name: "Oat Milk 1L", sku: "DRK-0142", inStock: 4, reorderAt: 20 },
  { name: "Espresso Beans 1kg", sku: "COF-0007", inStock: 6, reorderAt: 15 },
  { name: "Paper Cups 12oz", sku: "SUP-0310", inStock: 45, reorderAt: 200 },
  { name: "Croissant (frozen)", sku: "BAK-0021", inStock: 9, reorderAt: 24 },
];
