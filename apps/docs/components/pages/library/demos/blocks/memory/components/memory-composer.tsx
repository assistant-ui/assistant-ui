"use client";

import {
  ComposerPrimitive,
  unstable_useMentionAdapter,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import {
  LexicalComposerInput,
  type DirectiveChipProps,
} from "@assistant-ui/react-lexical";
import { BrainIcon } from "lucide-react";
import {
  Composer,
  ComposerActions,
  ComposerBar,
  ComposerMenuItem,
  ComposerSend,
  ComposerToolbar,
} from "@/components/assistant-ui/elements/composer";
import { floating, mono } from "@/components/assistant-ui/elements/surfaces";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useMemories } from "../lib/memory-store";

/** A memory picked with @, drawn in the message box like Directive text draws it in a sent message. */
function MemoryChip({ directiveId, directiveType, label }: DirectiveChipProps) {
  return (
    <Badge
      variant="secondary"
      data-directive-type={directiveType}
      data-directive-id={directiveId}
      className="items-baseline px-1.5 py-0.5 text-[13px] leading-none [&_svg]:self-center"
    >
      <BrainIcon />
      {label}
    </Badge>
  );
}

export function MemoryComposer() {
  const aui = useAui();
  const { memories } = useMemories();
  const mention = unstable_useMentionAdapter({
    items: memories.map((memory) => ({
      id: memory.id,
      type: "memory",
      label: memory.text,
    })),
  });
  const running = useAuiState((s) => s.thread.isRunning);
  const empty = useAuiState((s) => s.composer.isEmpty);
  const canSend = useAuiState((s) => s.composer.canSend);

  return (
    <ComposerPrimitive.TriggerPopoverRoot>
      <ComposerPrimitive.Root>
        <Composer className="max-w-none">
          <ComposerPrimitive.TriggerPopover
            char="@"
            adapter={mention.adapter}
            aria-label="Saved memories"
            className={cn(
              floating,
              "absolute start-0 bottom-full z-10 mb-2 flex max-h-64 w-80 flex-col gap-0.5 overflow-y-auto rounded-2xl p-1.5",
            )}
          >
            <ComposerPrimitive.TriggerPopover.Directive
              formatter={mention.directive.formatter}
            />
            <ComposerPrimitive.TriggerPopoverItems>
              {(items) => (
                <>
                  <p
                    className={cn(
                      mono,
                      "text-muted-foreground px-2.5 pt-1 pb-0.5",
                    )}
                  >
                    memory
                  </p>
                  {items.length > 0 ? (
                    items.map((item, index) => (
                      <ComposerPrimitive.TriggerPopoverItem
                        key={item.id}
                        item={item}
                        index={index}
                        asChild
                      >
                        <ComposerMenuItem className="data-highlighted:bg-foreground/[0.04] dark:data-highlighted:bg-foreground/[0.06]">
                          <BrainIcon className="text-muted-foreground size-3.5 shrink-0" />
                          <span className="flex-1 truncate text-start">
                            {item.label}
                          </span>
                        </ComposerMenuItem>
                      </ComposerPrimitive.TriggerPopoverItem>
                    ))
                  ) : (
                    <p className="text-muted-foreground px-2.5 py-2 text-[13.5px]">
                      {memories.length === 0
                        ? "Nothing saved yet."
                        : "No memory matches."}
                    </p>
                  )}
                </>
              )}
            </ComposerPrimitive.TriggerPopoverItems>
          </ComposerPrimitive.TriggerPopover>
          <ComposerBar>
            <LexicalComposerInput
              directiveChip={MemoryChip}
              autoFocus
              placeholder="Tell me something to remember, or type @ to see your memories"
              className="[&_.aui-lexical-placeholder]:text-muted-foreground relative min-h-11 w-full px-3 py-2.5 text-[15px] caret-blue-500 dark:caret-blue-400 [&_.aui-lexical-input]:outline-none [&_.aui-lexical-placeholder]:pointer-events-none [&_.aui-lexical-placeholder]:absolute [&_.aui-lexical-placeholder]:inset-x-3 [&_.aui-lexical-placeholder]:top-2.5 [&_.aui-lexical-placeholder]:truncate"
            />
            <ComposerToolbar className="justify-end">
              <ComposerActions>
                <ComposerSend
                  streaming={running}
                  idle={empty}
                  disabled={!running && !canSend}
                  onClick={() =>
                    running ? aui.thread().cancelRun() : aui.composer().send()
                  }
                />
              </ComposerActions>
            </ComposerToolbar>
          </ComposerBar>
        </Composer>
      </ComposerPrimitive.Root>
    </ComposerPrimitive.TriggerPopoverRoot>
  );
}
