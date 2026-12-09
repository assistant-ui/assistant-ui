"use client";

import type { ReactNode } from "react";
import { DeferredHighlight } from "@/components/shared/deferred-highlight";
import { CodeBlock } from "@/components/ui/code-block";

const LANGUAGES: Record<string, string> = {
  json: "json",
  ts: "ts",
  tsx: "tsx",
  local: "bash",
};

/** A command or a file's contents to copy, drawn as the Library draws code everywhere else. */
export function CodeBox({
  label,
  code,
  file,
  language,
}: {
  label: string;
  code: string;
  /** The file the code goes in, shown above it. */
  file?: string;
  /** Defaults to the file's, or to a shell command when there is no file. */
  language?: string;
}) {
  const extension = file?.split(".").pop() ?? "";

  return (
    <CodeBlock
      aria-label={label}
      title={file}
      copyText={code}
      viewportClassName="max-h-40"
      className="my-0 w-full min-w-0"
    >
      <DeferredHighlight
        language={language ?? LANGUAGES[extension] ?? "bash"}
        theme={{ light: "github-light", dark: "github-dark" }}
        addDefaultStyles={false}
        showLanguage={false}
      >
        {code}
      </DeferredHighlight>
    </CodeBlock>
  );
}

/** One row of a setup guide: what the step is on the left, what to copy on the right. */
export function SetupStep({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="grid min-w-0 gap-x-4 gap-y-1.5 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-0.5 sm:pt-2.5">
        <p className="text-xs font-medium">{title}</p>
        {note && (
          <p className="text-muted-foreground text-xs text-pretty">{note}</p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">{children}</div>
    </li>
  );
}
