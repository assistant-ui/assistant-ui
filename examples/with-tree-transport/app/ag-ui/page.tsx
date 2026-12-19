"use client";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { useAgUiRuntime } from "@assistant-ui/react-ag-ui";
import { TreeAgent } from "@assistant-ui/tree-transport/ag-ui";
import Link from "next/link";
import { useState } from "react";

export default function AgUi() {
  // The only change from an AG-UI app: TreeAgent where HttpAgent was.
  const [agent] = useState(() => new TreeAgent({ url: "/api/ag-ui" }));
  const runtime = useAgUiRuntime({ agent });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="flex h-full flex-col">
        <nav className="p-2 text-sm">
          <Link href="/">AI SDK</Link> · AG-UI
        </nav>
        <div className="min-h-0 flex-1">
          <Thread />
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}
