"use client";

import { ChatTreeThread } from "@/components/assistant-ui/chat-tree/chat-tree-thread";
import type { ToolCallNode } from "@assistant-ui/chat-tree";
import { useTreeChat } from "@assistant-ui/chat-tree/react";
import { CloudSunIcon, LoaderIcon, UnplugIcon } from "lucide-react";
import { Suspense, useState } from "react";

/** get_weather's own UI: the call's args while it runs, its result as a card. */
function WeatherCard({ node }: { node: ToolCallNode }) {
  const args = node.args as { city?: string } | null;
  if (node.status === "failed")
    return (
      <p className="text-destructive text-sm">{node.children[0]?.error}</p>
    );
  const result = node.children[0]?.value as
    | { temperature: number; unit: string; sky: string }
    | undefined;
  return (
    <div className="border-border/60 flex w-full max-w-sm items-center gap-3 rounded-xl border bg-gradient-to-br from-sky-500/10 to-amber-400/10 p-4">
      {result ? (
        <CloudSunIcon className="size-9 text-amber-500" aria-hidden />
      ) : node.status === "connection-lost" ? (
        <UnplugIcon className="text-muted-foreground size-9" aria-hidden />
      ) : (
        <LoaderIcon
          className="text-muted-foreground size-9 animate-spin motion-reduce:animate-none"
          aria-hidden
        />
      )}
      <div>
        <p className="text-muted-foreground text-xs">Weather in</p>
        <p className="font-medium">{args?.city ?? "…"}</p>
      </div>
      {node.status === "connection-lost" && (
        <p className="text-muted-foreground ms-auto text-sm">Connection lost</p>
      )}
      {result && (
        <p className="ms-auto text-2xl font-semibold tabular-nums">
          {result.temperature}
          {result.unit}{" "}
          <span className="text-muted-foreground text-sm font-normal">
            {result.sky}
          </span>
        </p>
      )}
    </div>
  );
}

const tools = { get_weather: WeatherCard };

function Chat() {
  const [id] = useState(() =>
    crypto.getRandomValues(new Uint32Array(4)).join("-"),
  );
  const chat = useTreeChat({ api: "/api/chat", id });
  return <ChatTreeThread chat={chat} tools={tools} />;
}

export default function Home() {
  return (
    <Suspense>
      <Chat />
    </Suspense>
  );
}
