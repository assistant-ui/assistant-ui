"use client";

import type { AssistantCloud } from "assistant-cloud";
import type { CloudServerRuns } from "./AssistantCloudThreadHistoryAdapter";
import type { AssistantRuntime } from "../../../runtime/api/assistant-runtime";
import { useRemoteThreadListRuntime } from "../useRemoteThreadListRuntime";
import { useCloudThreadListAdapter } from "./useCloudThreadListAdapter";

type ThreadData = {
  externalId: string;
};

type CloudThreadListAdapter = {
  cloud: AssistantCloud;
  scopeId?: string | undefined;

  runtimeHook: () => AssistantRuntime;

  /** @deprecated Experimental since 2026-12-10. Not scheduled for removal; the API may change in any release. */
  unstable_serverRuns?: CloudServerRuns;

  create?(threadId: string): Promise<ThreadData>;
  delete?(threadId: string): Promise<void>;
};

export function useCloudThreadListRuntime({
  runtimeHook,
  ...adapterOptions
}: CloudThreadListAdapter) {
  const adapter = useCloudThreadListAdapter(adapterOptions);
  return useRemoteThreadListRuntime({
    runtimeHook,
    adapter,
    allowNesting: true,
  });
}
