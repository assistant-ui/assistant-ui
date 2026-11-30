"use client";

import { Menu } from "@base-ui/react/menu";
import {
  ChevronDownIcon,
  EllipsisIcon,
  GlobeIcon,
  MessageCircleQuestionMarkIcon,
  MessageSquareTextIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  PowerOffIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  field,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  addExample,
  blankInput,
  blankTool,
  EXAMPLES,
  INPUT_TYPES,
  isInputType,
  isToolKind,
  problemWith,
  removeTool,
  saveTool,
  setToolOn,
  titleOf,
  TOOL_KINDS,
  useCustomTools,
  type CustomTool,
  type ToolInput,
  type ToolKind,
} from "../../lib/custom-tools";
import { TAKEN_NAMES } from "../../lib/tool-prompts";
import { cn } from "@/lib/utils";
import { itemClass, popupClass } from "./chat-list";
import { ConfirmDialog } from "./confirm-dialog";
import { editingTool, useEditingTool } from "./overlays";
import { Select } from "./select";
import { Sheet } from "./sheet";
import { primaryButton, quietButton } from "./ui";

const KIND_ICONS: Record<ToolKind, LucideIcon> = {
  reply: MessageSquareTextIcon,
  ask: MessageCircleQuestionMarkIcon,
  url: GlobeIcon,
};

/** Your tools, which the model can call, and ready-made ones to add. */
export function ToolsPage() {
  const tools = useCustomTools();
  const editing = useEditingTool();
  const [deleting, setDeleting] = useState<CustomTool>();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = (tool: CustomTool) =>
    !needle ||
    titleOf(tool.name).toLowerCase().includes(needle) ||
    tool.name.includes(needle) ||
    tool.description.toLowerCase().includes(needle);
  const mine = tools.filter(matches);
  const examples = EXAMPLES.filter(
    (entry) =>
      !tools.some((tool) => tool.id === entry.id || tool.name === entry.name),
  ).filter(matches);
  const open = tools.find((tool) => tool.id === editing);
  // "new:ask" opens a blank tool of that kind.
  const newKind = editing?.split(":")[1];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[22px] leading-tight font-medium tracking-normal">
            Tools
          </h1>
          <p className="text-muted-foreground text-[13.5px]">
            Make tools the assistant can call when a message needs one.
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <label
            className={cn(
              field,
              "flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 sm:w-60 sm:flex-none",
            )}
          >
            <SearchIcon className="text-muted-foreground size-3.5 shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tools"
              aria-label="Search tools"
              className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none"
            />
          </label>
          <AddMenu />
        </div>
      </div>

      <Section title="Your tools">
        {mine.length > 0 ? (
          <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
            {mine.map((tool) => (
              <ToolRow key={tool.id} tool={tool}>
                <ToolMenu tool={tool} onDelete={() => setDeleting(tool)} />
              </ToolRow>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-[13px]">
            {needle
              ? "None of your tools match."
              : "No tools yet. Add an example below, or make your own with Add."}
          </p>
        )}
      </Section>

      {examples.length > 0 && (
        <Section title="Examples">
          <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
            {examples.map((tool) => (
              <ToolRow key={tool.id} tool={tool}>
                <TooltipIconButton
                  tooltip="Add"
                  aria-label={`Add ${titleOf(tool.name)}`}
                  onClick={() => addExample(tool)}
                >
                  <PlusIcon />
                </TooltipIconButton>
              </ToolRow>
            ))}
          </ul>
        </Section>
      )}

      <Sheet
        open={editing !== null}
        onOpenChange={(next) => {
          if (!next) editingTool.set(null);
        }}
        title={open ? `Edit ${titleOf(open.name)}` : "New tool"}
        className="max-w-xl"
      >
        {editing !== null && (
          <ToolEditor
            key={editing}
            initial={
              open ??
              blankTool(newKind && isToolKind(newKind) ? newKind : "reply")
            }
            others={tools}
            onDone={() => editingTool.set(null)}
          />
        )}
      </Sheet>

      <ConfirmDialog
        open={deleting !== undefined}
        onOpenChange={(next) => {
          if (!next) setDeleting(undefined);
        }}
        title="Delete tool?"
        description={`The model can no longer call ${deleting?.name ?? ""}. Chats that used it keep what it returned.`}
        action="Delete"
        onConfirm={() => {
          if (deleting) removeTool(deleting.id);
        }}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <h2 className="text-[15px] font-medium tracking-normal">{title}</h2>
      {children}
    </section>
  );
}

/** A tool as a row: its kind as an icon tile, its name and what it does, and one action. */
function ToolRow({
  tool,
  children,
}: {
  tool: CustomTool;
  children: ReactNode;
}) {
  const Icon = KIND_ICONS[tool.kind];
  return (
    <li className="flex min-w-0 items-center gap-3 py-2">
      <span
        className={cn(
          paper,
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          !tool.on && "opacity-50",
        )}
      >
        <Icon className="text-foreground/70 size-4" />
      </span>
      <span
        className={cn("flex min-w-0 flex-1 flex-col", !tool.on && "opacity-60")}
      >
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[14px] font-medium">
            {titleOf(tool.name)}
          </span>
          {!tool.on && (
            <span className="text-muted-foreground shrink-0 text-xs">Off</span>
          )}
        </span>
        <span className="text-muted-foreground truncate text-[13px]">
          {tool.description}
        </span>
      </span>
      {children}
    </li>
  );
}

/** What can be done to one of your tools. */
function ToolMenu({
  tool,
  onDelete,
}: {
  tool: CustomTool;
  onDelete: () => void;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <TooltipIconButton
            tooltip="More"
            aria-label={`Options for ${titleOf(tool.name)}`}
          />
        }
      >
        <EllipsisIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={4}
          className="z-50 outline-none"
        >
          <Menu.Popup className={cn(popupClass, "w-44")}>
            <Menu.Item
              className={itemClass}
              onClick={() => editingTool.set(tool.id)}
            >
              <PencilIcon className="text-muted-foreground size-3.5 shrink-0" />
              Edit
            </Menu.Item>
            <Menu.Item
              className={itemClass}
              onClick={() => setToolOn(tool.id, !tool.on)}
            >
              {tool.on ? (
                <PowerOffIcon className="text-muted-foreground size-3.5 shrink-0" />
              ) : (
                <PowerIcon className="text-muted-foreground size-3.5 shrink-0" />
              )}
              {tool.on ? "Turn off" : "Turn on"}
            </Menu.Item>
            <Menu.Separator className="bg-foreground/[0.06] mx-2 my-1 h-px" />
            <Menu.Item className={itemClass} onClick={onDelete}>
              <Trash2Icon className="text-muted-foreground size-3.5 shrink-0" />
              Delete
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The Add button: a new tool of each kind. */
function AddMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(primaryButton, "h-9 shrink-0 gap-1.5 px-4 text-[13px]")}
      >
        Add
        <ChevronDownIcon className="size-3.5" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          className="z-50 outline-none"
        >
          <Menu.Popup className={cn(popupClass, "w-60")}>
            <Menu.Group>
              <Menu.GroupLabel
                className={cn(mono, "text-muted-foreground px-2.5 pt-1 pb-1.5")}
              >
                new tool
              </Menu.GroupLabel>
              {TOOL_KINDS.map((kind) => {
                const Icon = KIND_ICONS[kind.value];
                return (
                  <Menu.Item
                    key={kind.value}
                    className={itemClass}
                    onClick={() => editingTool.set(`new:${kind.value}`)}
                  >
                    <Icon className="text-muted-foreground size-3.5 shrink-0" />
                    {kind.label}
                  </Menu.Item>
                );
              })}
            </Menu.Group>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "focus-visible:ring-foreground/30 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 outline-none focus-visible:ring-1",
        on ? "bg-foreground/80" : "bg-foreground/15",
      )}
    >
      <span
        className={cn(
          "bg-background size-4 rounded-full transition-transform duration-200 motion-reduce:transition-none",
          on && "translate-x-4",
        )}
      />
    </button>
  );
}

const input =
  "text-foreground/90 placeholder:text-muted-foreground focus-visible:ring-foreground/20 w-full min-w-0 rounded-xl px-3 py-2 text-[13.5px] outline-none focus-visible:ring-1";

/** Lowercase, with spaces and dashes as underscores, as tool and input names need. */
const asName = (value: string) =>
  value
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");

function Label({ children, htmlFor }: { children: string; htmlFor: string }) {
  return (
    <label htmlFor={htmlFor} className={cn(mono, "text-muted-foreground px-1")}>
      {children}
    </label>
  );
}

/** Makes or changes a tool: its name, what it does, its inputs, and how it answers. */
function ToolEditor({
  initial,
  others,
  onDone,
}: {
  initial: CustomTool;
  others: readonly CustomTool[];
  onDone: () => void;
}) {
  const [tool, setTool] = useState(initial);
  const [tried, setTried] = useState(false);
  const problem = problemWith(tool, others, TAKEN_NAMES);
  const kind = TOOL_KINDS.find((entry) => entry.value === tool.kind);
  const update = (patch: Partial<CustomTool>) =>
    setTool((current) => ({ ...current, ...patch }));
  const updateInput = (index: number, patch: Partial<ToolInput>) =>
    update({
      inputs: tool.inputs.map((entry, at) =>
        at === index ? { ...entry, ...patch } : entry,
      ),
    });
  const placeholders = tool.inputs
    .filter((entry) => entry.name)
    .map((entry) => `{${entry.name}}`)
    .join(", ");

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (problem) return;
        saveTool({ ...tool, description: tool.description.trim() });
        onDone();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="tool-name">name</Label>
        <input
          id="tool-name"
          value={tool.name}
          placeholder="get_weather"
          autoComplete="off"
          onChange={(event) => update({ name: asName(event.target.value) })}
          className={cn(field, input, "font-mono text-[13px]")}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="tool-description">description</Label>
        <textarea
          id="tool-description"
          rows={2}
          value={tool.description}
          placeholder="Get today's weather for a city."
          onChange={(event) => update({ description: event.target.value })}
          className={cn(field, input, "resize-none")}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 px-1">
          <span className={cn(mono, "text-muted-foreground")}>inputs</span>
          <button
            type="button"
            className={cn(quietButton, "h-7 gap-1 px-2.5")}
            onClick={() => update({ inputs: [...tool.inputs, blankInput()] })}
          >
            Add input
          </button>
        </div>
        {tool.inputs.length === 0 && (
          <p className="text-muted-foreground px-1 text-[13px]">
            No inputs: the model calls it without filling anything in.
          </p>
        )}
        {tool.inputs.map((entry, index) => (
          <fieldset
            key={index}
            className={cn(field, "flex flex-col gap-2 rounded-2xl p-2")}
          >
            <legend className="sr-only">{`Input ${index + 1}`}</legend>
            <div className="flex items-center gap-2">
              <input
                aria-label="Input name"
                value={entry.name}
                placeholder="city"
                autoComplete="off"
                onChange={(event) =>
                  updateInput(index, { name: asName(event.target.value) })
                }
                className={cn(input, "bg-background/60 font-mono text-[13px]")}
              />
              <Select
                label="Input type"
                value={entry.type}
                onValueChange={(value) => {
                  if (isInputType(value)) updateInput(index, { type: value });
                }}
                options={INPUT_TYPES}
                className="w-32 shrink-0"
              />
              <TooltipIconButton
                tooltip="Remove input"
                onClick={() =>
                  update({
                    inputs: tool.inputs.filter((_, at) => at !== index),
                  })
                }
              >
                <XIcon />
              </TooltipIconButton>
            </div>
            <input
              aria-label="What the input is"
              value={entry.description}
              placeholder="The city to look up"
              onChange={(event) =>
                updateInput(index, { description: event.target.value })
              }
              className={cn(input, "bg-background/60")}
            />
            <div className="flex items-center gap-2">
              <input
                aria-label="Example value"
                value={entry.example}
                placeholder="Example, like Lisbon"
                onChange={(event) =>
                  updateInput(index, { example: event.target.value })
                }
                className={cn(input, "bg-background/60")}
              />
              <label className="text-muted-foreground flex shrink-0 items-center gap-2 px-1 text-xs">
                <Switch
                  on={entry.required}
                  label="Required"
                  onChange={(required) => updateInput(index, { required })}
                />
                Required
              </label>
            </div>
          </fieldset>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={cn(mono, "text-muted-foreground px-1")}>
          what it does
        </span>
        <Select
          label="What it does"
          value={tool.kind}
          onValueChange={(value) => {
            if (isToolKind(value)) update({ kind: value });
          }}
          options={TOOL_KINDS}
          className="w-full"
        />
        {kind && (
          <p className="text-muted-foreground px-1 text-xs">{kind.detail}</p>
        )}
      </div>

      {tool.kind === "reply" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tool-reply">reply</Label>
          <textarea
            id="tool-reply"
            rows={3}
            value={tool.reply}
            placeholder="It's 21°C and sunny in {city}."
            onChange={(event) => update({ reply: event.target.value })}
            className={cn(field, input, "resize-none")}
          />
          {placeholders && (
            <p className="text-muted-foreground px-1 text-xs">
              Fill in inputs with {placeholders}.
            </p>
          )}
        </div>
      )}
      {tool.kind === "ask" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tool-question">question</Label>
          <textarea
            id="tool-question"
            rows={2}
            value={tool.question}
            placeholder="What's your budget for {item}?"
            onChange={(event) => update({ question: event.target.value })}
            className={cn(field, input, "resize-none")}
          />
          {placeholders && (
            <p className="text-muted-foreground px-1 text-xs">
              Fill in inputs with {placeholders}.
            </p>
          )}
        </div>
      )}
      {tool.kind === "url" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tool-url">url</Label>
          <input
            id="tool-url"
            type="url"
            value={tool.url}
            placeholder="https://example.com/hooks/weather"
            onChange={(event) => update({ url: event.target.value })}
            className={cn(field, input)}
          />
          <p className="text-muted-foreground px-1 text-xs">
            The inputs are posted as JSON. This runs on your own machine, with
            BLOCKS_LIVE_API set to true.
          </p>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        {tried && problem && (
          <p role="alert" className="text-muted-foreground me-auto text-xs">
            {problem}
          </p>
        )}
        <button type="button" className={quietButton} onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className={primaryButton}>
          {others.some((entry) => entry.id === tool.id) ? "Save" : "Make tool"}
        </button>
      </div>
    </form>
  );
}
