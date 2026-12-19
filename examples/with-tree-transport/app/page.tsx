"use client";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { useChatRuntime } from "@assistant-ui/ai-sdk";
import { TreeChatTransport } from "@assistant-ui/tree-transport/ai-sdk";
import Link from "next/link";
import { useState } from "react";

export default function Home() {
  // The only change from an AI SDK app: the transport.
  const [transport] = useState(
    () => new TreeChatTransport({ api: "/api/chat" }),
  );
  const runtime = useChatRuntime({ transport });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="flex h-full flex-col">
        <nav className="p-2 text-sm">
          AI SDK · <Link href="/ag-ui">AG-UI</Link>
        </nav>
        <div className="min-h-0 flex-1">
          <Thread />
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}
