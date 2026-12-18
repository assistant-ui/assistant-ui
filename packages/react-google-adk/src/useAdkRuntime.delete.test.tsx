// @vitest-environment jsdom

import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { AssistantRuntime } from "@assistant-ui/core";
import { AssistantRuntimeProvider } from "@assistant-ui/core/react";
import { useAdkRuntime } from "./useAdkRuntime";
import { settleOutsideAct } from "./tests/settleOutsideAct";

it("deletes the custom session by its external id without cloud", async () => {
  const deleteSession = vi.fn(async () => {});
  let runtime!: AssistantRuntime;
  const App = () => {
    runtime = useAdkRuntime({
      stream: vi.fn(),
      create: async () => ({ externalId: "session-7" }),
      delete: deleteSession,
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        {null}
      </AssistantRuntimeProvider>
    );
  };
  render(<App />);
  await settleOutsideAct(() => runtime.threads.getLoadThreadsPromise());
  const item = runtime.threads.mainItem;
  await settleOutsideAct(() => item.initialize());
  expect(item.getState().externalId).toBe("session-7");
  await settleOutsideAct(() => item.delete());
  expect(deleteSession).toHaveBeenCalledExactlyOnceWith("session-7");
});
