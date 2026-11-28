"use client";

import { GenerativeMarkdown } from "@/components/assistant-ui/elements/generative-markdown";

const VALUE = `### Release checklist

The build passed on **all three** platforms. Before tagging:

1. Bump the version in \`package.json\`
2. Update the changelog
3. Run the smoke tests

| Platform | Status |
| --- | --- |
| macOS | Passed |
| Linux | Passed |
| Windows | Passed |`;

export function GenerativeMarkdownDemo() {
  return (
    <div className="prose prose-sm dark:prose-invert w-full max-w-md">
      <GenerativeMarkdown value={VALUE} />
    </div>
  );
}
