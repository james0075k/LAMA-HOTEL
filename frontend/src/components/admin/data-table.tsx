"use client";

import { createColumnHelper, tableFeatures, useTable, type RowData } from "@tanstack/react-table";
import { cn } from "@/lib/utils";

/*
 * Staff tables: TanStack Table renders; the API does filtering, sorting and paging (filters live in the URL).
 * Sticky header, 14px text, whole row clickable when `onRowClick` is given (and keyboard reachable).
 */

export const features = tableFeatures({});
/** Build columns with `columnsFor<Row>()` → `helper.columns([...])` (keeps each column's value type). */
export const columnsFor = <T extends RowData>() => createColumnHelper<typeof features, T>();
export type Columns<T extends RowData> = ReturnType<ReturnType<typeof columnsFor<T>>["columns"]>;

export function DataTable<T extends RowData>({
  columns,
  data,
  label,
  onRowClick,
  rowLabel,
}: {
  columns: Columns<T>;
  data: T[];
  label: string;
  onRowClick?: (row: T) => void;
  /** Accessible name for the row action, e.g. "Open booking YLM-7KQ2M". */
  rowLabel?: (row: T) => string;
}) {
  const table = useTable({ features, columns, data });
  return (
    <div
      className="rounded-card border-hairline bg-surface overflow-x-auto border"
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table className="w-full border-collapse text-sm">
        <thead className="bg-wash sticky top-0 z-10">
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>
              {g.headers.map((h) => (
                <th
                  key={h.id}
                  scope="col"
                  className="text-tea-shade px-4 py-3 text-start font-medium whitespace-nowrap"
                >
                  {h.isPlaceholder ? null : <table.FlexRender header={h} />}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              className={cn(
                "border-hairline border-t",
                onRowClick && "hover:bg-wash focus-within:bg-wash cursor-pointer",
              )}
              onClick={
                onRowClick
                  ? () => {
                      onRowClick(row.original);
                    }
                  : undefined
              }
            >
              {row.getAllCells().map((cell, i) => (
                <td key={cell.id} className="px-4 py-3 align-top">
                  {i === 0 && onRowClick ? (
                    <button
                      type="button"
                      className="text-tea-shade text-start font-medium underline-offset-4 hover:underline"
                      aria-label={rowLabel?.(row.original)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRowClick(row.original);
                      }}
                    >
                      <table.FlexRender cell={cell} />
                    </button>
                  ) : (
                    <table.FlexRender cell={cell} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
