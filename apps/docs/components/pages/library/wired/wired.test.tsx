// @vitest-environment jsdom

import { existsSync } from "node:fs";
import path from "node:path";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registry as publishedItems } from "../../../../../registry/src/registry";
import { WiredComposer } from "./composer";
import { WiredMemoryChips } from "./memory-chips";
import { WIRED_DEMO_COMPONENTS } from "./wired-demos";
import { WIRED_DEMOS, WIRED_THREAD_FILE, wiredDemoKey } from "./wired";
import { WiredTodoList } from "./todo-list";

describe("wired demos", () => {
  it("loads a demo for every entry and no other", () => {
    expect(Object.keys(WIRED_DEMO_COMPONENTS).sort()).toEqual(
      WIRED_DEMOS.map((demo) => wiredDemoKey(demo.slug)).sort(),
    );
  });

  it("has a source file for every entry, and the thread they share", () => {
    expect(
      [
        WIRED_THREAD_FILE,
        ...WIRED_DEMOS.map((demo) => `${demo.slug}.tsx`),
      ].filter((file) => !existsSync(path.join(__dirname, file))),
    ).toEqual([]);
  });

  it("wires only elements the registry app publishes, each once", () => {
    const published = new Set(publishedItems.map((item) => item.name));
    const elements = WIRED_DEMOS.map((demo) => demo.element);
    expect(elements.filter((name) => !published.has(name))).toEqual([]);
    expect(new Set(elements).size).toBe(elements.length);
  });
});

describe("WiredTodoList", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("leaves a failed todo out of the done count when stopped", () => {
    render(<WiredTodoList />);
    fireEvent.click(screen.getByRole("button", { name: "Clean up the repo" }));
    act(() => {
      vi.advanceTimersByTime(2_300);
    });
    expect(screen.getByText("failed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /stop/i }));

    expect(screen.getByText("Stopped with 1 of 4 done.")).toBeTruthy();
  });
});

describe("WiredComposer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const ANSWERED = "Answered. Here is the short version.";
  const SENT_TO_MAX = "Sent to Max. They will answer in this thread.";

  it.each([
    ["ask @", ANSWERED],
    ["write to ben@acme.com", ANSWERED],
    ["@Max review this", SENT_TO_MAX],
    ["forward ben@acme.com to @Max please", SENT_TO_MAX],
  ])(
    "replies to %j using only mentions after whitespace or at the start",
    (message, reply) => {
      render(<WiredComposer />);
      fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
        target: { value: message },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send message" }));
      expect(screen.getByText("Working on it")).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(1_800);
      });

      expect(screen.getByText(reply)).toBeTruthy();
    },
  );

  it("wraps a long command in the reply that repeats it", () => {
    const command = `/${"path".repeat(40)}`;
    render(<WiredComposer />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: command },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    act(() => {
      vi.advanceTimersByTime(1_800);
    });

    const reply = screen.getByText(`Ran ${command}.`, { exact: false });
    expect(reply.classList.contains("break-words")).toBe(true);
  });
});

describe("WiredMemoryChips", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const say = (message: string) => {
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: message },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    act(() => {
      vi.advanceTimersByTime(3_000);
    });
  };
  const forget = (text: string) =>
    fireEvent.click(screen.getByRole("button", { name: `Forget "${text}"` }));
  const remembered = () =>
    screen
      .getAllByRole("button", { name: /^Forget/ })
      .map((button) => button.parentElement?.textContent);

  it("carries kept and forgotten facts into the next message", () => {
    render(<WiredMemoryChips />);
    say("I like tea");
    forget("Prefers TypeScript");
    say("I like coffee");

    expect(remembered()).toEqual([
      "Works in a pnpm monorepo",
      "I like tea",
      "I like coffee",
    ]);
    expect(screen.getByText("remembered 1")).toBeTruthy();
  });

  it("keeps one chip for a fact said twice, and learns a forgotten one again", () => {
    render(<WiredMemoryChips />);
    say("I like tea");
    say("I like tea");
    expect(remembered().filter((text) => text === "I like tea")).toHaveLength(
      1,
    );
    expect(screen.getByText("remembered 1")).toBeTruthy();

    forget("I like tea");
    say("I like tea");
    expect(remembered()).toContain("I like tea");
  });

  it("updates a fact it already knew when it is said again", () => {
    render(<WiredMemoryChips />);
    say("Prefers TypeScript");

    expect(remembered()).toEqual([
      "Prefers TypeScript",
      "Works in a pnpm monorepo",
    ]);
    expect(screen.getByText("remembered 1")).toBeTruthy();
  });
});
