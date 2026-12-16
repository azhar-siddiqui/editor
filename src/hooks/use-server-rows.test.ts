// @vitest-environment happy-dom
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { toast } from "@/components/ui/toast";
import type { DataTableFetcher, DataTableQuery } from "@/lib/data-table/types";
import { useServerRows } from "./use-server-rows";

const QUERY: DataTableQuery = {
  page: 1,
  perPage: 20,
  sorting: [],
  filters: [],
  joinOperator: "and",
  globalFilter: "",
  utcOffsetMinutes: 0,
};

describe("useServerRows", () => {
  it("loads a page, then keeps it while the next one loads", async () => {
    const fetcher: DataTableFetcher<string> = {
      fetchPage: async (query) => ({
        rows: [`row ${query.page}`],
        pageCount: 3,
        totalCount: 3,
      }),
    };
    const { result, rerender } = renderHook(({ query }) => useServerRows(fetcher, query, true), {
      initialProps: { query: QUERY },
    });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.page?.rows).toEqual(["row 1"]));

    rerender({ query: { ...QUERY, page: 2 } });
    expect(result.current.isFetching).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.page?.rows).toEqual(["row 1"]);
    await waitFor(() => expect(result.current.page?.rows).toEqual(["row 2"]));
  });

  it("reports a failure inline and with a toast, and retries", async () => {
    const add = vi.spyOn(toast, "add");
    let fail = true;
    const fetcher: DataTableFetcher<string> = {
      fetchPage: async () => {
        if (fail) throw new Error("database is locked");
        return { rows: ["ok"], pageCount: 1, totalCount: 1 };
      },
    };
    const { result } = renderHook(() => useServerRows(fetcher, QUERY, true));
    await waitFor(() => expect(result.current.error?.message).toBe("database is locked"));
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error", description: "database is locked" }),
    );

    fail = false;
    result.current.refetch();
    await waitFor(() => expect(result.current.page?.rows).toEqual(["ok"]));
    expect(result.current.error).toBeNull();
    add.mockRestore();
  });
});
