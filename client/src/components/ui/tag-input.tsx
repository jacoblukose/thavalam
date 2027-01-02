import { useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { appendUniqueTags } from "@shared/tags";
import { cn } from "@/lib/utils";

interface TagInputProps {
  id?: string;
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  suggestions?: readonly string[];
  className?: string;
  hint?: string;
}

export function TagInput({
  id,
  value,
  onChange,
  placeholder = "Add a tag...",
  suggestions = [],
  className,
  hint = "Press Enter or comma to add",
}: TagInputProps) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");

  const commitDraft = (raw: string) => {
    const next = appendUniqueTags(value, raw);
    if (next.length !== value.length) {
      onChange(next);
    }
    setDraft("");
  };

  const removeTag = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (draft.trim()) {
        commitDraft(draft);
      }
      return;
    }
    if (e.key === "Tab" && draft.trim()) {
      commitDraft(draft);
      return;
    }
    if (e.key === "Backspace" && !draft && value.length > 0) {
      removeTag(value.length - 1);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    if (nextRaw.includes(",")) {
      const parts = nextRaw.split(",");
      const remainder = parts.pop() ?? "";
      const toCommit = parts.join(",");
      if (toCommit.trim()) {
        const next = appendUniqueTags(value, toCommit);
        if (next.length !== value.length) onChange(next);
      }
      setDraft(remainder);
      return;
    }
    setDraft(nextRaw);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (/[,\n]/.test(pasted)) {
      e.preventDefault();
      commitDraft(`${draft}${draft ? "," : ""}${pasted}`);
    }
  };

  const existingLower = new Set(value.map((t) => t.toLowerCase()));
  const availableSuggestions = suggestions.filter(
    (s) => !existingLower.has(s.toLowerCase()),
  );

  return (
    <div className={cn("space-y-1.5", className)}>
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-xl border border-input bg-background px-2.5 py-1.5 text-sm transition-colors cursor-text",
          "focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25",
        )}
      >
        {value.map((tag, index) => (
          <span
            key={`${tag}-${index}`}
            className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#CFD9B5] bg-[#EDF1E1] py-0.5 pl-2.5 pr-1 text-[12px] font-medium leading-tight text-[#55692A]"
          >
            <span className="truncate">{tag}</span>
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              onClick={(e) => {
                e.stopPropagation();
                removeTag(index);
              }}
              className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[#55692A]/80 transition-colors hover:bg-[#55692A]/15 hover:text-[#473C33] cursor-pointer"
            >
              <X className="size-3" strokeWidth={2.25} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={draft}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onBlur={() => {
            if (draft.trim()) commitDraft(draft);
          }}
          placeholder={value.length === 0 ? placeholder : "Add another..."}
          autoComplete="off"
          className="h-6 min-w-[110px] flex-1 bg-transparent px-1 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
      </div>

      {availableSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {availableSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onChange(appendUniqueTags(value, suggestion))}
              className="inline-flex items-center gap-0.5 rounded-full border border-[#E4DDD0] bg-[#FAF7F2] px-2 py-0.5 text-[11px] font-medium text-[#695C50] transition-colors hover:border-[#CFD9B5] hover:bg-[#EDF1E1] hover:text-[#55692A] cursor-pointer"
            >
              <Plus className="size-2.5" strokeWidth={2.25} />
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {hint && (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
