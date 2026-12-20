import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runAgentSetup } from "setup-agent/sdk";
import { runSetupCommand } from "setup-agent/cli";
import {
  clearSetupSession,
  isSetupSessionActive,
  markSetupSession,
  setupSessionMarkerPath,
  shouldGateAgent,
} from "../lib/agent-gate";
import {
  agentHeader,
  agentOptions,
  gateNote,
  handOffPrompt,
  setup,
} from "./setup";

vi.mock("../lib/setup-session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/setup-session")>()),
  resolveProducts: vi.fn(async (slugs: string[]) =>
    slugs.map((slug) => ({ slug, name: slug })),
  ),
}));

const fakeClient = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const client = {
    state: undefined as { status: string } | undefined,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose: () => listeners.clear(),
    reset: () => {
      listeners.clear();
      client.state = undefined;
    },
    emit: (state: { status: string }) => {
      client.state = state;
      for (const listener of [...listeners]) listener();
    },
  };
  return client;
});

// Stands in for the session and stream: reports the session, prints the briefing, streams nothing.
vi.mock("setup-agent/sdk", () => ({
  runAgentSetup: vi.fn(async (options) => {
    const session = {
      linkId: "abc",
      setupId: "def",
      agentUrl: "https://setup.test/abc",
      browserUrl: "https://setup.test/#link=abc&setup=def",
      products: options.products,
    };
    options.onSession?.(session);
    options.write?.(`briefing for ${session.browserUrl}\n`);
    return {
      session,
      stream: { stop: vi.fn(async () => {}) },
      client: fakeClient,
    };
  }),
}));

vi.mock("setup-agent/cli", async (importOriginal) => {
  const original = await importOriginal<typeof import("setup-agent/cli")>();
  return { ...original, runSetupCommand: vi.fn(original.runSetupCommand) };
});

afterEach(() => {
  fakeClient.reset();
});

describe("setup", () => {
  it("lists every agent, marks what it can start, and ends with Other agent", () => {
    const options = agentOptions(undefined, (agent) => agent.kind === "claude");
    expect(options).toHaveLength(21);
    expect(options[0]).toEqual({
      value: "claude",
      label: "Claude Code",
      hint: "starts here",
    });
    expect(options.find((option) => option.value === "codex")?.hint).toBe(
      "not installed",
    );
    expect(options.find((option) => option.value === "zed")?.hint).toBe(
      "copy the prompt",
    );
    expect(options.at(-1)).toEqual({
      value: "other",
      label: "Other agent",
      hint: "copy the prompt",
    });
  });

  it("shows the prompt in a box and copies it on Enter", async () => {
    let out = "";
    const copy = vi.fn(async () => true);
    await handOffPrompt("Set up assistant-ui", undefined, {
      print: (text) => (out += text),
      enter: async () => true,
      copy,
    });
    expect(out).toContain("Paste this prompt into your coding agent:");
    expect(out).toContain("│  Set up assistant-ui  │");
    expect(out).toContain("Press Enter to copy the prompt");
    expect(out).toContain("Copied. Paste it into your coding agent.");
    expect(copy).toHaveBeenCalledWith("Set up assistant-ui");
  });

  it("tells the person to copy by hand when no clipboard works", async () => {
    let out = "";
    await handOffPrompt("p", "Zed", {
      print: (text) => (out += text),
      enter: async () => true,
      copy: async () => false,
    });
    expect(out).toContain("Paste this prompt into Zed:");
    expect(out).toContain("Could not reach the clipboard");
  });

  it("takes a setup command after the url and passes its flags through", () => {
    expect(setup.registeredArguments.map((arg) => arg.name())).toEqual([
      "url-and-command",
    ]);
    const { operands, unknown } = setup.parseOptions([
      "https://x.test/a",
      "ask",
      "Pick",
      "--choices",
      "a,b",
      "--wait",
    ]);
    // Commander hands the action operands then unknown options, in order.
    expect([...operands, ...unknown]).toEqual([
      "https://x.test/a",
      "ask",
      "Pick",
      "--choices",
      "a,b",
      "--wait",
    ]);
  });

  it("names both ways to go and a clean stop", () => {
    const header = agentHeader({
      pid: 42,
      agentUrl: "https://c.test/abc",
      pageUrl: "https://setup.test/#link=abc",
      noBrowser: "ssh",
      unattended: false,
    });
    expect(header).toContain(
      "give them https://setup.test/#link=abc to open on any device (setup opens no browser here: ssh)",
    );
    expect(header).toContain(
      "run `npx assistant-ui@latest setup --unattended`",
    );
    expect(header).toContain(
      "`npx assistant-ui@latest setup https://c.test/abc cancel`, then `kill 42`",
    );
    expect(header).toContain(
      "Write out each setup command in full, such as `npx assistant-ui@latest setup https://c.test/abc status`. Don't keep it in a shell variable",
    );
  });

  it("refuses a step command whose setup page is not the official one or local", async () => {
    vi.stubEnv("ASSISTANT_UI_SETUP_APP_URL", "https://setup.look-alike.test");
    try {
      await expect(
        setup.parseAsync(["https://checkout.assistant-ui.com/abc", "status"], {
          from: "user",
        }),
      ).rejects.toThrow("is not a setup page this CLI knows");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("run by an agent, refuses a custom setup server before it creates a setup", async () => {
    const env = { ...process.env };
    vi.mocked(runAgentSetup).mockClear();
    process.env = { PATH: env.PATH, CLAUDECODE: "1" };
    try {
      await expect(
        setup.parseAsync(
          ["--no-open", "--setup-server", "https://staging.example.test"],
          { from: "user" },
        ),
      ).rejects.toThrow("is not a setup server this CLI knows");
      await expect(
        setup.parseAsync(
          ["--no-open", "--setup-app-url", "https://setup.look-alike.test"],
          { from: "user" },
        ),
      ).rejects.toThrow("is not a setup page this CLI knows");
      expect(runAgentSetup).not.toHaveBeenCalled();
    } finally {
      process.env = env;
    }
  });

  it("offers products and a no-open flag", () => {
    expect(setup.options.map((option) => option.long)).toEqual([
      "--products",
      "--no-open",
      "--unattended",
      "--docs-url",
      "--setup-server",
      "--setup-app-url",
    ]);
  });

  it("run by an agent, opens a setup session for its folder that lets its install steps past the agent gate, and ends it on exit", async () => {
    const env = { ...process.env };
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-setup-"));
    vi.spyOn(os, "tmpdir").mockReturnValue(tmp);
    const write = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);
    const exitListeners = process.listeners("exit");
    const signals = ["SIGHUP", "SIGINT", "SIGTERM"] as const;
    const signalListeners = signals.map((signal) => process.listeners(signal));
    const exit = vi.spyOn(process, "exit").mockImplementation((() => {
      // stop() exits once the stream stops.
    }) as typeof process.exit);
    process.env = { PATH: env.PATH, CLAUDECODE: "1" };
    try {
      expect(shouldGateAgent()).toBe(true);
      await setup.parseAsync(["--no-open"], { from: "user" });
      const printed = String(write.mock.calls[0]?.[0]);
      expect(printed).toContain("https://setup.test/#link=abc&setup=def");
      expect(printed).toContain(gateNote(true));
      expect(printed).toMatch(/^This is the assistant-ui CLI/);
      expect(printed).toContain(`kill ${process.pid}`);
      expect(gateNote(true)).not.toContain("--force");
      // `init`, `create` and `add` run in the agent's later shells, which share the temp directory.
      const marker = setupSessionMarkerPath(process.cwd(), "def", tmp);
      expect(fs.existsSync(marker)).toBe(true);
      expect(shouldGateAgent()).toBe(false);
      // Setup removes its marker when it is stopped.
      process.emit("SIGTERM", "SIGTERM");
      await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
      expect(fs.existsSync(marker)).toBe(false);
      expect(shouldGateAgent()).toBe(true);
      // And on any other exit.
      markSetupSession({ setupId: "def" });
      const added = process
        .listeners("exit")
        .filter((listener) => !exitListeners.includes(listener));
      expect(added).toHaveLength(1);
      added[0]!(0);
      expect(fs.existsSync(marker)).toBe(false);
    } finally {
      for (const listener of process.listeners("exit"))
        if (!exitListeners.includes(listener))
          process.off("exit", listener as () => void);
      signals.forEach((signal, i) => {
        for (const listener of process.listeners(signal))
          if (!signalListeners[i]!.includes(listener))
            process.off(signal, listener as () => void);
      });
      process.env = env;
      vi.restoreAllMocks();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it.each(["done", "cancelled"])(
    "stops the stream and exits once the setup is %s",
    async (status) => {
      const exit = vi
        .spyOn(process, "exit")
        .mockImplementation((() => {}) as typeof process.exit);
      vi.spyOn(process.stdout, "write").mockImplementation(() => true);
      const env = { ...process.env };
      const signals = ["SIGHUP", "SIGINT", "SIGTERM"] as const;
      const signalListeners = signals.map((signal) =>
        process.listeners(signal),
      );
      const exitListeners = process.listeners("exit");
      process.env = { PATH: env.PATH, CLAUDECODE: "1" };
      fakeClient.reset();
      // The session marker goes in a temp directory of its own: setup reads
      // the whole directory, and the machine's own can hold many files.
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-setup-"));
      vi.spyOn(os, "tmpdir").mockReturnValue(tmp);
      try {
        await setup.parseAsync(["--no-open"], { from: "user" });
        vi.useFakeTimers();
        expect(exit).not.toHaveBeenCalled();
        fakeClient.emit({ status: "installing" });
        await vi.runOnlyPendingTimersAsync();
        expect(exit).not.toHaveBeenCalled();
        fakeClient.emit({ status });
        // Setup stops after a short delay once the setup closes.
        await vi.runOnlyPendingTimersAsync();
        await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
      } finally {
        vi.useRealTimers();
        for (const listener of process.listeners("exit"))
          if (!exitListeners.includes(listener))
            process.off("exit", listener as () => void);
        signals.forEach((signal, i) => {
          for (const listener of process.listeners(signal))
            if (!signalListeners[i]!.includes(listener))
              process.off(signal, listener as () => void);
        });
        process.env = env;
        vi.restoreAllMocks();
        fs.rmSync(tmp, { recursive: true, force: true });
        fakeClient.reset();
      }
    },
  );

  it("ends the session when a signal arrives while setup is still starting", async () => {
    const env = { ...process.env };
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-setup-"));
    vi.spyOn(os, "tmpdir").mockReturnValue(tmp);
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const exitListeners = process.listeners("exit");
    const signals = ["SIGHUP", "SIGINT", "SIGTERM"] as const;
    const signalListeners = signals.map((signal) => process.listeners(signal));
    const exit = vi.spyOn(process, "exit").mockImplementation((() => {
      // Startup keeps waiting; the test only checks the marker and the exit.
    }) as typeof process.exit);
    let finishStartup!: () => void;
    let sessionStarted!: () => void;
    const started = new Promise<void>((resolve) => (sessionStarted = resolve));
    vi.mocked(runAgentSetup).mockImplementationOnce(async (options) => {
      const session = {
        linkId: "abc",
        setupId: "def",
        agentUrl: "https://setup.test/abc",
        browserUrl: "https://setup.test/#link=abc&setup=def",
        products: options.products,
      };
      options.onSession?.(session);
      sessionStarted();
      // Like followSetup waiting for agent/hello.
      await new Promise<void>((resolve) => (finishStartup = resolve));
      return {
        session,
        stream: { stop: vi.fn(async () => {}) },
        client: {
          state: undefined,
          subscribe: () => () => {},
          dispose: vi.fn(),
        },
      } as unknown as Awaited<ReturnType<typeof runAgentSetup>>;
    });
    process.env = { PATH: env.PATH, CLAUDECODE: "1" };
    try {
      const running = setup.parseAsync(["--no-open"], { from: "user" });
      await started;
      const marker = setupSessionMarkerPath(process.cwd(), "def", tmp);
      expect(fs.existsSync(marker)).toBe(true);
      process.emit("SIGINT", "SIGINT");
      expect(exit).toHaveBeenCalledWith(0);
      expect(fs.existsSync(marker)).toBe(false);
      finishStartup();
      await running;
    } finally {
      for (const listener of process.listeners("exit"))
        if (!exitListeners.includes(listener))
          process.off("exit", listener as () => void);
      signals.forEach((signal, i) => {
        for (const listener of process.listeners(signal))
          if (!signalListeners[i]!.includes(listener))
            process.off(signal, listener as () => void);
      });
      process.env = env;
      vi.restoreAllMocks();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("resumed with `stream`, records the session again until it exits, so a foreground setup's install steps still pass the agent gate", async () => {
    const env = { ...process.env };
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-setup-"));
    vi.spyOn(os, "tmpdir").mockReturnValue(tmp);
    const exitListeners = process.listeners("exit");
    process.env = { PATH: env.PATH, CLAUDECODE: "1" };
    let gatedWhileStreaming: boolean | undefined;
    vi.mocked(runSetupCommand).mockImplementationOnce(async () => {
      gatedWhileStreaming = shouldGateAgent();
    });
    try {
      expect(shouldGateAgent()).toBe(true);
      await setup.parseAsync(
        ["https://checkout.assistant-ui.com/abc", "stream"],
        { from: "user" },
      );
      expect(runSetupCommand).toHaveBeenCalledWith(
        ["https://checkout.assistant-ui.com/abc", "stream"],
        expect.anything(),
      );
      expect(gatedWhileStreaming).toBe(false);
      const added = process
        .listeners("exit")
        .filter((listener) => !exitListeners.includes(listener));
      expect(added).toHaveLength(1);
      added[0]!(0);
      expect(shouldGateAgent()).toBe(true);
    } finally {
      for (const listener of process.listeners("exit"))
        if (!exitListeners.includes(listener))
          process.off("exit", listener as () => void);
      process.env = env;
      vi.restoreAllMocks();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("does not record a session for other step commands", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-setup-"));
    vi.spyOn(os, "tmpdir").mockReturnValue(tmp);
    vi.mocked(runSetupCommand).mockImplementationOnce(async () => {});
    try {
      await setup.parseAsync(
        ["https://checkout.assistant-ui.com/abc", "status"],
        { from: "user" },
      );
      expect(runSetupCommand).toHaveBeenCalledWith(
        ["https://checkout.assistant-ui.com/abc", "status"],
        expect.anything(),
      );
      expect(fs.readdirSync(tmp)).toEqual([]);
    } finally {
      vi.restoreAllMocks();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("keeps the session while another setup in the same project still runs", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-setup-"));
    try {
      const older = markSetupSession({ setupId: "old" }, tmp)!;
      const newer = markSetupSession({ setupId: "new" }, tmp)!;
      clearSetupSession(older);
      expect(fs.existsSync(newer)).toBe(true);
      expect(isSetupSessionActive({ dir: tmp })).toBe(true);
      clearSetupSession(newer);
      expect(isSetupSessionActive({ dir: tmp })).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("tells the agent to pass --force when it cannot record the session", async () => {
    const env = { ...process.env };
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-setup-"));
    // A temp directory that does not exist, so the marker cannot be written.
    vi.spyOn(os, "tmpdir").mockReturnValue(path.join(tmp, "missing"));
    const write = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);
    const exitListeners = process.listeners("exit");
    const signals = ["SIGHUP", "SIGINT", "SIGTERM"] as const;
    const signalListeners = signals.map((signal) => process.listeners(signal));
    process.env = { PATH: env.PATH, CLAUDECODE: "1" };
    try {
      await setup.parseAsync(["--no-open"], { from: "user" });
      const printed = String(write.mock.calls[0]?.[0]);
      expect(printed).toContain(gateNote(false));
      expect(printed).toContain("Add --force");
      expect(
        process
          .listeners("exit")
          .filter((listener) => !exitListeners.includes(listener)),
      ).toHaveLength(0);
    } finally {
      for (const listener of process.listeners("exit"))
        if (!exitListeners.includes(listener))
          process.off("exit", listener as () => void);
      signals.forEach((signal, i) => {
        for (const listener of process.listeners(signal))
          if (!signalListeners[i]!.includes(listener))
            process.off(signal, listener as () => void);
      });
      process.env = env;
      vi.restoreAllMocks();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
