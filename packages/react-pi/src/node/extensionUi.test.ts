import { describe, expect, it, vi } from "vitest";
import { stripVTControlCharacters } from "node:util";
import {
  createSupervisorUiBridge,
  PiUnsupportedHostUiError,
  type SupervisorUiBridgeDeps,
} from "./extensionUi";
import type { PiHostUiRequest } from "../types";

const harness = (over: Partial<SupervisorUiBridgeDeps> = {}) => {
  const emitted: PiHostUiRequest[] = [];
  const resolved: string[] = [];
  let n = 0;
  let toolCallId: string | undefined;
  const bridge = createSupervisorUiBridge({
    nextRequestId: () => `r${++n}`,
    currentToolCallId: () => toolCallId,
    emitRequest: (request) => emitted.push(request),
    emitResolved: (id) => resolved.push(id),
    ...over,
  });
  return {
    bridge,
    emitted,
    resolved,
    setToolCallId: (id: string | undefined) => {
      toolCallId = id;
    },
  };
};

describe("createSupervisorUiBridge — blocking dialogs", () => {
  it("emits a confirm request and resolves true on confirmed", async () => {
    const { bridge, emitted, resolved } = harness();
    const answer = bridge.ui.confirm("Run?", "Proceed?");
    expect(emitted[0]).toEqual({
      id: "r1",
      kind: "confirm",
      title: "Run?",
      message: "Proceed?",
    });
    expect(bridge.pending()).toHaveLength(1);

    expect(bridge.resolve({ requestId: "r1", confirmed: true })).toBe(true);
    expect(await answer).toBe(true);
    expect(bridge.pending()).toHaveLength(0);
    expect(resolved).toEqual(["r1"]);
  });

  it("treats a dismissed confirm as false (no cancelled channel)", async () => {
    const { bridge } = harness();
    const answer = bridge.ui.confirm("Run?", "Proceed?");
    bridge.resolve({ requestId: "r1", dismissed: true });
    expect(await answer).toBe(false);
  });

  it("stamps toolCallId only under single-tool causality", async () => {
    const { bridge, emitted, setToolCallId } = harness();
    setToolCallId("tc-42");
    void bridge.ui.confirm("Edit file?", "ok?");
    expect(emitted[0]).toMatchObject({ toolCallId: "tc-42" });

    setToolCallId(undefined);
    void bridge.ui.confirm("Another?", "ok?");
    expect("toolCallId" in emitted[1]!).toBe(false);
  });

  it("resolves select/input with a value and dismiss with undefined", async () => {
    const { bridge, emitted } = harness();
    const selected = bridge.ui.select("Pick", ["a", "b"]);
    expect(emitted[0]).toMatchObject({ kind: "select", options: ["a", "b"] });
    bridge.resolve({ requestId: "r1", value: "b" });
    expect(await selected).toBe("b");

    const typed = bridge.ui.input("Name?", "placeholder");
    expect(emitted[1]).toMatchObject({
      kind: "input",
      placeholder: "placeholder",
    });
    bridge.resolve({ requestId: "r2", dismissed: true });
    expect(await typed).toBeUndefined();
  });

  it("supports the editor dialog with a prefill", async () => {
    const { bridge, emitted } = harness();
    const edited = bridge.ui.editor("Edit", "draft");
    expect(emitted[0]).toMatchObject({ kind: "editor", prefill: "draft" });
    bridge.resolve({ requestId: "r1", value: "final" });
    expect(await edited).toBe("final");
  });

  it("dismisses via an AbortSignal and records timeoutMs on the request", async () => {
    const { bridge, emitted } = harness();
    const controller = new AbortController();
    const answer = bridge.ui.confirm("Run?", "ok?", {
      signal: controller.signal,
      timeout: 5000,
    });
    expect(emitted[0]).toMatchObject({ timeoutMs: 5000 });
    controller.abort();
    expect(await answer).toBe(false);
    expect(bridge.pending()).toHaveLength(0);
  });

  it("auto-dismisses after the timeout elapses", async () => {
    vi.useFakeTimers();
    try {
      const { bridge } = harness();
      const selected = bridge.ui.select("Pick", ["a"], { timeout: 1000 });
      vi.advanceTimersByTime(1000);
      expect(await selected).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("dismissAll settles every pending request", async () => {
    const { bridge } = harness();
    const a = bridge.ui.confirm("A", "?");
    const b = bridge.ui.select("B", ["x"]);
    expect(bridge.pending()).toHaveLength(2);
    bridge.dismissAll();
    expect(await a).toBe(false);
    expect(await b).toBeUndefined();
    expect(bridge.pending()).toHaveLength(0);
  });

  it("close dismisses pending requests and auto-dismisses future dialogs", async () => {
    const { bridge, emitted } = harness();
    const pending = bridge.ui.confirm("Pending?", "?");
    expect(emitted).toHaveLength(1);

    bridge.close();
    expect(await pending).toBe(false);
    expect(await bridge.ui.confirm("After?", "?")).toBe(false);
    expect(await bridge.ui.select("Pick", ["a"])).toBeUndefined();
    expect(await bridge.ui.input("Input")).toBeUndefined();
    expect(await bridge.ui.editor("Edit")).toBeUndefined();
    expect(emitted).toHaveLength(1);
    expect(bridge.pending()).toHaveLength(0);
  });

  it("ignores a response for an unknown/already-resolved request", () => {
    const { bridge } = harness();
    expect(bridge.resolve({ requestId: "nope", confirmed: true })).toBe(false);
  });

  it("auto-dismisses an already-aborted signal without emitting request or resolved events", async () => {
    const { bridge, emitted, resolved } = harness();
    const controller = new AbortController();
    controller.abort();

    const answer = bridge.ui.confirm("Run?", "ok?", {
      signal: controller.signal,
      timeout: 5000,
    });

    expect(await answer).toBe(false);
    expect(emitted).toEqual([]);
    expect(resolved).toEqual([]);
    expect(bridge.pending()).toEqual([]);
  });

  it("omits non-positive, non-finite, or overflowing timeoutMs from the emitted request", async () => {
    const { bridge, emitted } = harness();

    const a = bridge.ui.confirm("Neg?", "?", { timeout: -100 });
    const b = bridge.ui.confirm("Inf?", "?", {
      timeout: Number.POSITIVE_INFINITY,
    });
    const c = bridge.ui.confirm("Overflow?", "?", { timeout: 3e9 });

    expect("timeoutMs" in emitted[0]!).toBe(false);
    expect("timeoutMs" in emitted[1]!).toBe(false);
    expect("timeoutMs" in emitted[2]!).toBe(false);

    bridge.dismissAll();
    expect(await a).toBe(false);
    expect(await b).toBe(false);
    expect(await c).toBe(false);
  });

  it("cleans up pending state and listeners if emitRequest throws", async () => {
    vi.useFakeTimers();
    try {
      const controller = new AbortController();
      const removeListenerSpy = vi.spyOn(
        controller.signal,
        "removeEventListener",
      );
      const { bridge, resolved } = harness({
        emitRequest: () => {
          throw new Error("emit failed");
        },
      });

      await expect(
        bridge.ui.confirm("Run?", "?", {
          signal: controller.signal,
          timeout: 1000,
        }),
      ).rejects.toThrow("emit failed");

      expect(bridge.pending()).toEqual([]);
      expect(vi.getTimerCount()).toBe(0);
      expect(removeListenerSpy).toHaveBeenCalledTimes(1);
      controller.abort();
      vi.advanceTimersByTime(1000);
      expect(resolved).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("createSupervisorUiBridge — degradation table", () => {
  it("formats themed extension status and notification text", () => {
    const onNotify = vi.fn();
    const { bridge } = harness({ onNotify });
    const theme = bridge.ui.theme;

    expect(() =>
      bridge.ui.setStatus("ready", theme.fg("dim", theme.bold("Ready"))),
    ).not.toThrow();
    bridge.ui.notify(theme.bg("toolSuccessBg", theme.fg("success", "Done")));

    expect(onNotify).toHaveBeenCalledWith("Done", "info");
  });

  it("sends themed dialog text as plain text and answers with the original option", async () => {
    const { bridge, emitted } = harness();
    const theme = bridge.ui.theme;
    const option = theme.fg("accent", "Deploy");

    const selected = bridge.ui.select(theme.bold("Pick"), [option, "Skip"]);
    bridge.ui.confirm(theme.fg("warning", "Run?"), theme.fg("dim", "Proceed?"));

    expect(emitted[0]).toMatchObject({
      title: "Pick",
      options: ["Deploy", "Skip"],
    });
    expect(emitted[1]).toMatchObject({ title: "Run?", message: "Proceed?" });
    bridge.resolve({ requestId: "r1", value: "Deploy" });
    expect(await selected).toBe(option);
  });

  it("supports the theme helpers used by extension renderers", () => {
    const { bridge } = harness();
    const theme = bridge.ui.theme;
    const formatted = [
      theme.italic("text"),
      theme.underline("text"),
      theme.inverse("text"),
      theme.strikethrough("text"),
      theme.getThinkingBorderColor("high")("text"),
      theme.getBashModeBorderColor()("text"),
      `${theme.getFgAnsi("toolTitle")}${theme.getBgAnsi("selectedBg")}text`,
    ];

    expect(formatted.map(stripVTControlCharacters)).toEqual(
      formatted.map(() => "text"),
    );
  });

  it("rejects custom() with a typed unsupported error", async () => {
    const { bridge } = harness();
    await expect(bridge.ui.custom(() => ({}) as never)).rejects.toBeInstanceOf(
      PiUnsupportedHostUiError,
    );
  });

  it("forwards notify to the sink with a default type", () => {
    const onNotify = vi.fn();
    const { bridge } = harness({ onNotify });
    bridge.ui.notify("hello");
    expect(onNotify).toHaveBeenCalledWith("hello", "info");
  });

  it("answers inert reads instead of throwing", () => {
    const { bridge } = harness();
    expect(bridge.ui.getEditorText()).toBe("");
    expect(bridge.ui.getToolsExpanded()).toBe(false);
    expect(bridge.ui.getAllThemes()).toEqual([]);
    expect(bridge.ui.getTheme("x")).toBeUndefined();
    expect(bridge.ui.setTheme("x").success).toBe(false);
    expect(() => bridge.ui.setStatus("k", "v")).not.toThrow();
    expect(bridge.ui.onTerminalInput(() => undefined)()).toBeUndefined();
  });
});
