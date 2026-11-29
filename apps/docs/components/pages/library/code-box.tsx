"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";

export function CodeBox({
  label,
  code,
  file,
}: {
  label: string;
  code: string;
  /** The file the code goes in, shown above it. */
  file?: string;
}) {
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });

  return (
    <div className="border-foreground/10 bg-foreground/[0.025] rounded-control border">
      {file && (
        <p className="border-foreground/10 text-muted-foreground border-b px-3 py-1.5 font-mono text-xs">
          {file}
        </p>
      )}
      <div className="flex items-start">
        <pre className="max-h-56 min-w-0 flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed">
          <code>{code}</code>
        </pre>
        <TooltipIconButton
          tooltip={`Copy: ${label}`}
          onClick={() => copyToClipboard(code)}
          className="m-1.5 size-7"
        >
          {isCopied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
          <span className="sr-only" aria-live="polite">
            {isCopied ? "Copied" : ""}
          </span>
        </TooltipIconButton>
      </div>
    </div>
  );
}
