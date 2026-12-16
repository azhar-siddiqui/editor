import {
  IconCash,
  IconChartBar,
  IconLayoutDashboard,
  IconListCheck,
  IconPackage,
  IconReceipt,
  IconSettings,
  IconTags,
  IconUsers,
  type Icon,
} from "@tabler/icons-react";

/** App navigation, shared by the sidebar, the top nav, the dock and the command palette. */
export type PageId =
  | "dashboard"
  | "register"
  | "orders"
  | "customers"
  | "products"
  | "inventory"
  | "reports"
  | "tasks"
  | "settings";

/** A page's route path. Every page lives at `/<id>` (see `src/router.tsx`). */
export type PagePath = `/${PageId}`;

export type NavItem = { id: PageId; title: string; icon: Icon; badge?: string };
export type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Store",
    items: [
      { id: "dashboard", title: "Dashboard", icon: IconLayoutDashboard },
      { id: "register", title: "Register", icon: IconCash },
      { id: "orders", title: "Orders", icon: IconReceipt, badge: "3" },
      { id: "customers", title: "Customers", icon: IconUsers },
    ],
  },
  {
    label: "Manage",
    items: [
      { id: "products", title: "Products", icon: IconTags },
      { id: "inventory", title: "Inventory", icon: IconPackage },
      { id: "reports", title: "Reports", icon: IconChartBar },
      { id: "tasks", title: "Tasks", icon: IconListCheck },
      { id: "settings", title: "Settings", icon: IconSettings },
    ],
  },
];

/** Every page in order. Page n (1-based) opens with ⌘n / Ctrl+n. */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export const DEFAULT_PAGE: PageId = "dashboard";

export function pagePath(id: PageId): PagePath {
  return `/${id}`;
}

/** The nav item a path belongs to (`/orders/123` → Orders), or undefined for unknown paths. */
export function pageForPath(pathname: string) {
  return NAV_ITEMS.find((item) => {
    const path = pagePath(item.id);
    return pathname === path || pathname.startsWith(`${path}/`);
  });
}

/** The page's keyboard shortcut number (1–9), or undefined past the ninth page. */
export function pageShortcut(id: PageId) {
  const n = NAV_ITEMS.findIndex((item) => item.id === id) + 1;
  return n >= 1 && n <= 9 ? String(n) : undefined;
}
