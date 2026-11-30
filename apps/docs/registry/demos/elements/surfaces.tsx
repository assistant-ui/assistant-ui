"use client";

import { CheckIcon, CopyIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  field,
  floating,
  ghostButton,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
  inkButton,
  live,
  mono,
  paper,
  ShimmerLabel,
  SwapLabel,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4">
      <span className={cn(mono, "text-muted-foreground")}>{name}</span>
      <div className="flex min-w-0 items-center">{children}</div>
    </div>
  );
}

export function SurfacesDemo() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <Row name="paper">
        <div className={cn(paper, "flex flex-col gap-0.5 rounded-[20px] p-4")}>
          <p className="text-[13.5px] font-medium">Deploy preview</p>
          <p className="text-muted-foreground text-[13px]">Ready in 42s</p>
        </div>
      </Row>
      <Row name="floating">
        <div
          className={cn(
            floating,
            "flex w-40 flex-col gap-0.5 rounded-2xl p-1.5 shadow-lg",
          )}
        >
          {[
            { label: "Rename", icon: PencilIcon },
            { label: "Delete", icon: Trash2Icon },
          ].map(({ label, icon: Icon }) => (
            <span
              key={label}
              className="hover:bg-foreground/[0.06] flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px]"
            >
              <Icon className="text-muted-foreground size-3.5" />
              {label}
            </span>
          ))}
        </div>
      </Row>
      <Row name="field">
        <input
          aria-label="Message"
          placeholder="Ask anything"
          className={cn(
            field,
            "placeholder:text-muted-foreground focus-visible:ring-foreground/20 w-full rounded-xl px-3 py-2.5 text-[13.5px] outline-none focus-visible:ring-1",
          )}
        />
      </Row>
      <Row name="ghostButton">
        <button
          type="button"
          onClick={() => setCopied(true)}
          className={cn(
            ghostButton,
            "h-8 gap-1.5 px-3 text-[13px] font-medium",
          )}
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
          <SwapLabel active={copied ? 1 : 0}>
            <>Copy</>
            <>Copied</>
          </SwapLabel>
        </button>
      </Row>
      <Row name="inkButton">
        <button
          type="button"
          className={cn(
            inkButton,
            "flex h-8 items-center rounded-full px-3.5 text-xs font-medium",
          )}
        >
          Send
        </button>
      </Row>
      <Row name="ShimmerLabel">
        <ShimmerLabel className="text-muted-foreground text-[13.5px]">
          Thinking
        </ShimmerLabel>
      </Row>
      <Row name="live">
        <span className={cn(live, "text-[13.5px]")}>Searching the web</span>
      </Row>
    </div>
  );
}
