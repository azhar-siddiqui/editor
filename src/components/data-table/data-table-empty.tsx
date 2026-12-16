import type { Table } from "@tanstack/react-table";
import { IconFilterOff, IconTableOff } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { isTableFiltered, resetTableFilters } from "@/lib/data-table/filter-feature";

interface DataTableEmptyProps<TData> {
  table: Table<TData>;
  /** Shown when there is no data at all (nothing is filtered), e.g. a "New task" button. */
  action?: ReactNode;
  title?: string;
  description?: string;
}

/** "No results" with a way out: clear the filters if any are set, otherwise the screen's action. */
export function DataTableEmpty<TData>({
  table,
  action,
  title = "No results",
  description,
}: DataTableEmptyProps<TData>) {
  const isFiltered = isTableFiltered(table);

  return (
    <Empty className="py-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">{isFiltered ? <IconFilterOff /> : <IconTableOff />}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>
          {description ??
            (isFiltered ? "No rows match the current filters." : "There's nothing here yet.")}
        </EmptyDescription>
      </EmptyHeader>
      {(isFiltered || action) && (
        <EmptyContent>
          {isFiltered ? (
            <Button variant="outline" onClick={() => resetTableFilters(table)}>
              Clear filters
            </Button>
          ) : (
            action
          )}
        </EmptyContent>
      )}
    </Empty>
  );
}
