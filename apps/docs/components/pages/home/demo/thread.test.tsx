// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AssistantRuntimeProvider, useLocalRuntime } from "@assistant-ui/react";
import { Thread } from "./thread";

vi.mock("@/lib/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session")>()),
  useSession: () => ({ status: "disabled" }),
}));

vi.mock("@/lib/demo-usage-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/demo-usage-client")>()),
  useDemoUsage: () => ({ status: "loading" }),
}));

vi.mock("@farm.js/core/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/navigation")>()),
  usePathname: () => "/",
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Conversation() {
  const runtime = useLocalRuntime(
    {
      async run() {
        return { content: [] };
      },
    },
    {
      initialMessages: [
        { role: "user", content: "Explain the migration." },
        { role: "assistant", content: "The **production** app runs on Farm." },
      ],
    },
  );
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread />
    </AssistantRuntimeProvider>
  );
}

it("loads both message renderers and preserves assistant Markdown", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  // Transform the lazily loaded renderers first, so findByText's one-second
  // wait covers the dynamic import rather than vitest compiling the module.
  await import("./messages");
  render(<Conversation />);
  const userMessage = await screen.findByText("Explain the migration.");
  const emphasis = await screen.findByText("production", {
    selector: "strong",
  });
  expect(emphasis.closest('[data-role="assistant"]')?.textContent).toContain(
    "The production app runs on Farm.",
  );
  fireEvent.mouseEnter(userMessage.closest('[data-role="user"]')!);
  expect(screen.getByRole("button", { name: "Edit message" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Copy response" })).toBeTruthy();
});
