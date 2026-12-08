"use client";

import { GenerativeMarkdown } from "@/components/assistant-ui/elements/generative-markdown";

const VALUE = `### Release checklist

1. Bump the version in \`package.json\`
2. Update the **changelog**

| Platform | Status |
| --- | --- |
| macOS | Passed |
| Windows | Passed |`;

export function GenerativeMarkdownDemo() {
  return (
    <div className="prose prose-sm dark:prose-invert w-full max-w-md">
      <GenerativeMarkdown value={VALUE} />
    </div>
  );
}
