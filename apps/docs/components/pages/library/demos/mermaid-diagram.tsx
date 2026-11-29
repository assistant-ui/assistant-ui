"use client";

import { MermaidDiagram } from "@/components/assistant-ui/elements/mermaid-diagram";

const CODE = `sequenceDiagram
    participant U as User
    participant A as Assistant
    participant T as search_docs
    U->>A: How do I persist drafts?
    A->>T: query "draft persistence"
    T-->>A: 3 matches
    A-->>U: Use the thread list adapter`;

export function MermaidDiagramDemo() {
  return (
    <div className="w-full max-w-xl overflow-hidden rounded-lg">
      <div className="bg-muted-foreground/15 text-foreground dark:bg-muted-foreground/20 rounded-t-lg px-4 py-2 text-sm font-semibold">
        mermaid
      </div>
      <MermaidDiagram code={CODE} />
    </div>
  );
}
