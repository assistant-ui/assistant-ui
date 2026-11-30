"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { field, mono } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { COMMANDS, type Command } from "../../lib/commands";
import {
  PageHeader,
  PageSearch,
} from "@/registry/blocks/full-chat/components/chat/page-header";

const SPOKEN: Record<string, string> = {
  "⌘": "Command",
  "⇧": "Shift",
  "⌥": "Option",
  "⌃": "Control",
};

const chip = cn(field, mono, "text-muted-foreground rounded px-1.5 py-0.5");

const optionId = (listId: string, id: string) => `${listId}-${id}`;

const matchesQuery = (command: Command, query: string) =>
  [
    command.label,
    command.description,
    command.group,
    command.slash ? `/${command.slash}` : "",
  ].some((text) => text.toLowerCase().includes(query));

const noteFor = (command: Command) =>
  `In the app, this ${command.description.charAt(0).toLowerCase()}${command.description.slice(1)}`;

export function CommandsPage({
  commands = COMMANDS,
  onRun,
}: {
  commands?: readonly Command[];
  onRun?: (id: string) => void;
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState(commands[0]?.id ?? "");
  const [note, setNote] = useState("");

  const needle = query.trim().toLowerCase();
  const matches = needle
    ? commands.filter((command) => matchesQuery(command, needle))
    : commands;
  const groups = [...new Set(matches.map((command) => command.group))];
  const ordered = groups.flatMap((group) =>
    matches.filter((command) => command.group === group),
  );
  const active =
    ordered.find((command) => command.id === activeId) ?? ordered[0];

  const run = (command: Command) => {
    setActiveId(command.id);
    if (onRun) onRun(command.id);
    else setNote(noteFor(command));
  };

  const moveTo = (index: number) => {
    const next = ordered[(index + ordered.length) % ordered.length];
    if (!next) return;
    setActiveId(next.id);
    document
      .getElementById(optionId(listId, next.id))
      ?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const at = active ? ordered.indexOf(active) : -1;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveTo(at + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveTo(at === -1 ? -1 : at - 1);
    } else if (event.key === "Home" && event.ctrlKey) {
      event.preventDefault();
      moveTo(0);
    } else if (event.key === "End" && event.ctrlKey) {
      event.preventDefault();
      moveTo(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (active) run(active);
    } else if (event.key === "Escape" && query) {
      event.preventDefault();
      setQuery("");
    }
  };

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Commands"
        description="Everything the assistant can do, with its shortcut and / name."
      >
        <PageSearch
          value={query}
          onValueChange={setQuery}
          onKeyDown={onKeyDown}
          placeholder="Search commands"
          role="combobox"
          aria-expanded={ordered.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            active ? optionId(listId, active.id) : undefined
          }
        />
      </PageHeader>

      <p
        role="status"
        className="text-muted-foreground px-1 pt-3 text-[12.5px] empty:pt-0"
      >
        {note}
      </p>

      <div
        id={listId}
        role="listbox"
        aria-label="Commands"
        className="mt-6 flex flex-col gap-3"
      >
        {groups.map((group) => (
          <div
            key={group}
            role="group"
            aria-label={group}
            className="flex flex-col"
          >
            <span
              aria-hidden
              className={cn(mono, "text-muted-foreground px-3 pb-1")}
            >
              {group}
            </span>
            {matches
              .filter((command) => command.group === group)
              .map((command) => {
                const selected = command.id === active?.id;
                return (
                  <button
                    key={command.id}
                    id={optionId(listId, command.id)}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={selected}
                    onClick={() => run(command)}
                    className={cn(
                      "flex items-start gap-3 rounded-xl px-3 py-2 text-start transition-colors",
                      selected ? field : "hover:bg-foreground/[0.03]",
                    )}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-[13.5px] font-medium">
                        {command.label}
                      </span>
                      <span className="text-muted-foreground text-[12.5px]">
                        {command.description}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-wrap justify-end gap-1 pt-0.5">
                      {command.slash && (
                        <span className={chip}>
                          <span className="sr-only">Type </span>
                          {`/${command.slash}`}
                        </span>
                      )}
                      {command.keys.length > 0 && (
                        <span className="flex gap-1">
                          <span className="sr-only">
                            {`Shortcut ${command.keys.map((key) => SPOKEN[key] ?? key).join(" ")}`}
                          </span>
                          {command.keys.map((key) => (
                            <kbd key={key} aria-hidden className={chip}>
                              {key}
                            </kbd>
                          ))}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>

      {ordered.length === 0 && (
        <p className="text-muted-foreground px-3 py-6 text-center text-xs break-words">
          No command matches “{query}”
        </p>
      )}
    </div>
  );
}
