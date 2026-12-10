"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CheckIcon, CopyIcon, PlusIcon, SearchIcon } from "lucide-react";
import {
  ShimmerLabel,
  SwapLabel,
  codeScroll,
  codeSurface,
  field,
  fieldInteractive,
  floating,
  ghostButton,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
  inkButton,
  live,
  mono,
  paper,
  pressable,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <h3 className="text-muted-foreground pb-1 text-xs">{title}</h3>
      {children}
    </section>
  );
}

function Recipe({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between gap-4">
      <span className={cn(mono, "text-muted-foreground shrink-0")}>{name}</span>
      <div className="flex min-w-0 items-center justify-end whitespace-nowrap">
        {children}
      </div>
    </div>
  );
}

/** Every recipe in the elements' shared design language, each drawn the way the elements use it. */
export function SurfacesDemo() {
  const [copied, setCopied] = useState(false);
  const [phase, setPhase] = useState<0 | 1>(0);
  useEffect(() => {
    const id = setInterval(
      () => setPhase((value) => (value === 0 ? 1 : 0)),
      2200,
    );
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  return (
    <div className="h-full w-full [scrollbar-width:none] overflow-y-auto [&::-webkit-scrollbar]:hidden">
      <div className="flex min-h-full items-center justify-center px-2 py-4">
        <div className="grid w-full max-w-2xl gap-x-14 gap-y-6 sm:grid-cols-2">
          <Group title="Surfaces">
            <Recipe name="paper">
              <div className={cn(paper, "rounded-2xl px-3.5 py-1.5 text-sm")}>
                Draft the release notes
              </div>
            </Recipe>
            <Recipe name="floating">
              <div
                className={cn(
                  floating,
                  "flex items-center gap-0.5 rounded-2xl p-1 text-sm shadow-lg",
                )}
              >
                <span className="bg-foreground/[0.06] rounded-xl px-2.5 py-0.5">
                  /review
                </span>
                <span className="text-muted-foreground px-2.5 py-0.5">
                  /explain
                </span>
              </div>
            </Recipe>
            <Recipe name="field">
              <div
                className={cn(
                  field,
                  "text-muted-foreground flex h-8 w-44 items-center gap-2 rounded-xl px-2.5 text-sm",
                )}
              >
                <SearchIcon className="size-3.5" />
                Search
              </div>
            </Recipe>
            <Recipe name="fieldInteractive">
              <button
                type="button"
                className={cn(
                  fieldInteractive,
                  "focus-visible:ring-foreground/20 h-8 rounded-full px-3.5 text-sm outline-none focus-visible:ring-1",
                )}
              >
                Explain the fix
              </button>
            </Recipe>
            <Recipe name="codeScroll">
              <div
                className={cn(
                  paper,
                  codeScroll,
                  "w-44 [scrollbar-width:none] rounded-xl",
                )}
              >
                <div
                  className={cn(codeSurface, mono, "px-3 py-2 whitespace-pre")}
                >
                  pnpm vitest run composer --reporter=verbose
                </div>
              </div>
            </Recipe>
            <Recipe name="mono">
              <span className={cn(mono, "text-muted-foreground")}>
                48.2k tokens · 1.8s
              </span>
            </Recipe>
          </Group>
          <div className="flex flex-col gap-6">
            <Group title="Controls">
              <Recipe name="ghostButton">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Add"
                    className={cn(ghostButton, "size-8")}
                  >
                    <PlusIcon className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={copied ? "Copied" : "Copy"}
                    onClick={() => setCopied(true)}
                    className={cn(
                      ghostButton,
                      "grid size-8 place-items-center",
                    )}
                  >
                    <CopyIcon
                      className={cn(
                        iconSwap,
                        "size-4",
                        copied ? iconSwapOut : iconSwapIn,
                      )}
                    />
                    <CheckIcon
                      className={cn(
                        iconSwap,
                        "size-4",
                        copied ? iconSwapIn : iconSwapOut,
                      )}
                    />
                  </button>
                </div>
              </Recipe>
              <Recipe name="inkButton">
                <button
                  type="button"
                  className={cn(
                    inkButton,
                    pressable,
                    "focus-visible:ring-foreground/20 h-8 rounded-full px-4 text-sm font-medium outline-none focus-visible:ring-1",
                  )}
                >
                  Approve
                </button>
              </Recipe>
            </Group>
            <Group title="Motion and ink">
              <Recipe name="SwapLabel">
                <SwapLabel active={phase} className="text-sm">
                  {[
                    <span key="a">Searching the docs</span>,
                    <span key="b">Done</span>,
                  ]}
                </SwapLabel>
              </Recipe>
              <Recipe name="ShimmerLabel">
                <ShimmerLabel className="text-muted-foreground text-sm">
                  Thinking it through
                </ShimmerLabel>
              </Recipe>
              <Recipe name="live">
                <p className="text-sm">
                  New <span className={live}>words land here</span>
                </p>
              </Recipe>
            </Group>
          </div>
        </div>
      </div>
    </div>
  );
}
