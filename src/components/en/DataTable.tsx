import { useMemo, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtNum } from "@/lib/en/format";
import { EmptyState, LoadingRows } from "./primitives";
import { useTranslation } from "@/i18n/i18n";

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  align?: "left" | "right" | "center";
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  loading?: boolean;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  onSort?: (key: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  onRowClick?: (row: T) => void;
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  dense?: boolean;
}

export function DataTable<T>({
  columns,
  rows,
  total,
  page,
  pageSize,
  loading,
  sortBy,
  sortDir,
  onSort,
  onPageChange,
  onPageSizeChange,
  onRowClick,
  rowKey,
  emptyTitle = "नोंदी आढळल्या नाहीत",
  emptyDescription = "निवडलेल्या निकषांशी जुळणारी कोणतीही नोंद नाही. फिल्टर बदलून पुन्हा प्रयत्न करा.",
  emptyAction,
  dense,
}: DataTableProps<T>) {
  const { language, translateUi } = useTranslation();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const pageNumbers = useMemo(() => {
    const out: number[] = [];
    const start = Math.max(1, Math.min(page - 2, pages - 4));
    for (let i = start; i < start + 5 && i <= pages; i++) out.push(i);
    return out;
  }, [page, pages]);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      {loading ? (
        <LoadingRows cols={columns.length} />
      ) : rows.length === 0 ? (
        <div className="p-4">
          <EmptyState title={translateUi(emptyTitle)} description={translateUi(emptyDescription)} action={emptyAction} />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                {columns.map((c) => (
                  <TableHead
                    key={c.key}
                    className={cn(
                      "h-9 text-xs font-semibold whitespace-nowrap text-muted-foreground",
                      c.align === "right" && "text-right",
                      c.align === "center" && "text-center",
                      c.className,
                    )}
                  >
                    {c.sortable && onSort ? (
                      <button
                        type="button"
                        onClick={() => onSort(c.key)}
                        className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                      >
                        {translateUi(c.header)}
                        {sortBy === c.key &&
                          (sortDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                      </button>
                    ) : (
                      translateUi(c.header)
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(onRowClick && "cursor-pointer", "border-border")}
                >
                  {columns.map((c) => (
                    <TableCell
                      key={c.key}
                      className={cn(
                        dense ? "py-1.5" : "py-2.5",
                        "align-middle text-sm",
                        c.align === "right" && "text-right",
                        c.align === "center" && "text-center",
                        c.className,
                      )}
                    >
                      {c.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-3 py-2">
        <p className="text-xs text-muted-foreground">
          {language === "en" ? `Showing ${fmtNum(from)}–${fmtNum(to)} of ${fmtNum(total)}` : `एकूण ${fmtNum(total)} पैकी ${fmtNum(from)}–${fmtNum(to)} दर्शवित आहे`}
        </p>
        <div className="flex items-center gap-2">
          {onPageSizeChange && (
            <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
              <SelectTrigger className="h-7 w-24 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map((n) => (
                  <SelectItem key={n} value={String(n)} className="text-xs">
                    {n} / {language === "en" ? "page" : "पृष्ठ"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="outline"
              className="size-7"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label={language === "en" ? "Previous page" : "मागील पृष्ठ"}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            {pageNumbers.map((n) => (
              <Button
                key={n}
                size="sm"
                variant={n === page ? "default" : "outline"}
                className="h-7 min-w-7 px-2 text-xs tabular-nums"
                onClick={() => onPageChange(n)}
              >
                {fmtNum(n)}
              </Button>
            ))}
            <Button
              size="icon"
              variant="outline"
              className="size-7"
              disabled={page >= pages}
              onClick={() => onPageChange(page + 1)}
              aria-label={language === "en" ? "Next page" : "पुढील पृष्ठ"}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
