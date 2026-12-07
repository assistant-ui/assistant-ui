import { useCallback, useState } from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import { actionBarRefreshRunDisabled } from "../../store/primitive-predicates";
import { threadRuntimeCoreOf } from "../../runtime/api/thread-runtime";

export const useActionBarRefreshRun = () => {
  const aui = useAui();
  const disabled = useAuiState(actionBarRefreshRunDisabled);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(() => {
    setIsRefreshing(true);
    const core = threadRuntimeCoreOf(aui.thread().__internal_getRuntime?.());
    void (core?.__internal_refreshRun?.() ?? Promise.resolve())
      .catch((error: unknown) => {
        console.warn("[assistant-ui] Refreshing the run failed:", error);
      })
      .finally(() => setIsRefreshing(false));
  }, [aui]);

  return { refresh, disabled: disabled || isRefreshing, isRefreshing };
};
