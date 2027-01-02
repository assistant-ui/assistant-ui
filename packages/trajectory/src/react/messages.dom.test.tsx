// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import type { Message, MessageCall } from "../convert/message.ts";
import { messageTree, plainMessageTree } from "../tree/message.ts";
import type { CallNode, MessageTree } from "../tree/nodes.ts";
import { TrajectoryMessage, TrajectoryMessages } from "./messages.tsx";

const message = (
  id: string,
  children: Message["children"],
  more: Partial<Message> = {},
): Promise<MessageTree> =>
  messageTree(
    {
      type: "message",
      id,
      role: "assistant",
      status: "done",
      harness: "claude-code",
      children,
      ...more,
    },
    { maxBytes: 100_000 },
  );
const call = (
  id: string,
  name: string,
  input: MessageCall["input"],
  more: Partial<MessageCall> = {},
): MessageCall => ({ type: "call", id, name, status: "done", input, ...more });

const view = (messages: MessageTree[]) => (
  <TrajectoryMessages messages={messages}>
    {messages.map((one) => (
      <TrajectoryMessage key={one.id} message={one} />
    ))}
  </TrajectoryMessages>
);

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

describe("TrajectoryMessage", () => {
  it("draws words, a person's as typed, and an error", async () => {
    const { container } = render(
      view([
        await message("u", [{ type: "text", text: "Fix **it**\nnow" }], {
          role: "user",
        }),
        await message("a", [
          { type: "text", text: "Fixed **it**." },
          { type: "error", message: "The connection was lost" },
        ]),
      ]),
    );
    expect(container.textContent).toContain("Fix **it**\nnow");
    expect(container.querySelector("strong")?.textContent).toBe("it");
    expect(screen.getByRole("alert").textContent).toBe(
      "The connection was lost",
    );
  });

  it("keeps the line breaks of text that wasn't read as markdown", async () => {
    const plain = plainMessageTree(
      {
        type: "message",
        id: "a",
        role: "assistant",
        status: "done",
        harness: "claude-code",
        children: [{ type: "text", text: "  One\ntwo" }],
      },
      { maxBytes: 100_000 },
    );
    const { container } = render(
      view([plain, await message("b", [{ type: "text", text: "One\ntwo" }])]),
    );
    const [written, read] = container.querySelectorAll("safe-hast");
    expect(written!.className).toContain("whitespace-pre-wrap");
    expect(written!.style.whiteSpace).toBe("pre-wrap");
    expect(written!.textContent).toBe("  One\ntwo");
    expect(read!.className).not.toContain("whitespace-pre-wrap");
    expect(read!.style.whiteSpace).toBe("");
  });

  it("keeps what is drawn as a message grows", async () => {
    const words = { type: "text", text: "First." } as const;
    const running = call("c", "Bash", { command: "ls" }, { status: "running" });
    const { container, rerender } = render(
      view([await message("a", [words, running], { status: "streaming" })]),
    );
    const paragraph = container.querySelector("p");
    const row = screen.getByRole("button");
    expect(row.dataset["status"]).toBe("running");
    rerender(
      view([
        await message("a", [
          words,
          { ...running, status: "done", preview: "a.txt", bytes: 5 },
          { type: "text", text: "One file." },
        ]),
      ]),
    );
    expect(container.querySelector("p")).toBe(paragraph);
    expect(screen.getByRole("button")).toBe(row);
    expect(row.dataset["status"]).toBe("done");
  });

  it("copies code in an answer without what a terminal would obey", async () => {
    const { container } = render(
      view([
        await message("a", [{ type: "text", text: "Run `ls\u001b[2J\t-a`" }]),
      ]),
    );
    const code = container.querySelector("code")!;
    window.getSelection()!.selectAllChildren(code);
    let copied = "";
    fireEvent.copy(code, {
      clipboardData: { setData: (_: string, text: string) => (copied = text) },
    });
    expect(copied).toBe("ls[2J\t-a");
  });

  it("copies an answer without the marks that set its direction", async () => {
    const { container } = render(
      view([
        await message("a", [{ type: "text", text: "a\u200fb\u061c\u200ec" }]),
      ]),
    );
    const prose = container.querySelector("safe-hast")!;
    window.getSelection()!.selectAllChildren(prose);
    let copied = "";
    fireEvent.copy(prose, {
      clipboardData: { setData: (_: string, text: string) => (copied = text) },
    });
    expect(copied).toBe("abc");
  });

  it("keeps a response open as its call ends", async () => {
    const running = call("c", "Bash", { command: "ls" }, { status: "running" });
    const { rerender } = render(view([await message("a", [running])]));
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Still running.")).toBeTruthy();
    rerender(
      view([
        await message("a", [{ ...running, status: "done", preview: "a.txt" }]),
      ]),
    );
    expect(await screen.findByText("a.txt")).toBeTruthy();
    expect(screen.queryByText("Still running.")).toBeNull();
  });

  it("doesn't take a call without a result for one without output", async () => {
    render(
      view([
        await message("a", [
          call("c", "Read", { file_path: "a" }, { status: "unknown" }),
        ]),
      ]),
    );
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("No output recorded.")).toBeTruthy();
  });

  it("says that a call that ended had no output", async () => {
    render(view([await message("a", [call("c", "Read", { file_path: "a" })])]));
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("No output.")).toBeTruthy();
  });

  it("says that a subagent whose call has no result stopped", async () => {
    render(
      view([
        await message("a", [
          call(
            "c",
            "Agent",
            { description: "Read", prompt: "x" },
            { status: "unknown" },
          ),
        ]),
      ]),
    );
    const chip = document.querySelector<HTMLElement>(
      '[data-slot="trajectory-transcript-task-state"]',
    )!;
    expect(chip.dataset["state"]).toBe("failed");
    expect(chip.textContent).toBe("stopped");
  });

  it("says that a system message was cut", async () => {
    const { container } = render(
      view([
        await message("s", [{ type: "text", text: "Began", bytes: 9_000 }], {
          role: "system",
        }),
      ]),
    );
    expect(container.textContent).toContain("This is the beginning of 8.8 KB.");
  });

  it("says how large a cut part was beside it, an error too", async () => {
    const { container } = render(
      view([
        await message(
          "s",
          [
            { type: "text", text: "Began", bytes: 9_000 },
            { type: "text", text: "<system-reminder>Whole</system-reminder>" },
          ],
          { role: "system" },
        ),
        await message("a", [{ type: "error", message: "Lost", bytes: 2_048 }]),
      ]),
    );
    expect(container.textContent).toMatch(
      /Began.*beginning of 8\.8 KB\..*Lost.*beginning of 2 KB\./s,
    );
    const [cut, reminder] = container.querySelectorAll(
      '[data-slot="trajectory-transcript-left-out"], [aria-label="System reminder"]',
    );
    expect(cut!.getAttribute("data-slot")).not.toBeNull();
    expect(reminder!.getAttribute("aria-label")).toBe("System reminder");
  });

  it("says how large a cut output was", async () => {
    render(
      view([
        await message("a", [
          call("c", "Bash", { command: "ls" }, { preview: "a", bytes: 48_200 }),
        ]),
      ]),
    );
    fireEvent.click(screen.getByRole("button"));
    expect(
      await screen.findByText("Its output is cut: 47.1 KB in all."),
    ).toBeTruthy();
  });

  it("ends a subagent's call with a later message's notification, which points back at it", async () => {
    const started = await message("a", [
      call(
        "c",
        "Agent",
        { description: "Read the log", prompt: "x", run_in_background: true },
        { preview: "Async agent launched" },
      ),
    ]);
    const state = () =>
      document.querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-task-state"]',
      )?.dataset["state"];
    const { rerender } = render(view([started]));
    expect(state()).toBe("background");
    const notice = await message(
      "n",
      [
        {
          type: "text",
          text: "<task-notification><tool-use-id>c</tool-use-id><status>completed</status><summary>Done reading</summary><usage><total_tokens>41200</total_tokens><tool_uses>6</tool_uses></usage></task-notification>",
        },
      ],
      { role: "system" },
    );
    rerender(view([started, notice]));
    expect(state()).toBe("done");
    fireEvent.click(screen.getByRole("button", { name: /Read the log/ }));
    expect((await screen.findByRole("dialog")).textContent).toContain(
      "41.2k tokens · 6 tool uses",
    );
    fireEvent.click(screen.getByRole("button", { name: /Read the log/ }));
    const row = document.querySelector<HTMLElement>(
      '[data-action-id="c"] button',
    )!;
    fireEvent.click(screen.getByRole("button", { name: "Show call" }));
    await waitFor(() => expect(document.activeElement).toBe(row));
  });

  it("doesn't say that a subagent launched in the background runs, where no notification is here", async () => {
    const launch = (status: MessageCall["status"]) =>
      message("a", [
        call(
          "c",
          "Agent",
          { description: "Read", prompt: "x", run_in_background: true },
          status === "done" ? { preview: "Async agent launched" } : { status },
        ),
      ]);
    const chip = () =>
      document.querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-task-state"]',
      )!;
    const { rerender } = render(view([await launch("done")]));
    expect(chip().textContent).toBe("in the background");
    expect(chip().querySelector(".animate-pulse")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Read/ }));
    expect((await screen.findByRole("dialog")).textContent).not.toContain(
      "Still running",
    );
    rerender(view([await launch("running")]));
    expect(chip().dataset["state"]).toBe("running");
  });

  const DONE = {
    type: "text",
    text: "<task-notification><tool-use-id>c</tool-use-id><status>completed</status><summary>Done</summary><result>One\ntwo</result></task-notification>",
  } as const;

  it("keeps a notification whole where its call can't show it", async () => {
    const launch = await message("a", [
      call("c", "Bash", { command: "sleep 9", run_in_background: true }),
    ]);
    const notice = await message("n", [DONE], { role: "system" });
    const { container } = render(view([launch, notice]));
    expect(screen.queryByRole("button", { name: "Show call" })).toBeNull();
    expect(container.querySelector("safe-hast")?.textContent).toBe("One\ntwo");
  });

  it("leaves a launch's message whole when its notification can't be drawn", async () => {
    const launch = await message("a", [
      call(
        "c",
        "Agent",
        { description: "Read", prompt: "x", run_in_background: true },
        { preview: "Async agent launched" },
      ),
    ]);
    const read = await message("n", [DONE], { role: "system" });
    const bare = (children: unknown) =>
      ({
        ...read,
        children: read.children.map((node) => ({ ...node, children })),
      }) as MessageTree;
    const chip = () =>
      document.querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-task-state"]',
      )?.dataset["state"];
    const onError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = render(view([launch, bare(undefined)]));
    expect(chip()).toBe("background");
    rerender(view([launch, bare([])]));
    expect(chip()).toBe("done");
    onError.mockRestore();
  });

  it.each([
    ["nothing", {}],
    ["nothing in it", { children: [null] }],
    ["an element without children", { children: [{ type: "element" }] }],
  ])(
    "keeps the other messages when a stopped task's output has %s",
    async (_, output) => {
      const said = await message("a", [{ type: "text", text: "Still here" }]);
      const stop = await message("b", [
        call("k", "TaskStop", { task_id: "b1" }, { preview: "Stopped" }),
      ]);
      const [node] = stop.children as CallNode[];
      const bare = {
        ...stop,
        children: [
          null,
          { ...node, children: [{ ...node!.children[0], output }] },
        ],
      } as unknown as MessageTree;
      const onError = vi.spyOn(console, "error").mockImplementation(() => {});
      onTestFinished(() => onError.mockRestore());
      render(view([said, bare]));
      expect(screen.getByText("Still here")).toBeTruthy();
    },
  );

  it("keeps a notification's result as written in its call", async () => {
    const launch = await message("a", [
      call(
        "c",
        "Agent",
        { description: "Read", prompt: "x", run_in_background: true },
        { preview: "Async agent launched" },
      ),
    ]);
    const read = await message("n", [DONE], { role: "system" });
    const notice = {
      ...read,
      children: read.children.map((node) =>
        node.type === "root"
          ? { ...node, data: { ...node.data, written: true } }
          : node,
      ),
    } as MessageTree;
    render(view([launch, notice]));
    fireEvent.click(screen.getByRole("button", { name: /Read/ }));
    await waitFor(() =>
      expect(
        [...document.querySelectorAll("safe-hast")].find(
          ({ textContent }) => textContent === "One\ntwo",
        )?.className,
      ).toContain("whitespace-pre-wrap"),
    );
  });

  it("draws a kind of call it doesn't know, and loses only the message it can't draw", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const good = await message("a", [{ type: "text", text: "Still here" }]);
    const newer = await message("b", [call("c", "Bash", { command: "ls" })]);
    const [first] = newer.children as [CallNode];
    const { shell: _, ...rest } = first;
    const unknown = {
      ...newer,
      children: [{ ...rest, kind: "newer", children: [] }, { type: "newer" }],
    } as unknown as MessageTree;
    const broken = { ...newer, id: "d", children: [{ type: "call" }] };
    const { container } = render(
      view([good, unknown, broken as unknown as MessageTree]),
    );
    expect(container.textContent).toContain("Still here");
    expect(container.querySelector('[data-tool="newer"]')).toBeTruthy();
    expect(screen.getByText("This message can't be shown.")).toBeTruthy();
    quiet.mockRestore();
  });
});
