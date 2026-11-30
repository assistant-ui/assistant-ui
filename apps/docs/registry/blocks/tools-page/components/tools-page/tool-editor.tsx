"use client";

import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { type RefObject, useId, useState } from "react";
import {
  field,
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { Select } from "@/registry/blocks/full-chat/components/chat/select";
import {
  blankInput,
  INPUT_TYPES,
  isInputType,
  isToolKind,
  problemWith,
  saveTool,
  TOOL_KINDS,
  type CustomTool,
  type ToolInput,
} from "../../lib/custom-tools";
import { Switch } from "./switch";

const input = cn(
  field,
  "text-foreground/90 placeholder:text-muted-foreground focus-visible:ring-foreground/20 w-full min-w-0 rounded-xl px-3 py-2.5 text-[13.5px] outline-none focus-visible:ring-1",
);

const quietButton =
  "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 focus-visible:ring-foreground/20 h-8 rounded-full px-3.5 text-xs font-medium outline-none transition-[background-color,color,scale] duration-150 focus-visible:ring-1 active:scale-[0.96]";

/** Lowercase, with spaces and dashes as underscores, as tool and input names need. */
const asName = (value: string) =>
  value
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");

/** Makes or changes one of the person's tools, as a card over the page. */
export function ToolEditor({
  tool,
  others,
  taken,
  returnFocus,
  onClose,
}: {
  /** The tool to edit, or a blank one to make; nothing while closed. */
  tool: CustomTool | undefined;
  others: readonly CustomTool[];
  /** Names a made tool can't take, like the built-in tools'. */
  taken: ReadonlySet<string>;
  /** The button that opened the editor, which gets focus back when it closes. */
  returnFocus?: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  return (
    <Dialog.Root
      open={tool !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/20 duration-150" />
        <Dialog.Popup
          {...(returnFocus ? { finalFocus: returnFocus } : {})}
          className={cn(
            paper,
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[20px] p-4 duration-150 outline-none",
          )}
        >
          {tool && (
            <ToolForm
              key={tool.id}
              initial={tool}
              others={others}
              taken={taken}
              onDone={onClose}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ToolForm({
  initial,
  others,
  taken,
  onDone,
}: {
  initial: CustomTool;
  others: readonly CustomTool[];
  taken: ReadonlySet<string>;
  onDone: () => void;
}) {
  const id = useId();
  const [tool, setTool] = useState(initial);
  const [tried, setTried] = useState(false);
  const editing = others.some((entry) => entry.id === tool.id);
  const problem = problemWith(tool, others, taken);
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
  const hint = placeholders ? (
    <span className="text-muted-foreground text-xs">
      Fill in inputs with {placeholders}.
    </span>
  ) : null;

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (problem) return;
        saveTool({ ...tool, description: tool.description.trim() });
        onDone();
      }}
    >
      <Dialog.Title className="text-[13.5px] font-medium tracking-normal">
        {editing ? "Edit tool" : "New tool"}
      </Dialog.Title>

      <label className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs">Name</span>
        <input
          value={tool.name}
          placeholder="get_weather"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => update({ name: asName(event.target.value) })}
          className={cn(input, "font-mono text-[13px]")}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs">
          What it does, so the model knows when to use it
        </span>
        <textarea
          rows={2}
          value={tool.description}
          placeholder="Get today's weather for a city."
          onChange={(event) => update({ description: event.target.value })}
          className={cn(input, "resize-none")}
        />
      </label>

      <div
        role="group"
        aria-labelledby={`${id}-inputs`}
        className="flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-3">
          <span id={`${id}-inputs`} className="text-muted-foreground text-xs">
            Inputs
          </span>
          <button
            type="button"
            className={cn(
              ghostButton,
              "h-7 px-2.5 text-xs font-medium [&_svg]:size-3.5",
            )}
            onClick={() => update({ inputs: [...tool.inputs, blankInput()] })}
          >
            Add input
          </button>
        </div>
        {tool.inputs.length === 0 && (
          <p className="text-muted-foreground text-[13px]">
            No inputs: the model calls it without filling anything in.
          </p>
        )}
        {tool.inputs.map((entry, index) => (
          <div
            key={index}
            role="group"
            aria-label={`Input ${index + 1}`}
            className={cn(field, "flex flex-col gap-2 rounded-2xl p-2")}
          >
            <div className="flex items-center gap-2">
              <input
                aria-label="Input name"
                value={entry.name}
                placeholder="city"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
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
              <button
                type="button"
                aria-label={`Remove input ${index + 1}`}
                className={cn(ghostButton, "size-8 shrink-0 [&_svg]:size-4")}
                onClick={() =>
                  update({
                    inputs: tool.inputs.filter((_, at) => at !== index),
                  })
                }
              >
                <XIcon />
              </button>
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
              <span className="text-muted-foreground flex shrink-0 items-center gap-2 px-1 text-xs">
                <Switch
                  on={entry.required}
                  label={`Input ${index + 1} is required`}
                  onChange={(required) => updateInput(index, { required })}
                />
                <span aria-hidden>Required</span>
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <span aria-hidden className="text-muted-foreground text-xs">
          When the model calls it
        </span>
        <Select
          label="When the model calls it"
          value={tool.kind}
          onValueChange={(value) => {
            if (isToolKind(value)) update({ kind: value });
          }}
          options={TOOL_KINDS}
          className="w-full"
        />
        {kind && (
          <span className="text-muted-foreground text-xs">{kind.detail}</span>
        )}
      </div>

      {tool.kind === "reply" && (
        <label className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs">Reply</span>
          <textarea
            rows={3}
            value={tool.reply}
            placeholder="It's 21°C and sunny in {city}."
            onChange={(event) => update({ reply: event.target.value })}
            className={cn(input, "resize-none")}
          />
          {hint}
        </label>
      )}
      {tool.kind === "ask" && (
        <label className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs">Question</span>
          <textarea
            rows={2}
            value={tool.question}
            placeholder="What's your budget for {item}?"
            onChange={(event) => update({ question: event.target.value })}
            className={cn(input, "resize-none")}
          />
          {hint}
        </label>
      )}
      {tool.kind === "url" && (
        <label className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs">URL</span>
          <input
            type="url"
            value={tool.url}
            placeholder="https://example.com/hooks/weather"
            onChange={(event) => update({ url: event.target.value })}
            className={input}
          />
          <span className="text-muted-foreground text-xs">
            The inputs are posted as JSON. This runs on your own machine, with{" "}
            <span className={mono}>BLOCKS_LIVE_API</span> set to true.
          </span>
        </label>
      )}

      <div className="flex items-center gap-2">
        <p
          role="alert"
          className="text-muted-foreground min-w-0 flex-1 text-xs"
        >
          {tried ? problem : null}
        </p>
        <Dialog.Close className={quietButton}>Cancel</Dialog.Close>
        <button
          type="submit"
          className={cn(
            inkButton,
            "flex h-8 shrink-0 items-center rounded-full px-3.5 text-xs font-medium",
          )}
        >
          {editing ? "Save" : "Make tool"}
        </button>
      </div>
    </form>
  );
}
