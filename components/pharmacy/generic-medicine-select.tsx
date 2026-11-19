// components/pharmacy/generic-medicine-select.tsx
"use client";

import * as React from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";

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
} from "@/components/ui/command";
import { useAuthStore } from "@/store/useAuthStore";
import { toast } from "sonner";

export interface GenericMedicineOption {
  _id: string;
  name: string;
  genericId?: string;
  alternativeNames?: string[];
}

export interface GenericMedicineSelectProps {
  /** Selected generic medicine _id */
  value?: string;
  /** Called with the selected generic _id and its display name ("" when cleared) */
  onChange: (id: string, name: string) => void;
  placeholder?: string;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  id?: string;
}

export function GenericMedicineSelect({
  value,
  onChange,
  placeholder = "Select generic medicine (optional)",
  disabled,
  clearable = true,
  className,
  id,
}: GenericMedicineSelectProps) {
  const { accessToken, user } = useAuthStore();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [options, setOptions] = React.useState<GenericMedicineOption[]>([]);
  const [selectedName, setSelectedName] = React.useState<string>("");
  const [loading, setLoading] = React.useState(false);
  const [creating, setCreating] = React.useState(false);

  const canCreate = !!user && ["admin", "pharmacist", "pharmacy_head"].includes(user.role);

  // Resolve the display name for a preselected value (edit mode)
  React.useEffect(() => {
    if (!value) {
      setSelectedName("");
      return;
    }
    // If we already know the name for this value, keep it.
    setSelectedName((prev) => (prev && open ? prev : prev || "Loading…"));
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`/api/pharmacy/generics/${value}`, {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
          signal: controller.signal,
        });
        const data = await res.json();
        if (data.success && data.data?.name) setSelectedName(data.data.name);
      } catch {
        /* ignore */
      }
    })();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Debounced search
  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const handle = setTimeout(async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams({ limit: "50" });
        if (search.trim()) params.set("search", search.trim());
        const res = await fetch(`/api/pharmacy/generics?${params.toString()}`, {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
          signal: controller.signal,
        });
        const data = await res.json();
        if (data.success) setOptions(data.data || []);
      } catch {
        /* ignore aborted */
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(handle);
      controller.abort();
    };
  }, [open, search, accessToken]);

  const handleSelect = (opt: GenericMedicineOption) => {
    onChange(opt._id, opt.name);
    setSelectedName(opt.name);
    setOpen(false);
  };

  const handleClear = () => {
    onChange("", "");
    setSelectedName("");
    setOpen(false);
  };

  const handleCreateInline = async () => {
    const name = search.trim();
    if (!name || !canCreate || creating) return;
    try {
      setCreating(true);
      const res = await fetch("/api/pharmacy/generics", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create generic medicine");
      }
      const created: GenericMedicineOption = data.data;
      setOptions((prev) => [created, ...prev.filter((o) => o._id !== created._id)]);
      onChange(created._id, created.name);
      setSelectedName(created.name);
      setSearch("");
      setOpen(false);
      toast.success(`Created generic: ${created.name}`);
    } catch (e: any) {
      toast.error(e.message || "Failed to create generic medicine");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", className)}
        >
          <span className={cn("truncate", !selectedName && "text-muted-foreground")}>
            {selectedName || placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0" align="start">
        <Command>
          <CommandInput
            placeholder="Search generic name or synonym..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {loading ? (
              <div className="py-6 text-center text-sm text-muted-foreground">Searching…</div>
            ) : options.length === 0 ? (
              <CommandEmpty>
                {canCreate && search.trim() ? (
                  <button
                    type="button"
                    className="w-full px-2 py-1.5 text-left text-sm hover:bg-accent rounded-sm"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      void handleCreateInline();
                    }}
                    disabled={creating}
                  >
                    {creating ? "Creating…" : `Create "${search.trim()}"`}
                  </button>
                ) : (
                  "No generic medicine found."
                )}
              </CommandEmpty>
            ) : (
              <CommandGroup>
                {canCreate && search.trim() && !options.some((o) => o.name.toLowerCase() === search.trim().toLowerCase()) && (
                  <CommandItem value={`__create_${search.trim()}__`} onSelect={() => void handleCreateInline()}>
                    <span className="mr-2 h-4 w-4 inline-flex items-center justify-center text-xs">+</span>
                    {creating ? "Creating…" : `Create "${search.trim()}"`}
                  </CommandItem>
                )}
                {options.map((opt) => (
                  <CommandItem
                    key={opt._id}
                    value={`${opt.name} ${opt.genericId || ""}`}
                    onSelect={() => handleSelect(opt)}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value === opt._id ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className="flex flex-col">
                      <span>{opt.name}</span>
                      {opt.alternativeNames && opt.alternativeNames.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          {opt.alternativeNames.join(", ")}
                        </span>
                      )}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {clearable && selectedName && (
              <CommandItem value="__clear_generic__" onSelect={handleClear}>
                <X className="mr-2 h-4 w-4" />
                Clear selection
              </CommandItem>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}