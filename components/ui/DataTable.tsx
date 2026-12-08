import { cn } from "@/lib/utils/format";
import Spinner from "./Spinner";
import EmptyState from "./EmptyState";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  /**
   * Caps the table height so the body scrolls inside it while the header stays
   * pinned, e.g. "calc(100dvh - 21rem)". Omit to let the table grow with the page.
   */
  maxHeight?: string;
}

const alignClass = { left: "text-left", right: "text-right", center: "text-center" };

export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  onRowClick,
  maxHeight,
}: DataTableProps<T>) {
  if (loading && rows.length === 0) {
    return (
      <div className="flex justify-center py-16 text-stone-400">
        <Spinner />
      </div>
    );
  }
  if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;

  return (
    <div className="overflow-auto overscroll-contain" style={maxHeight ? { maxHeight } : undefined}>
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  // Sticky cells need their own background; the bottom rule is a shadow so it moves with the header.
                  "sticky top-0 z-10 bg-stone-50/95 px-4 py-3 text-xs font-medium tracking-wide text-stone-500 uppercase backdrop-blur",
                  "shadow-[inset_0_-1px_0_var(--color-stone-200)]",
                  alignClass[c.align ?? "left"],
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={cn(loading && "opacity-60")}>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn("group", onRowClick && "cursor-pointer hover:bg-stone-50")}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    "border-b border-stone-100 px-4 py-3 text-stone-800 group-last:border-0",
                    alignClass[c.align ?? "left"],
                    c.className,
                  )}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
