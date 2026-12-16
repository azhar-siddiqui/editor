import { useCallback, useEffect, useState } from "react";

import type { DataTableFetcher, DataTablePage, DataTableQuery } from "@/lib/data-table/types";
import { toast } from "@/components/ui/toast";

interface Settled<TData> {
  /** Which request this answers: the query key plus the refetch count. */
  request: string;
  page?: DataTablePage<TData>;
  error?: Error;
}

/**
 * Fetches one page for a server-mode table whenever the query changes. Keeps showing the last
 * page while the next one loads, ignores responses to queries that are no longer current, and
 * keeps the error of a failed request until a retry or a new query.
 *
 * `fetcher` must be stable (create it once, e.g. with `useMemo` or at module level).
 */
export function useServerRows<TData>(
  fetcher: DataTableFetcher<TData> | undefined,
  query: DataTableQuery,
  enabled: boolean,
) {
  const key = JSON.stringify(query);
  const [attempt, setAttempt] = useState(0);
  const request = `${attempt}:${key}`;
  const [settled, setSettled] = useState<Settled<TData> | null>(null);
  // The last page that loaded, shown while a newer one is on its way.
  const [lastPage, setLastPage] = useState<DataTablePage<TData> | null>(null);

  useEffect(() => {
    if (!enabled || !fetcher) return;
    let current = true;
    fetcher.fetchPage(JSON.parse(key) as DataTableQuery).then(
      (page) => {
        if (!current) return;
        setSettled({ request, page });
        setLastPage(page);
      },
      (error: unknown) => {
        if (!current) return;
        const failure = error instanceof Error ? error : new Error(String(error));
        setSettled({ request, error: failure });
        // The table shows the error inline with Retry; the toast makes sure it's noticed.
        toast.add({ title: "Couldn't load rows", description: failure.message, type: "error" });
      },
    );
    return () => {
      current = false;
    };
  }, [enabled, fetcher, key, request]);

  const refetch = useCallback(() => setAttempt((count) => count + 1), []);
  const isActive = enabled && fetcher !== undefined;
  const isFetching = isActive && settled?.request !== request;

  return {
    page: lastPage,
    isFetching,
    /** Nothing to show yet. */
    isLoading: isFetching && lastPage === null,
    error: settled?.request === request ? (settled.error ?? null) : null,
    refetch,
  };
}
