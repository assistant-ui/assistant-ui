"use client";

import { ShieldCheckIcon } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import {
  field,
  ghostButton,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  PageHeader,
  PageSearch,
} from "@/registry/blocks/full-chat/components/chat/page-header";
import {
  blankTool,
  EXAMPLES,
  madePrompt,
  titleOf,
  useCustomTools,
  type CustomTool,
} from "../../lib/custom-tools";
import {
  isToolEnabled,
  setToolEnabled,
  useDisabledTools,
} from "../../lib/tool-settings";
import { Switch } from "./switch";
import { ToolEditor } from "./tool-editor";
import { NewToolMenu, YourTools } from "./your-tools";

export interface ToolsPageTool {
  /** The name the model calls it by, e.g. `show_chart`. */
  name: string;
  title: string;
  description: string;
  /** A message that makes the assistant use this tool. */
  example?: string;
  /** The tool waits for the person to allow it before it runs. */
  needsApproval?: boolean;
}

export interface ToolsPageFamily {
  id: string;
  title: string;
  description: string;
  tools: readonly ToolsPageTool[];
}

const tryButton = cn(
  ghostButton,
  "h-8 shrink-0 gap-1.5 px-3 text-[13px] font-medium",
);

/** The tools the person made, then every built-in tool grouped by family, each with a switch and an example to try. */
export function ToolsPage({
  families,
  onTry,
}: {
  families: readonly ToolsPageFamily[];
  /** Sends the example to a chat; without it, Try it copies the example. */
  onTry?: (example: string) => void;
}) {
  const disabled = useDisabledTools();
  const made = useCustomTools();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<CustomTool>();
  const opener = useRef<HTMLElement | null>(null);
  const edit = (tool: CustomTool, trigger: HTMLElement | null) => {
    opener.current = trigger;
    setEditing(tool);
  };
  const needle = query.trim().toLowerCase();
  const taken = useMemo(
    () =>
      new Set([
        "prompts",
        ...families.flatMap((family) => family.tools.map((tool) => tool.name)),
      ]),
    [families],
  );
  const madeMatches = (tool: CustomTool) =>
    !needle ||
    titleOf(tool.name).toLowerCase().includes(needle) ||
    tool.name.includes(needle) ||
    tool.description.toLowerCase().includes(needle);
  const madeShown = made.filter(madeMatches);
  const examples = EXAMPLES.filter(
    (entry) =>
      !made.some((tool) => tool.id === entry.id || tool.name === entry.name),
  ).filter(madeMatches);

  const all = families.flatMap((family) => family.tools);
  const onCount = all.filter((tool) =>
    isToolEnabled(tool.name, disabled),
  ).length;
  const shown = families
    .map((family) => ({
      ...family,
      tools: family.tools.filter(
        (tool) =>
          !needle ||
          tool.title.toLowerCase().includes(needle) ||
          tool.name.includes(needle) ||
          tool.description.toLowerCase().includes(needle),
      ),
    }))
    .filter((family) => family.tools.length > 0);

  const tryExample = (tool: { title: string }, example: string) => {
    if (onTry) {
      onTry(example);
      return;
    }
    const failed = () =>
      setStatus(`Couldn't copy. Try this in a chat: ${example}`);
    try {
      navigator.clipboard
        .writeText(example)
        .then(
          () =>
            setStatus(
              `Copied the ${tool.title} example. Paste it into a chat to try it.`,
            ),
          failed,
        );
    } catch {
      failed();
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Tools"
          description="What the assistant can use in a chat, and the tools you make for it."
        >
          <PageSearch
            value={query}
            onValueChange={setQuery}
            placeholder="Search tools"
          />
          <NewToolMenu
            onPick={(kind, trigger) => edit(blankTool(kind), trigger)}
          />
        </PageHeader>
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-[13px] tabular-nums">
            {onCount} of {all.length} built-in tools on
          </p>
          <p role="status" className="text-muted-foreground text-xs">
            {status}
          </p>
        </div>
      </div>

      <YourTools
        shown={madeShown}
        examples={examples}
        searching={needle !== ""}
        onTry={(tool) =>
          tryExample({ title: titleOf(tool.name) }, madePrompt(tool))
        }
        onEdit={edit}
      />

      <ToolEditor
        tool={editing}
        others={made}
        taken={taken}
        returnFocus={opener}
        onClose={() => setEditing(undefined)}
      />

      {shown.length === 0 && needle !== "" && (
        <p className="text-muted-foreground text-[13px]">
          No built-in tools match “{query.trim()}”.
        </p>
      )}

      {shown.map((family) => (
        <FamilySection
          key={family.id}
          family={family}
          disabled={disabled}
          onTry={tryExample}
        />
      ))}
    </div>
  );
}

function FamilySection({
  family,
  disabled,
  onTry,
}: {
  family: ToolsPageFamily;
  disabled: readonly string[];
  onTry: (tool: { title: string }, example: string) => void;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5 px-1">
        <h2 id={headingId} className="text-[15px] font-medium tracking-normal">
          {family.title}
        </h2>
        <p className="text-muted-foreground text-[13px]">
          {family.description}
        </p>
      </div>
      <ul className="divide-border/60 flex flex-col divide-y">
        {family.tools.map((tool) => (
          <ToolRow
            key={tool.name}
            tool={tool}
            on={isToolEnabled(tool.name, disabled)}
            onTry={onTry}
          />
        ))}
      </ul>
    </section>
  );
}

function ToolRow({
  tool,
  on,
  onTry,
}: {
  tool: ToolsPageTool;
  on: boolean;
  onTry: (tool: { title: string }, example: string) => void;
}) {
  const detailId = useId();
  const { example } = tool;
  return (
    <li className="flex min-w-0 items-start gap-3 px-1 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              "text-[13.5px] font-medium",
              !on && "text-muted-foreground",
            )}
          >
            {tool.title}
          </span>
          <code className="text-muted-foreground font-mono text-[11px]">
            {tool.name}
          </code>
          {tool.needsApproval && (
            <span
              className={cn(
                field,
                "text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs",
              )}
            >
              <ShieldCheckIcon className="size-3" aria-hidden />
              Asks first
            </span>
          )}
        </div>
        <p id={detailId} className="text-muted-foreground text-[13px]">
          {tool.description}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {example && (
          <button
            type="button"
            className={tryButton}
            aria-label={`Try ${tool.title}`}
            onClick={() => onTry(tool, example)}
          >
            Try it
          </button>
        )}
        <Switch
          on={on}
          label={tool.title}
          describedBy={detailId}
          onChange={(next) => setToolEnabled(tool.name, next)}
          className="ms-1"
        />
      </div>
    </li>
  );
}
