"use client";

import { Menu } from "@base-ui/react/menu";
import {
  EllipsisIcon,
  GlobeIcon,
  MessageCircleQuestionMarkIcon,
  MessageSquareTextIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  type LucideIcon,
} from "lucide-react";
import { type ReactNode, useId, useRef, useState } from "react";
import {
  field,
  ghostButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  itemClass,
  popupClass,
} from "@/registry/blocks/full-chat/components/chat/chat-list";
import { ConfirmDialog } from "@/registry/blocks/full-chat/components/chat/confirm-dialog";
import { createButton } from "@/registry/blocks/full-chat/components/chat/page-header";
import {
  addExample,
  removeTool,
  setToolOn,
  titleOf,
  TOOL_KINDS,
  type CustomTool,
  type ToolKind,
} from "../../lib/custom-tools";
import { Switch } from "./switch";

const KIND_ICONS: Record<ToolKind, LucideIcon> = {
  reply: MessageSquareTextIcon,
  ask: MessageCircleQuestionMarkIcon,
  url: GlobeIcon,
};

const KIND_CHIPS: Record<ToolKind, string> = {
  reply: "Replies",
  ask: "Asks you",
  url: "Calls a URL",
};

const labelButton = cn(
  ghostButton,
  "h-8 shrink-0 gap-1.5 px-3 text-[13px] font-medium [&_svg]:size-3.5",
);

/** The tools the person made, which the model can call, with examples to add. */
export function YourTools({
  shown,
  examples,
  searching,
  onTry,
  onEdit,
}: {
  /** The tools the person made that the search leaves. */
  shown: readonly CustomTool[];
  /** Examples not added yet that the search leaves. */
  examples: readonly CustomTool[];
  searching: boolean;
  onTry: (tool: CustomTool) => void;
  onEdit: (tool: CustomTool, trigger: HTMLElement | null) => void;
}) {
  const headingId = useId();
  const [deleting, setDeleting] = useState<CustomTool>();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex min-w-0 flex-col gap-0.5 px-1">
        <h2 id={headingId} className="text-[15px] font-medium tracking-normal">
          Your tools
        </h2>
        <p className="text-muted-foreground text-[13px]">
          Tools you make: they reply with text, ask you in the chat, or call a
          URL.
        </p>
      </div>

      {shown.length > 0 ? (
        <ul className="divide-border/60 flex flex-col divide-y">
          {shown.map((tool) => (
            <MadeToolRow
              key={tool.id}
              tool={tool}
              onTry={() => onTry(tool)}
              onEdit={(trigger) => onEdit(tool, trigger)}
              onDelete={() => setDeleting(tool)}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground px-1 py-3 text-[13px]">
          {searching
            ? "None of your tools match."
            : "No tools yet. Add an example below, or make your own with New tool."}
        </p>
      )}

      {examples.length > 0 && (
        <div className="flex flex-col gap-1 pt-2">
          <span className={cn(mono, "text-muted-foreground px-1")}>
            examples
          </span>
          <ul className="divide-border/60 flex flex-col divide-y">
            {examples.map((tool) => (
              <ToolLine key={tool.id} tool={tool} on>
                <button
                  type="button"
                  className={labelButton}
                  aria-label={`Add ${titleOf(tool.name)}`}
                  onClick={() => addExample(tool)}
                >
                  <PlusIcon />
                  Add
                </button>
              </ToolLine>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={deleting !== undefined}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
        title="Delete tool?"
        description={`The model can no longer call ${deleting?.name ?? ""}. Chats that used it keep what it returned.`}
        action="Delete"
        onConfirm={() => {
          if (deleting) removeTool(deleting.id);
        }}
      />
    </section>
  );
}

/** A tool's title, the name the model calls it by, how it answers, and what it does. */
function ToolLine({
  tool,
  on,
  detailId,
  children,
}: {
  tool: CustomTool;
  on: boolean;
  detailId?: string;
  children: ReactNode;
}) {
  const Icon = KIND_ICONS[tool.kind];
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
            {titleOf(tool.name)}
          </span>
          <code className="text-muted-foreground font-mono text-[11px]">
            {tool.name}
          </code>
          <span
            className={cn(
              field,
              "text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs",
            )}
          >
            <Icon className="size-3" aria-hidden />
            {KIND_CHIPS[tool.kind]}
          </span>
        </div>
        <p id={detailId} className="text-muted-foreground text-[13px]">
          {tool.description}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </li>
  );
}

function MadeToolRow({
  tool,
  onTry,
  onEdit,
  onDelete,
}: {
  tool: CustomTool;
  onTry: () => void;
  onEdit: (trigger: HTMLElement | null) => void;
  onDelete: () => void;
}) {
  const detailId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const title = titleOf(tool.name);
  return (
    <ToolLine tool={tool} on={tool.on} detailId={detailId}>
      <button
        type="button"
        className={labelButton}
        aria-label={`Try ${title}`}
        onClick={onTry}
      >
        Try it
      </button>
      <Menu.Root>
        <Menu.Trigger
          ref={trigger}
          aria-label={`Options for ${title}`}
          className={cn(ghostButton, "size-8 [&_svg]:size-4")}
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
            <Menu.Popup className={cn(popupClass, "w-40")}>
              <Menu.Item
                className={itemClass}
                onClick={() => onEdit(trigger.current)}
              >
                <PencilIcon className="text-muted-foreground size-3.5 shrink-0" />
                Edit
              </Menu.Item>
              <Menu.Item className={itemClass} onClick={onDelete}>
                <Trash2Icon className="text-muted-foreground size-3.5 shrink-0" />
                Delete
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Switch
        on={tool.on}
        label={title}
        describedBy={detailId}
        onChange={(on) => setToolOn(tool.id, on)}
        className="ms-1"
      />
    </ToolLine>
  );
}

/** The New tool button: a menu with a new tool of each kind. */
export function NewToolMenu({
  onPick,
}: {
  /** Gets the kind picked and the button, which the editor gives focus back to. */
  onPick: (kind: ToolKind, trigger: HTMLElement | null) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Menu.Root>
      <Menu.Trigger ref={trigger} className={createButton}>
        <PlusIcon aria-hidden />
        New tool
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          className="z-50 outline-none"
        >
          <Menu.Popup className={cn(popupClass, "w-56")}>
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
                    onClick={() => onPick(kind.value, trigger.current)}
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
