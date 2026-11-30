"use client";

import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  field,
  inkButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  addSavedPrompt,
  deleteSavedPrompt,
  loadSavedPrompts,
  updateSavedPrompt,
  useSavedPrompts,
  type SavedPrompt,
} from "../../lib/saved-prompts";
import { PromptEditor, type PromptDraft } from "./prompt-editor";
import {
  createButton,
  PageHeader,
  PageSearch,
} from "@/registry/blocks/full-chat/components/chat/page-header";

export interface PromptsPageItem {
  id: string;
  title: string;
  /** The whole message, as a person would type it. */
  prompt: string;
  /** The `id` of one of `groups`. */
  group?: string;
  /** A slash command that sends `prompt`, without the slash. */
  command?: string;
}

export interface PromptsPageGroup {
  id: string;
  label: string;
}

interface Section {
  id: string;
  label: string;
  mine: boolean;
  items: readonly PromptsPageItem[];
}

const MINE = "mine";

const quietButton =
  "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 focus-visible:ring-foreground/20 h-8 rounded-full px-3.5 text-xs font-medium outline-none transition-[background-color,color,scale] duration-150 focus-visible:ring-1 active:scale-[0.96]";

const fromSaved = ({ id, title, prompt, command }: SavedPrompt) =>
  command ? { id, title, prompt, command } : { id, title, prompt };

/**
 * A library of ready prompts with the person's own first: search, read one in
 * full, and use it. Without `onUse` the prompt is copied.
 */
export function PromptsPage({
  prompts,
  groups,
  onUse,
}: {
  prompts: readonly PromptsPageItem[];
  groups?: readonly PromptsPageGroup[];
  onUse?: (prompt: PromptsPageItem) => void;
}) {
  const id = useId();
  const saved = useSavedPrompts();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string>();
  const [draft, setDraft] = useState<PromptDraft>();
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(loadSavedPrompts, []);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  const needle = query.trim().toLowerCase();
  const matches = (item: PromptsPageItem) =>
    !needle ||
    [item.title, item.prompt, item.command ?? ""].some((text) =>
      text.toLowerCase().includes(needle),
    );

  const known =
    groups ??
    [
      ...new Set(prompts.flatMap((item) => (item.group ? [item.group] : []))),
    ].map((group) => ({ id: group, label: group }));
  const sections: Section[] = [
    {
      id: MINE,
      label: "My prompts",
      mine: true,
      items: saved.map(fromSaved).filter(matches),
    },
    ...known.map((group) => ({
      id: group.id,
      label: group.label,
      mine: false,
      items: prompts.filter((item) => item.group === group.id && matches(item)),
    })),
    {
      id: `${MINE}-rest`,
      label: known.length > 0 ? "More" : "Prompts",
      mine: false,
      items: prompts.filter(
        (item) =>
          !known.some((group) => group.id === item.group) && matches(item),
      ),
    },
  ].filter((section) => section.items.length > 0 || (section.mine && !needle));
  const found = sections.some((section) => section.items.length > 0);

  const use = async (item: PromptsPageItem) => {
    if (onUse) {
      onUse(item);
      return;
    }
    try {
      await navigator.clipboard.writeText(item.prompt);
      setStatus(`Copied “${item.title}”`);
      setCopied(item.id);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(undefined), 1600);
    } catch {
      setStatus("Couldn’t copy. Select the text and copy it yourself.");
    }
  };

  const startNew = () => {
    returnFocus.current = null;
    setDraft({ title: "", prompt: "", command: "" });
  };

  const startEdit = (item: PromptsPageItem) => {
    returnFocus.current = null;
    setDraft({
      id: item.id,
      title: item.title,
      prompt: item.prompt,
      command: item.command ?? "",
    });
  };

  const onSave = ({ id: draftId, title, prompt, command }: PromptDraft) => {
    if (draftId) {
      updateSavedPrompt(draftId, { title, prompt, command });
      setStatus(`Saved “${title.trim()}”`);
    } else {
      const entry = addSavedPrompt({ title, prompt, command });
      setQuery("");
      setOpen(entry.id);
      setStatus(`Added “${entry.title}” to My prompts`);
    }
    setDraft(undefined);
  };

  const onDelete = (draftId: string) => {
    const title = saved.find((entry) => entry.id === draftId)?.title;
    returnFocus.current = newButton.current;
    deleteSavedPrompt(draftId);
    if (open === draftId) setOpen(undefined);
    setStatus(title ? `Deleted “${title}”` : "Deleted");
    setDraft(undefined);
  };

  const onRowKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const rows = [
      ...(list.current?.querySelectorAll<HTMLButtonElement>(
        "[data-prompt-row]",
      ) ?? []),
    ];
    const at = rows.indexOf(event.currentTarget);
    const next =
      event.key === "ArrowDown"
        ? rows[at + 1]
        : event.key === "ArrowUp"
          ? rows[at - 1]
          : event.key === "Home"
            ? rows[0]
            : event.key === "End"
              ? rows.at(-1)
              : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Prompts"
        description="Ready prompts to read in full and use, with your own first."
      >
        <PageSearch
          value={query}
          onValueChange={setQuery}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              setQuery("");
            }
          }}
          placeholder="Search prompts"
          aria-controls={`${id}-list`}
        />
        <button
          ref={newButton}
          type="button"
          className={createButton}
          onClick={startNew}
        >
          <PlusIcon aria-hidden />
          New prompt
        </button>
      </PageHeader>

      <div id={`${id}-list`} ref={list} className="flex flex-col gap-5">
        {sections.map((section) => (
          <section
            key={section.id}
            aria-labelledby={`${id}-${section.id}`}
            className="flex flex-col gap-1"
          >
            <h2
              id={`${id}-${section.id}`}
              className={cn(mono, "text-muted-foreground px-3 font-normal")}
            >
              {section.label}
            </h2>
            {section.items.length === 0 ? (
              <p className="text-muted-foreground px-3 py-2 text-[13px]">
                Prompts you save show here, ready to use again.
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {section.items.map((item) => {
                  const expanded = open === item.id;
                  const previewId = `${id}-preview-${item.id}`;
                  return (
                    <li
                      key={item.id}
                      className={cn("rounded-xl", expanded && field)}
                    >
                      <button
                        type="button"
                        data-prompt-row
                        aria-expanded={expanded}
                        aria-controls={previewId}
                        onClick={() => setOpen(expanded ? undefined : item.id)}
                        onKeyDown={onRowKeyDown}
                        className={cn(
                          "focus-visible:ring-foreground/20 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start text-[13.5px] outline-none focus-visible:ring-1",
                          !expanded && "hover:bg-foreground/[0.03]",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {item.title}
                        </span>
                        {item.command && (
                          <span
                            className={cn(
                              mono,
                              "text-muted-foreground hidden shrink-0 sm:inline",
                            )}
                          >
                            /{item.command}
                          </span>
                        )}
                        <ChevronDownIcon
                          aria-hidden
                          className={cn(
                            "text-muted-foreground size-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none",
                            expanded && "rotate-180",
                          )}
                        />
                      </button>
                      {expanded && (
                        <div
                          id={previewId}
                          className="fade-in animate-in flex flex-col gap-3 px-3 pt-0.5 pb-3 duration-200 motion-reduce:animate-none"
                        >
                          <p className="text-foreground/75 text-[13px] leading-relaxed break-words whitespace-pre-wrap">
                            {item.prompt}
                          </p>
                          <div className="flex items-center gap-2">
                            {item.command && (
                              <span
                                className={cn(
                                  mono,
                                  "text-muted-foreground sm:hidden",
                                )}
                              >
                                /{item.command}
                              </span>
                            )}
                            <span className="flex-1" />
                            {section.mine && (
                              <button
                                type="button"
                                className={quietButton}
                                aria-label={`Edit ${item.title}`}
                                onClick={() => startEdit(item)}
                              >
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={
                                onUse
                                  ? `Use ${item.title}`
                                  : `Copy ${item.title}`
                              }
                              onClick={() => void use(item)}
                              className={cn(
                                inkButton,
                                "flex h-8 items-center rounded-full px-3.5 text-xs font-medium",
                              )}
                            >
                              {onUse
                                ? "Use"
                                : copied === item.id
                                  ? "Copied"
                                  : "Copy"}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
        {!found && needle && (
          <p className="text-muted-foreground px-3 py-6 text-center text-[13px] break-words">
            Nothing matches “{query.trim()}”
          </p>
        )}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>

      <PromptEditor
        draft={draft}
        onChange={setDraft}
        onClose={() => setDraft(undefined)}
        onSave={onSave}
        onDelete={onDelete}
        returnFocus={returnFocus}
      />
    </div>
  );
}
