"use client";

import { BookOpenIcon, CheckIcon, CopyIcon, FileTextIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  field,
  ghostButton,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import {
  ToolTimeline,
  type TimelineStat,
  type TimelineStep,
} from "@/components/assistant-ui/elements/tool-timeline";
import { cn } from "@/lib/utils";
import { SKILL_EXAMPLES } from "../../skills/_examples";

const NO_STATS: TimelineStat[] = [];

function resolveSkill(name: string) {
  if (SKILL_EXAMPLES[name]) return name;
  const bare = name.replace(/-skill$/, "");
  return SKILL_EXAMPLES[bare] ? bare : null;
}

/** Renders `code` spans in an outcome sentence in mono. */
function Outcome({ text }: { text: string }) {
  return (
    <p className="text-foreground/90 text-[13.5px] leading-relaxed">
      {text.split("`").map((segment, index) =>
        index % 2 === 1 ? (
          <span
            key={index}
            className={cn(
              mono,
              "bg-foreground/[0.06] text-foreground/80 rounded-md px-1 py-0.5 text-[12px] break-words",
            )}
          >
            {segment}
          </span>
        ) : (
          segment
        ),
      )}
    </p>
  );
}

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setCopied(null);
    }
  };

  return [copied, copy] as const;
}

function CopyButton({
  label,
  copied,
  onCopy,
}: {
  label: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={label}
      title={label}
      className={cn(ghostButton, "size-7 shrink-0")}
    >
      <span className="grid size-3.5">
        <CopyIcon
          aria-hidden
          className={cn(
            iconSwap,
            "size-3.5",
            copied ? iconSwapOut : iconSwapIn,
          )}
        />
        <CheckIcon
          aria-hidden
          className={cn(
            iconSwap,
            "size-3.5",
            copied ? iconSwapIn : iconSwapOut,
          )}
        />
      </span>
    </button>
  );
}

export function SkillExamplesDemo({ name }: { name: string }) {
  const skill = resolveSkill(name);
  const examples = skill ? (SKILL_EXAMPLES[skill] ?? []) : [];
  const headingId = useId();
  const panelId = useId();
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [selected, setSelected] = useState(0);
  const [open, setOpen] = useState(true);
  const [copied, copy] = useCopy();

  const example = examples[selected] ?? examples[0];
  if (!skill || !example) return null;

  const install = `npx skills add assistant-ui/skills --skill ${skill}`;
  const steps: TimelineStep[] = [
    { id: "skill", verb: "Loaded skill", chip: skill, icon: BookOpenIcon },
    ...example.reads.map((path) => ({
      id: path,
      verb: "Read",
      chip: path,
      icon: FileTextIcon,
    })),
  ];
  const fileCount = example.reads.length;
  const summary = `Loaded ${skill}, read ${fileCount} ${fileCount === 1 ? "file" : "files"}`;

  const select = (index: number) => {
    const next = (index + examples.length) % examples.length;
    setSelected(next);
    chipRefs.current[next]?.focus();
  };

  const onChipKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const keys: Record<string, number> = {
      ArrowRight: selected + 1,
      ArrowDown: selected + 1,
      ArrowLeft: selected - 1,
      ArrowUp: selected - 1,
      Home: 0,
      End: examples.length - 1,
    };
    const target = keys[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(target);
  };

  return (
    <section
      aria-labelledby={headingId}
      className="flex w-full max-w-xl flex-col gap-3"
    >
      <h2
        id={headingId}
        className="flex items-baseline gap-2 text-[13.5px] font-medium"
      >
        Example prompts
        <span className={cn(mono, "text-muted-foreground text-[12px]")}>
          {skill}
        </span>
      </h2>

      <div
        role="radiogroup"
        aria-labelledby={headingId}
        className="flex flex-wrap gap-1.5"
      >
        {examples.map((item, index) => {
          const checked = index === selected;
          return (
            <button
              key={item.prompt}
              ref={(node) => {
                chipRefs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-controls={panelId}
              tabIndex={checked ? 0 : -1}
              onClick={() => setSelected(index)}
              onKeyDown={onChipKeyDown}
              className={cn(
                "focus-visible:ring-foreground/20 max-w-full truncate rounded-lg px-2.5 py-1.5 text-start text-[13px] outline-none focus-visible:ring-1 sm:max-w-[17rem]",
                "transition-colors motion-reduce:transition-none",
                checked
                  ? cn(field, "text-foreground")
                  : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground/90",
              )}
            >
              {item.prompt}
            </button>
          );
        })}
      </div>

      <div
        id={panelId}
        className={cn(paper, "flex flex-col gap-4 rounded-xl p-4")}
      >
        <div className="flex items-start justify-end gap-1.5">
          <CopyButton
            label="Copy prompt"
            copied={copied === "prompt"}
            onCopy={() => void copy("prompt", example.prompt)}
          />
          <p
            className={cn(
              field,
              "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
            )}
          >
            <span className="sr-only">Developer: </span>
            {example.prompt}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <span className="sr-only">Agent:</span>
          <ToolTimeline
            steps={steps}
            visibleSteps={steps.length}
            streaming={false}
            open={open}
            onOpenChange={setOpen}
            restingLabel={summary}
            activeLabel={summary}
            stats={NO_STATS}
            className="max-w-full motion-reduce:**:animate-none"
          />
          <Outcome text={example.outcome} />
        </div>
      </div>

      <div
        className={cn(
          field,
          "flex items-center gap-2 rounded-lg py-1 ps-3 pe-1",
        )}
      >
        <span
          className={cn(
            mono,
            "text-foreground/80 min-w-0 flex-1 overflow-x-auto text-[12px] whitespace-nowrap",
          )}
        >
          {install}
        </span>
        <CopyButton
          label="Copy install command"
          copied={copied === "install"}
          onCopy={() => void copy("install", install)}
        />
      </div>

      <span role="status" className="sr-only">
        {copied === "prompt"
          ? "Prompt copied"
          : copied === "install"
            ? "Install command copied"
            : ""}
      </span>
    </section>
  );
}
