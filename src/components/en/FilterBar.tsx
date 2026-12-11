import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/i18n/i18n";

export interface FilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  translateOptions?: boolean;
}

export function FilterBar({
  search,
  onSearch,
  placeholder = "शोधा…",
  filters = [],
  values,
  onChange,
  onReset,
  extra,
}: {
  search: string;
  onSearch: (v: string) => void;
  placeholder?: string;
  filters?: FilterDef[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onReset: () => void;
  extra?: ReactNode;
}) {
  const { language, translateUi } = useTranslation();
  const active = Object.values(values).filter((v) => v && v !== "all").length;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2">
      <div className="relative min-w-52 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={translateUi(placeholder)}
          className="h-8 pl-8 text-xs"
        />
      </div>
      {filters.map((f) => {
        const dedupedOptions = Array.from(
          new Map(
            (f.options || [])
              .filter((o) => o.value !== "all")
              .map((o) => [o.value, o]),
          ).values(),
        );
        return (
          <Select key={f.key} value={values[f.key] ?? "all"} onValueChange={(v) => onChange(f.key, v)}>
            <SelectTrigger className="h-8 w-auto min-w-36 text-xs">
              <SelectValue
                placeholder={translateUi(f.label)}
                data-no-translate={
                  f.translateOptions === false && values[f.key] && values[f.key] !== "all"
                    ? true
                    : undefined
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                <span>{translateUi(f.label)}: {language === "en" ? "All" : "सर्व"}</span>
              </SelectItem>
              {dedupedOptions.map((o) => (
                <SelectItem key={o.value} value={o.value} className="text-xs">
                  {f.translateOptions === false ? (
                    <span data-no-translate>{o.label}</span>
                  ) : (
                    translateUi(o.label)
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      })}
      {extra}
      {(active > 0 || search) && (
        <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={onReset}>
          <X className="size-3" /> {language === "en" ? "Clear Filters" : "फिल्टर हटवा"}
        </Button>
      )}
    </div>
  );
}
