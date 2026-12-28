"use client";

import { useId, type ComponentProps } from "react";
import { BookmarkIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { field, mono, paper } from "./surfaces";

export interface SavedPrompt {
  id: string;
  name: string;
  body: string;
  variables: readonly string[];
}

export function PromptLibrary({
  prompts,
  query,
  selectedId,
  onQueryChange,
  onSelect,
  onInsert,
  className,
  ...props
}: Omit<
  ComponentProps<"div">,
  | "children"
  | "prompts"
  | "query"
  | "selectedId"
  | "onQueryChange"
  | "onSelect"
  | "onInsert"
> & {
  prompts: readonly SavedPrompt[];
  query: string;
  selectedId: string;
  onQueryChange?: (query: string) => void;
  onSelect?: (id: string) => void;
  onInsert?: (id: string) => void;
}) {
  const listId = useId();
  const optionId = (id: string) => `${listId}-${id}`;
  const needle = query.trim().toLowerCase();
  const matches = prompts.filter((prompt) =>
    prompt.name.toLowerCase().includes(needle),
  );
  // A search can hide the selected row, so the first match stands in for it.
  const selected =
    matches.find((prompt) => prompt.id === selectedId) ??
    (needle ? matches[0] : undefined);

  const move = (delta: number) => {
    if (matches.length === 0) return;
    const at = matches.findIndex((prompt) => prompt.id === selected?.id);
    // with no selected row, start from the edge the key implies
    const from = at === -1 ? (delta > 0 ? -1 : 0) : at;
    const next = matches[(from + delta + matches.length) % matches.length];
    if (next && onSelect) onSelect(next.id);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
      return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Enter" && selected && onInsert) {
      event.preventDefault();
      onInsert(selected.id);
    }
  };

  return (
    <div
      data-slot="prompt-library"
      className={cn(
        paper,
        "flex w-full max-w-sm flex-col gap-2 rounded-2xl p-3",
        className,
      )}

      {...props}
    >
      <div
        className={cn(
          field,
          "flex items-center gap-2 rounded-xl px-2.5 py-1.5",
        )}
      >
        <BookmarkIcon className="text-muted-foreground size-3.5 shrink-0" />
        <input
          value={query}
          onChange={(event) => onQueryChange?.(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search prompts"
          aria-label="Search saved prompts"
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={selected ? optionId(selected.id) : undefined}
          className="text-foreground/85 placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none"
        />
      </div>

      <div
        id={listId}
        role="listbox"
        aria-label="Saved prompts"
        className="flex flex-col"
      >
        {matches.map((prompt) => {
          const className = cn(
            "flex items-center gap-2 rounded-xl px-2 py-1.5 text-start transition-colors",
            prompt.id === selected?.id
              ? "bg-foreground/[0.05]"
              : onSelect || onInsert
                ? "hover:bg-foreground/[0.03]"
                : undefined,
          );
          const content = (
            <>
              <span className="min-w-0 flex-1 truncate text-[13px]">
                {prompt.name}
              </span>
              {prompt.variables.length > 0 && (
                <span className={cn(mono, "text-muted-foreground shrink-0")}>
                  {`${prompt.variables.length} ${prompt.variables.length === 1 ? "var" : "vars"}`}
                </span>
              )}
            </>
          );

          return onSelect || onInsert ? (
            <button
              key={prompt.id}
              id={optionId(prompt.id)}
              type="button"
              role="option"
              tabIndex={onSelect ? -1 : 0}
              aria-selected={prompt.id === selected?.id}
              onMouseDown={
                onSelect ? (event) => event.preventDefault() : undefined
              }
              onClick={(event) => {
                if (onSelect) onSelect(prompt.id);
                else if (event.detail <= 1) onInsert?.(prompt.id);
              }}
              onDoubleClick={
                onSelect && onInsert ? () => onInsert(prompt.id) : undefined
              }
              className={className}
            >
              {content}
            </button>
          ) : (
            <div
              key={prompt.id}
              id={optionId(prompt.id)}
              role="option"
              aria-selected={prompt.id === selected?.id}
              className={className}
            >
              {content}
            </div>
          );
        })}
      </div>
      {matches.length === 0 && (
        <span className="text-muted-foreground block px-2 py-3 text-center text-xs break-words">
          Nothing matches “{query}”
        </span>
      )}

      {selected && (
        <div
          className={cn(
            field,
            "fade-in animate-in flex flex-col gap-2 rounded-xl p-2.5 duration-200 motion-reduce:animate-none",
          )}
        >
          <p className="text-foreground/65 text-xs leading-relaxed break-words">
            {selected.body}
          </p>
          {selected.variables.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {selected.variables.map((variable) => (
                <span
                  key={variable}
                  className={cn(
                    mono,
                    "bg-background/70 text-muted-foreground rounded px-1.5 py-0.5",
                  )}
                >
                  {`{${variable}}`}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
