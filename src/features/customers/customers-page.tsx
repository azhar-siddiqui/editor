import { useState } from "react";

import { useLayout } from "@/components/appearance/appearance-provider";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableExportMenu } from "@/components/data-table/data-table-export-menu";
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useDataTable } from "@/hooks/use-data-table";
import { formatNumber } from "@/lib/format";
import { CUSTOMER_COLUMNS } from "./customers-columns";
import { generateCustomers, type Customer } from "./data";

const INITIAL_STATE = { sorting: [{ id: "lastVisit", desc: true }] };

/** Customer list: the shared data table with a columns file and nothing else. */
export function CustomersPage() {
  const layout = useLayout();
  const [customers] = useState(() => generateCustomers(250));
  const { table, isReady } = useDataTable<Customer>({
    id: "customers",
    columns: CUSTOMER_COLUMNS,
    data: customers,
    getRowId: (customer) => customer.id,
    initialState: INITIAL_STATE,
  });

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 p-6">
      <header className="flex items-center gap-3">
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
          <h1 className="text-xl font-semibold tracking-tight">Customers</h1>
          <p className="truncate text-sm text-muted-foreground">
            {formatNumber(customers.length)} customers · sample data
          </p>
        </div>
      </header>
      {isReady ? (
        <DataTable table={table} commandGroup="Customers">
          <DataTableToolbar table={table} searchPlaceholder="Search…">
            <DataTableExportMenu table={table} />
          </DataTableToolbar>
        </DataTable>
      ) : (
        <DataTableSkeleton columnCount={CUSTOMER_COLUMNS.length} filterCount={4} />
      )}
    </div>
  );
}
