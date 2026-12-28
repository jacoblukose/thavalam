import { useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

function parseIso(value: string): Date | undefined {
  if (!value) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return undefined;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (
    dt.getFullYear() !== Number(m[1]) ||
    dt.getMonth() !== Number(m[2]) - 1 ||
    dt.getDate() !== Number(m[3])
  ) {
    return undefined;
  }
  return dt;
}

const DEFAULT_START = new Date(1980, 0, 1);
const DEFAULT_END = new Date(new Date().getFullYear() + 10, 11, 31);

export function DatePickerField({
  id,
  value,
  onChange,
  placeholder = "Pick a date",
  className,
  compact = false,
  clearable = false,
  displayFormat = "dd MMM yyyy",
  startMonth = DEFAULT_START,
  endMonth = DEFAULT_END,
}: {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  className?: string;
  compact?: boolean;
  clearable?: boolean;
  displayFormat?: string;
  startMonth?: Date;
  endMonth?: Date;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseIso(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal pg-num cursor-pointer",
            compact ? "h-8 rounded-lg px-2.5 text-xs" : "h-10 rounded-xl px-3 text-sm",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          <CalendarIcon
            className={cn("shrink-0 text-muted-foreground", compact ? "mr-1.5 size-3.5" : "mr-2 size-4")}
            strokeWidth={1.75}
          />
          <span className="flex-1 truncate">
            {selected ? format(selected, displayFormat) : placeholder}
          </span>
          {clearable && selected && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setOpen(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange("");
                  setOpen(false);
                }
              }}
              className="ml-1 rounded-full p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-3" />
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto rounded-2xl border border-border bg-popover p-0 shadow-md"
        align="start"
      >
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          captionLayout="dropdown"
          startMonth={startMonth}
          endMonth={endMonth}
          onSelect={(date) => {
            if (!date) return;
            onChange(format(date, "yyyy-MM-dd"));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
