"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AssistantCloud,
  AssistantRuntimeProvider,
  useAuiState,
  useCloudThreadListRuntime,
  useRuntimeAdapters,
} from "@assistant-ui/react";
import { useAgUiRuntime } from "@assistant-ui/react-ag-ui";
import { DurableHttpAgent } from "@/lib/durable-agent";
import { durableServerRuns, withDurableRuns } from "@/lib/cloud-durable";
import { createRandomId } from "@/lib/random-id";

const baseUrl =
  process.env["NEXT_PUBLIC_DURABLE_AGENT_URL"] ?? "http://localhost:8000";

// A random id kept in this browser stands in for a signed-in user, which
// suits a local prototype only. In production, take the user from your own
// session, here and on the durable server.
const demoUserId = () => {
  const key = "durable-demo-user";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = createRandomId();
    window.localStorage.setItem(key, id);
  }
  return id;
};

const userId = demoUserId();
const headers = { "X-User-Id": userId };

const cloud = new AssistantCloud({
  baseUrl: process.env["NEXT_PUBLIC_ASSISTANT_BASE_URL"]!,
  authToken: async () => {
    const response = await fetch("/api/assistant-token", {
      method: "POST",
      headers,
    });
    if (!response.ok) throw new Error(`token request: ${response.status}`);
    return ((await response.json()) as { token: string }).token;
  },
});

// One runtime per cloud thread. The durable server keys threads by the cloud
// thread's external id, which `create` sets to the thread's first id.
function useDurableThreadRuntime() {
  const threadId = useAuiState(
    (s) => s.threadListItem.externalId ?? s.threadListItem.id,
  );
  const [agent] = useState(
    () => new DurableHttpAgent({ baseUrl, threadId, headers }),
  );
  useEffect(() => {
    agent.threadId = threadId;
  }, [agent, threadId]);
  const cloudHistory = useRuntimeAdapters()?.history;
  const history = useMemo(
    () => cloudHistory && withDurableRuns(cloudHistory, agent),
    [cloudHistory, agent],
  );
  return useAgUiRuntime({
    agent,
    // The server stores one message per run, so the tab shows one too.
    joinStrategy: "concat-content",
    ...(history ? { adapters: { history } } : undefined),
  });
}

/**
 * Assistant Cloud keeps the thread list and the messages. The durable server
 * runs the agent, holds each run's Cloud lease and stores the reply, so a
 * thread opened or reloaded mid-answer follows the run at once and the list
 * shows which threads are running.
 */
export function CloudRuntimeProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const runtime = useCloudThreadListRuntime({
    cloud,
    runtimeHook: useDurableThreadRuntime,
    unstable_serverRuns: durableServerRuns,
    create: async (threadId) => ({ externalId: threadId }),
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
}
