"use client";

import {
  HammerIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { field, mono } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  blankInput,
  blankTool,
  INPUT_TYPES,
  isInputType,
  isToolKind,
  problemWith,
  removeTool,
  saveTool,
  setToolOn,
  TOOL_KINDS,
  useCustomTools,
  type CustomTool,
  type ToolInput,
} from "../../lib/custom-tools";
import { TAKEN_NAMES } from "../../lib/tool-prompts";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { editingTool, useEditingTool } from "./overlays";
import { Select } from "./select";
import { Sheet } from "./sheet";
import { primaryButton, quietButton } from "./ui";

const kindLabel = (kind: CustomTool["kind"]) =>
  TOOL_KINDS.find((entry) => entry.value === kind)?.label ?? kind;

/** The tools you made, which the model can call, and the built-in ones beside them. */
export function ToolsPage() {
  const tools = useCustomTools();
  const editing = useEditingTool();
  const [deleting, setDeleting] = useState<CustomTool>();
  const open = tools.find((tool) => tool.id === editing);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between gap-4">
        <p className="text-muted-foreground max-w-md text-[13px] leading-relaxed">
          The model calls these when a message needs one. Make your own: give it
          a name, what it does, and the inputs the model fills in.
        </p>
        <button
          type="button"
          className={cn(primaryButton, "shrink-0 gap-1.5")}
          onClick={() => editingTool.set("new")}
        >
          <PlusIcon className="size-3.5" />
          New tool
        </button>
      </div>

      <Section label="your tools" count={tools.length}>
        {tools.length === 0 ? (
          <p className="text-muted-foreground px-3 py-2 text-[13px]">
            You haven&apos;t made a tool yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-0.5" aria-label="Your tools">
            {tools.map((tool) => (
              <li
                key={tool.id}
                className="hover:bg-foreground/[0.03] flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors"
              >
                <HammerIcon className="text-muted-foreground size-3.5 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span
                      className={cn(
                        mono,
                        "text-foreground/90 truncate text-xs",
                      )}
                    >
                      {tool.name}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {kindLabel(tool.kind)}
                    </span>
                  </span>
                  <span className="text-muted-foreground truncate text-[13px]">
                    {tool.description}
                  </span>
                </span>
                <Switch
                  on={tool.on}
                  label={`Let the model use ${tool.name}`}
                  onChange={(on) => setToolOn(tool.id, on)}
                />
                <TooltipIconButton
                  tooltip="Edit"
                  aria-label={`Edit ${tool.name}`}
                  onClick={() => editingTool.set(tool.id)}
                >
                  <PencilIcon />
                </TooltipIconButton>
                <TooltipIconButton
                  tooltip="Delete"
                  aria-label={`Delete ${tool.name}`}
                  onClick={() => setDeleting(tool)}
                >
                  <Trash2Icon />
                </TooltipIconButton>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Sheet
        open={editing !== null}
        onOpenChange={(next) => {
          if (!next) editingTool.set(null);
        }}
        title={open ? `Edit ${open.name}` : "New tool"}
        className="max-w-xl"
      >
        {editing !== null && (
          <ToolEditor
            key={editing}
            initial={open ?? blankTool()}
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

function Section({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2" aria-label={label}>
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className={cn(mono, "text-muted-foreground")}>{label}</span>
        <span className={cn(mono, "text-muted-foreground tabular-nums")}>
          {count}
        </span>
      </div>
      {children}
    </section>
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
