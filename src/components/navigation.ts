import {
  IconCash,
  IconChartBar,
  IconLayoutDashboard,
  IconPackage,
  IconReceipt,
  IconSettings,
  IconTags,
  IconUsers,
  type Icon,
} from "@tabler/icons-react";

/** App navigation, shared by the sidebar and the top-nav layout. */
export type NavItem = { title: string; icon: Icon; active?: boolean; badge?: string };
export type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Store",
    items: [
      { title: "Dashboard", icon: IconLayoutDashboard, active: true },
      { title: "Register", icon: IconCash },
      { title: "Orders", icon: IconReceipt, badge: "3" },
      { title: "Customers", icon: IconUsers },
    ],
  },
  {
    label: "Manage",
    items: [
      { title: "Products", icon: IconTags },
      { title: "Inventory", icon: IconPackage },
      { title: "Reports", icon: IconChartBar },
      { title: "Settings", icon: IconSettings },
    ],
  },
];
