// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { badgeColumn, textColumn } from "@/components/data-table/column-helpers";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { useDataTable } from "@/hooks/use-data-table";

interface Product {
  id: string;
  name: string;
  status: string;
}

const PRODUCTS: Product[] = [
  { id: "p1", name: "Masala chai", status: "active" },
  { id: "p2", name: "Cold brew", status: "active" },
  { id: "p3", name: "Chai latte", status: "archived" },
];

const COLUMNS = [
  textColumn<Product>("name", { label: "Name" }),
  badgeColumn<Product>("status", {
    label: "Status",
    options: [
      { value: "active", label: "Active", tone: "success" },
      { value: "archived", label: "Archived" },
    ],
  }),
];

/** Each test uses its own `id`: table state lives in a module-level store for the session. */
function ProductsTable({ id }: { id: string }) {
  const { table } = useDataTable<Product>({
    id,
    columns: COLUMNS,
    data: PRODUCTS,
    getRowId: (product) => product.id,
  });
  return (
    <DataTable table={table}>
      <DataTableToolbar table={table} debounceMs={0} />
    </DataTable>
  );
}

const bodyRows = () =>
  screen
    .getAllByRole("row")
    .filter((row) => row.hasAttribute("data-row-id"))
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent);

afterEach(cleanup);

describe("DataTable", () => {
  it("updates the rows when the search filter changes", async () => {
    render(<ProductsTable id="test-search" />);
    await waitFor(() => expect(bodyRows()).toHaveLength(3));

    fireEvent.change(screen.getByRole("searchbox", { name: "Search rows" }), {
      target: { value: "chai" },
    });
    await waitFor(() => expect(bodyRows()).toEqual(["Masala chai", "Chai latte"]));

    // Badge columns are searched by value too.
    fireEvent.change(screen.getByRole("searchbox", { name: "Search rows" }), {
      target: { value: "archived" },
    });
    await waitFor(() => expect(bodyRows()).toEqual(["Chai latte"]));

    fireEvent.change(screen.getByRole("searchbox", { name: "Search rows" }), {
      target: { value: "nothing like this" },
    });
    await waitFor(() => expect(screen.getByText(/no results/i)).toBeTruthy());
  });

  it("sorts from the column header and reports it with aria-sort", async () => {
    render(<ProductsTable id="test-sort" />);
    await waitFor(() => expect(bodyRows()).toHaveLength(3));
    const header = screen.getByRole("columnheader", { name: /Name/ });
    expect(header.getAttribute("aria-sort")).toBe("none");

    fireEvent.click(within(header).getByRole("button", { name: /Name/ }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Sort ascending/ }));
    await waitFor(() => expect(header.getAttribute("aria-sort")).toBe("ascending"));
    expect(bodyRows()).toEqual(["Chai latte", "Cold brew", "Masala chai"]);
  });
});
