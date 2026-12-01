"use client";

import { createContext, useContext, useState } from "react";
import { CheckIcon, CodeIcon, CopyIcon, XIcon } from "lucide-react";
import { DeferredHighlight } from "@/components/shared/deferred-highlight";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";

type SampleFrameProps = {
  code?: string;
  children: React.ReactNode;
  className?: string;
};

/** Set where the page already frames the sample, so the sample draws no frame of its own. */
export const SampleFramedContext = createContext(false);

export function SampleFrame({ code, children, className }: SampleFrameProps) {
  const framed = useContext(SampleFramedContext);
  const [showCode, setShowCode] = useState(false);
  const { isCopied: copied, copyToClipboard } = useCopyToClipboard({
    copiedDuration: 2000,
  });

  const ToggleIcon = showCode ? XIcon : CodeIcon;
  const buttonLabel = showCode ? "Hide Code" : "View Code";

  const handleCopy = () => {
    if (!code) return;
    copyToClipboard(code);
  };

  if (framed) {
    return (
      <div className={cn("not-prose relative h-full", className)}>
        {children}
      </div>
    );
  }

  return (
    <div className="not-prose my-6">
      {code && (
        <div className="flex justify-end gap-2 px-1 pb-2">
          {showCode && (
            <button
              type="button"
              onClick={handleCopy}
              className="text-muted-foreground hover:bg-muted hover:text-foreground flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors"
            >
              {copied ? (
                <>
                  <CheckIcon className="size-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <CopyIcon className="size-3.5" />
                  Copy
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCode(!showCode)}
            className="text-muted-foreground hover:bg-muted hover:text-foreground flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors"
          >
            <ToggleIcon className="size-3.5" />
            {buttonLabel}
          </button>
        </div>
      )}

      <div
        className={cn(
          "border-foreground/10 rounded-document relative h-150 border",
          className,
        )}
      >
        {children}
      </div>

      {showCode && code && (
        <div className="mt-3 overflow-hidden rounded-xl bg-zinc-950 text-sm [&_pre]:m-0! [&_pre]:bg-transparent! [&_pre]:p-4!">
          <DeferredHighlight
            language="tsx"
            theme={{ dark: "vitesse-dark", light: "vitesse-dark" }}
            addDefaultStyles={false}
            showLanguage={false}
          >
            {code.trim()}
          </DeferredHighlight>
        </div>
      )}
    </div>
  );
}
