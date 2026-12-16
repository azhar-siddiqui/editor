import { IconCrown, IconMedal, IconUser } from "@tabler/icons-react";

import {
  badgeColumn,
  booleanColumn,
  currencyColumn,
  dateColumn,
  numberColumn,
  selectColumn,
  textColumn,
} from "@/components/data-table/column-helpers";
import type { Customer } from "./data";

/** The whole Customers table definition: one entry per column, built from the shared helpers. */
export const CUSTOMER_COLUMNS = [
  selectColumn<Customer>(),
  textColumn<Customer>("name", { label: "Name", size: 180 }),
  textColumn<Customer>("email", { label: "Email" }),
  badgeColumn<Customer>("tier", {
    label: "Tier",
    options: [
      { value: "member", label: "Member", icon: IconUser },
      { value: "silver", label: "Silver", icon: IconMedal, tone: "info" },
      { value: "gold", label: "Gold", icon: IconCrown, tone: "warning" },
    ],
  }),
  numberColumn<Customer>("visits", { label: "Visits", size: 100 }),
  currencyColumn<Customer>("totalSpent", { label: "Total spent", size: 130 }),
  dateColumn<Customer>("lastVisit", { label: "Last visit" }),
  booleanColumn<Customer>("marketing", {
    label: "Marketing",
    trueLabel: "Opted in",
    falseLabel: "No",
  }),
];
