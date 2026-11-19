// components/pharmacy/category-select.tsx
"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { POPULAR_CATEGORY_CODES } from "@/lib/data/medicine-categories";

export interface CategoryOption {
  _id: string;
  name: string;
  nameDari?: string;
  namePashto?: string;
  categoryId?: string;
  groupCode?: string;
  groupName?: string;
  sortOrder?: number;
  parentCategory?: { _id: string; name: string } | string | null;
}

export interface CategorySelectProps {
  value?: string;
  onChange: (value: string) => void;
  categories: CategoryOption[];
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
  clearLabel?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  popularLabel?: string;
  /** Locale used to pick the display label. Falls back to English name. */
  lang?: "en" | "dari" | "pashto";
  id?: string;
  className?: string;
  /** Show the "Popular categories" quick-picks row. Default true. */
  showPopular?: boolean;
  /** When true (and onCreate provided), admins can add a custom category inline. */
  canManage?: boolean;
  /** Create a new custom category by name. Should persist then return. */
  onCreate?: (name: string) => Promise<void> | void;
  addLabel?: string;
}

const CLEAR_VALUE = "__clear_category__";
const ADD_PREFIX = "__add_category__:";

function localizedName(cat: CategoryOption, lang: "en" | "dari" | "pashto"): string {
  if (lang === "dari" && cat.nameDari) return cat.nameDari;
  if (lang === "pashto" && cat.namePashto) return cat.namePashto;
  return cat.name;
}

function parentKey(cat: CategoryOption): string {
  if (cat.groupCode) return cat.groupCode;
  if (cat.parentCategory && typeof cat.parentCategory === "object") {
    return cat.parentCategory._id;
  }
  if (typeof cat.parentCategory === "string" && cat.parentCategory) {
    return cat.parentCategory;
  }
  return "uncategorized";
}

function parentLabel(cat: CategoryOption): string {
  if (cat.groupName) return cat.groupName;
  if (cat.parentCategory && typeof cat.parentCategory === "object" && cat.parentCategory.name) {
    return cat.parentCategory.name;
  }
  return "Other";
}

export function CategorySelect({
  value,
  onChange,
  categories,
  placeholder = "Select medicine category (optional)",
  disabled,
  clearable = false,
  clearLabel = "Clear selection",
  searchPlaceholder = "Search category...",
  emptyLabel = "No category found.",
  popularLabel = "Popular categories",
  lang = "en",
  id,
  className,
  showPopular = true,
  canManage = false,
  onCreate,
  addLabel = "Add custom category",
}: CategorySelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const handleOpenChange = React.useCallback((next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  }, []);

  const selected = React.useMemo(
    () => categories.find((c) => c._id === value),
    [categories, value],
  );

  const groups = React.useMemo(() => {
    const map = new Map<string, { label: string; order: number; items: CategoryOption[] }>();
    for (const cat of categories) {
      const key = parentKey(cat);
      if (!map.has(key)) {
        const label = parentLabel(cat);
        const order = cat.sortOrder ?? 9999;
        map.set(key, { label, order, items: [] });
      }
      map.get(key)!.items.push(cat);
    }
    // Order groups by the minimum sortOrder of their first item, then by label.
    return Array.from(map.entries())
      .map(([key, g]) => ({ key, ...g }))
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
  }, [categories]);

  const popular = React.useMemo(() => {
    const wanted = new Set<string>(POPULAR_CATEGORY_CODES);
    return categories.filter((c) => c.categoryId && wanted.has(c.categoryId));
  }, [categories]);

  const popularIds = React.useMemo(
    () => new Set(popular.map((c) => c._id)),
    [popular],
  );

  const handleSelect = React.useCallback(
    (v: string) => {
      if (v === CLEAR_VALUE) {
        onChange("");
      } else {
        onChange(v);
      }
      setQuery("");
      setOpen(false);
    },
    [onChange],
  );

  const trimmedQuery = query.trim();
  const exactMatch = React.useMemo(
    () =>
      categories.some(
        (c) => c.name.toLowerCase() === trimmedQuery.toLowerCase(),
      ),
    [categories, trimmedQuery],
  );

  const handleAdd = React.useCallback(
    async (name: string) => {
      if (!onCreate) return;
      await onCreate(name);
      setQuery("");
      setOpen(false);
    },
    [onCreate],
  );

  const keywordsFor = (cat: CategoryOption): string[] =>
    [cat.name, cat.nameDari, cat.namePashto].filter(Boolean) as string[];

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-controls={id ? `${id}-listbox` : undefined}
          disabled={disabled}
          dir="auto"
          className={cn(
            "w-full justify-between font-normal",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate text-start">
            {selected ? localizedName(selected, lang) : placeholder}
          </span>
          <ChevronsUpDown className="ms-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
        dir="auto"
      >
        <Command className="h-auto">
          <CommandInput
            placeholder={searchPlaceholder}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList id={id ? `${id}-listbox` : undefined}>
            <CommandEmpty>{emptyLabel}</CommandEmpty>

            {clearable && (
              <CommandGroup>
                <CommandItem value={CLEAR_VALUE} onSelect={handleSelect}>
                  <X className="h-4 w-4" />
                  <span className="truncate">{clearLabel}</span>
                </CommandItem>
              </CommandGroup>
            )}

            {canManage && onCreate && trimmedQuery && !exactMatch && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    value={`${ADD_PREFIX}${trimmedQuery}`}
                    forceMount
                    onSelect={() => handleAdd(trimmedQuery)}
                  >
                    <Plus className="h-4 w-4" />
                    <span className="truncate">
                      {addLabel}: &quot;{trimmedQuery}&quot;
                    </span>
                  </CommandItem>
                </CommandGroup>
              </>
            )}

            {showPopular && popular.length > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup heading={popularLabel}>
                  {popular.map((cat) => (
                    <CommandItem
                      key={cat._id}
                      value={cat._id}
                      keywords={keywordsFor(cat)}
                      onSelect={handleSelect}
                    >
                      <Check
                        className={cn(
                          "h-4 w-4",
                          value === cat._id ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <span className="truncate">{localizedName(cat, lang)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {groups.map((group) => {
              const items = group.items.filter(
                (cat) => !(showPopular && popularIds.has(cat._id)),
              );
              if (items.length === 0) return null;
              return (
                <React.Fragment key={group.key}>
                  <CommandSeparator />
                  <CommandGroup heading={groups.length > 1 ? group.label : undefined}>
                    {items.map((cat) => (
                      <CommandItem
                        key={cat._id}
                        value={cat._id}
                        keywords={keywordsFor(cat)}
                        onSelect={handleSelect}
                      >
                        <Check
                          className={cn(
                            "h-4 w-4",
                            value === cat._id ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <span className="truncate">{localizedName(cat, lang)}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </React.Fragment>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default CategorySelect;