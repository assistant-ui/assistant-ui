// @vitest-environment jsdom

import { act, cleanup, render, screen, within } from "@testing-library/react";
import type { ChatModelAdapter, ThreadMessageLike } from "@assistant-ui/core";
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
  useLocalRuntime,
} from "@assistant-ui/core/react";
import { afterEach, expect, it } from "vitest";
import { ThreadPrimitiveMessages } from "../thread/ThreadMessages";
import { ActionBarPrimitiveRoot } from "./ActionBarRoot";

const model: ChatModelAdapter = { async *run() {} };
const initialMessages: ThreadMessageLike[] = [
  { role: "user", content: [{ type: "text", text: "Monday" }] },
  {
    role: "assistant",
    content: [{ type: "text", text: "Reply Monday" }],
    status: { type: "complete", reason: "stop" },
  },
  { role: "user", content: [{ type: "text", text: "Tuesday" }] },
  {
    role: "assistant",
    content: [{ type: "text", text: "Reply Tuesday" }],
    status: { type: "complete", reason: "stop" },
  },
];

const Message = () => (
  <ActionBarPrimitiveRoot
    autohide="not-last"
    autohideFloat="always"
    className="action-bar"
  >
    <button type="button">Edit</button>
    <button type="button">Copy</button>
    <button type="button">Refresh</button>
  </ActionBarPrimitiveRoot>
);

const Example = () => {
  const runtime = useLocalRuntime(model, { initialMessages });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitiveMessages components={{ Message }} />
    </AssistantRuntimeProvider>
  );
};

const RunningExample = () => {
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({
    messages: [
      {
        id: "running-assistant",
        role: "assistant",
        content: [],
        status: { type: "running" },
      },
    ],
    isRunning: true,
    convertMessage: (message) => message,
    onNew: async () => {},
  });
  const Message = () => (
    <ActionBarPrimitiveRoot
      hideWhenRunning
      autohide="not-last"
      className="action-bar"
    >
      <button type="button">Action</button>
    </ActionBarPrimitiveRoot>
  );

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitiveMessages components={{ Message }} />
    </AssistantRuntimeProvider>
  );
};

afterEach(cleanup);

it("keeps auto-hidden actions in the tab order and reveals each bar on focus", () => {
  const { container } = render(<Example />);
  const actionBars = container.querySelectorAll<HTMLElement>(".action-bar");

  expect(actionBars).toHaveLength(4);

  for (const actionBar of Array.from(actionBars).slice(0, 3)) {
    expect(actionBar.style.opacity).toBe("0");

    for (const name of ["Edit", "Copy", "Refresh"]) {
      const button = within(actionBar).getByRole("button", { name });
      expect(button.tabIndex).toBe(0);

      act(() => button.focus());

      expect(document.activeElement).toBe(button);
      expect(actionBar.style.opacity).not.toBe("0");
      expect(actionBar.getAttribute("data-floating")).toBe("true");
    }

    act(() =>
      within(actionBar).getByRole("button", { name: "Refresh" }).blur(),
    );
    expect(actionBar.style.opacity).toBe("0");
  }

  expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(4);
});

it("keeps hideWhenRunning bars out of the DOM while a reply is running", () => {
  const { container } = render(<RunningExample />);

  expect(container.querySelector(".action-bar")).toBeNull();
});
