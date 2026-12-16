import { cn } from "cn";

import {
  BODY_CELL_CLASS,
  HEAD_CELL_CLASS,
  TABLE_CLASS,
} from "@/components/data-table/data-table-classes";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface DataTableSkeletonProps {
  columnCount: number;
  rowCount?: number;
  /** Tailwind width classes per column, e.g. `["w-10", "w-24", ""]`. Missing entries fill. */
  cellWidths?: string[];
  /** Number of filter buttons to draw in the toolbar; 0 hides the toolbar. */
  filterCount?: number;
  withPagination?: boolean;
  className?: string;
}

/** The whole table (toolbar, grid, pagination) while its first data loads. */
export function DataTableSkeleton({
  columnCount,
  rowCount = 10,
  cellWidths = [],
  filterCount = 2,
  withPagination = true,
  className,
}: DataTableSkeletonProps) {
  const columns = Array.from({ length: columnCount }, (_, index) => ({
    key: `column-${index}`,
    width: cellWidths[index] ?? "",
  }));
  const rows = Array.from({ length: rowCount }, (_, index) => `row-${index}`);

  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-3", className)}
      aria-busy
      aria-label="Loading table"
    >
      {filterCount > 0 && (
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-60" />
          {Array.from({ length: filterCount }, (_, index) => (
            <Skeleton key={`filter-${String(index)}`} className="h-8 w-24" />
          ))}
          <Skeleton className="ml-auto h-8 w-20" />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <Table className={TABLE_CLASS}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((column) => (
                <TableHead key={column.key} className={cn(HEAD_CELL_CLASS, column.width)}>
                  <Skeleton className="h-4 w-full" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row} className="hover:bg-transparent">
                {columns.map((column) => (
                  <TableCell key={column.key} className={BODY_CELL_CLASS}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {withPagination && (
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-32" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-7 w-32" />
          </div>
        </div>
      )}
    </div>
  );
}
