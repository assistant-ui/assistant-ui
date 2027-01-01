import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Command } from "commander";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AGENT_GATE_EXIT_CODE,
  AGENT_GATE_MESSAGE,
  SETUP_SESSION_TTL_MS,
  addAgentGate,
  clearSetupSession,
  isInsideFolder,
  isSetupSessionActive,
  markSetupSession,
  setupSessionMarkerPath,
  shouldGateAgent,
  typedCommand,
} from "./agent-gate";
import { buildProgram } from "../program";

const AGENTS: Record<string, NodeJS.ProcessEnv> = {
  "Claude Code": { CLAUDECODE: "1" },
  Codex: { CODEX_SANDBOX: "seatbelt" },
  Cursor: { CURSOR_AGENT: "1" },
  "Gemini CLI": { GEMINI_CLI: "1" },
  AI_AGENT: { AI_AGENT: "amp" },
};
const NO_SESSION = () => false;

describe("shouldGateAgent", () => {
  it.each(Object.entries(AGENTS))("stops %s", (_, env) => {
    expect(shouldGateAgent({ env, setupSessionActive: NO_SESSION })).toBe(true);
  });

  it("lets people and CI through", () => {
    for (const env of [{}, { CI: "1" }, { CI: "true", GITHUB_ACTIONS: "true" }])
      expect(shouldGateAgent({ env, setupSessionActive: NO_SESSION })).toBe(
        false,
      );
  });

  it("lets an agent through with --force, ASSISTANT_UI_ALLOW_AGENT, or in a setup session", () => {
    const env = { CLAUDECODE: "1" };
    expect(
      shouldGateAgent({ env, force: true, setupSessionActive: NO_SESSION }),
    ).toBe(false);
    for (const value of ["1", "true", "yes"])
      expect(
        shouldGateAgent({
          env: { ...env, ASSISTANT_UI_ALLOW_AGENT: value },
          setupSessionActive: NO_SESSION,
        }),
      ).toBe(false);
    for (const value of ["", "0", "false"])
      expect(
        shouldGateAgent({
          env: { ...env, ASSISTANT_UI_ALLOW_AGENT: value },
          setupSessionActive: NO_SESSION,
        }),
      ).toBe(true);
    expect(shouldGateAgent({ env, setupSessionActive: () => true })).toBe(
      false,
    );
  });
});

describe("the setup session marker", () => {
  let dir: string;
  let project: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "aui-gate-"));
    project = path.join(dir, "project");
    fs.mkdirSync(project);
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
  const active = (target: string, now?: number) =>
    isSetupSessionActive({ target, dir, ...(now !== undefined && { now }) });

  it("is active once setup marks it, until it is cleared", () => {
    expect(active(project)).toBe(false);
    const file = markSetupSession({ setupId: "abc", cwd: project }, dir);
    expect(file).toBe(setupSessionMarkerPath(project, "abc", dir));
    expect(JSON.parse(fs.readFileSync(file!, "utf8"))).toMatchObject({
      setupId: "abc",
      cwd: fs.realpathSync(project),
    });
    expect(active(project)).toBe(true);
    clearSetupSession(file!);
    expect(fs.existsSync(file!)).toBe(false);
    expect(active(project)).toBe(false);
    // Clearing twice is harmless.
    clearSetupSession(file!);
  });

  it.each([
    ["older", "newer"],
    ["newer", "older"],
  ])(
    "keeps a project's session while any of its setups runs (the %s one exits first)",
    (first, second) => {
      const files = {
        older: markSetupSession({ setupId: "old", cwd: project }, dir)!,
        newer: markSetupSession({ setupId: "new", cwd: project }, dir)!,
      };
      expect(files.older).not.toBe(files.newer);
      clearSetupSession(files[first as "older"]);
      expect(active(project)).toBe(true);
      clearSetupSession(files[second as "older"]);
      expect(active(project)).toBe(false);
    },
  );

  it("lasts two hours from when setup started it, however often it is used", () => {
    const start = Date.now();
    const file = markSetupSession(
      { setupId: "abc", cwd: project, now: start },
      dir,
    )!;
    const { mtimeMs } = fs.statSync(file);
    for (let t = start; t <= start + SETUP_SESSION_TTL_MS; t += 10 * 60 * 1000)
      expect(active(project, t)).toBe(true);
    expect(fs.statSync(file).mtimeMs).toBe(mtimeMs);
    expect(active(project, start + SETUP_SESSION_TTL_MS + 1)).toBe(false);
    // Touching the file does not extend it either.
    const later = new Date(start + SETUP_SESSION_TTL_MS + 1);
    fs.utimesSync(file, later, later);
    expect(active(project, start + SETUP_SESSION_TTL_MS + 1)).toBe(false);
  });

  it("sweeps expired markers left by killed setups when a new setup starts", () => {
    const start = Date.now();
    const other = path.join(dir, "other");
    fs.mkdirSync(other);
    const stale = markSetupSession(
      { setupId: "stale", cwd: other, now: start - SETUP_SESSION_TTL_MS - 1 },
      dir,
    )!;
    const live = markSetupSession(
      { setupId: "live", cwd: other, now: start - 1000 },
      dir,
    )!;
    const unrelated = path.join(dir, "unrelated.json");
    fs.writeFileSync(unrelated, "{}");
    expect(fs.existsSync(stale)).toBe(true);
    markSetupSession({ setupId: "new", cwd: project, now: start }, dir);
    expect(fs.existsSync(stale)).toBe(false);
    expect(fs.existsSync(live)).toBe(true);
    expect(fs.existsSync(unrelated)).toBe(true);
  });

  it("is scoped to the project folder setup ran in and the folders inside it", () => {
    fs.mkdirSync(path.join(project, "my-app"));
    fs.mkdirSync(path.join(project, "..cache"));
    fs.mkdirSync(path.join(dir, "project-other"));
    markSetupSession({ setupId: "abc", cwd: project }, dir);
    expect(active(project)).toBe(true);
    expect(active(path.join(project, "my-app"))).toBe(true);
    expect(active(path.join(project, "..cache"))).toBe(true);
    // A folder `create` has not made yet.
    expect(active(path.join(project, "new-app", "src"))).toBe(true);
    expect(active(dir)).toBe(false);
    expect(active(path.join(dir, "project-other"))).toBe(false);
    expect(active(path.join(project, "..", "project-other"))).toBe(false);
    expect(active(os.homedir())).toBe(false);
  });

  it("keeps markers per project, so concurrent setups do not replace each other", () => {
    const other = path.join(dir, "other");
    fs.mkdirSync(other);
    const a = markSetupSession({ setupId: "a", cwd: project }, dir);
    const b = markSetupSession({ setupId: "b", cwd: other }, dir);
    expect(a).not.toBe(b);
    expect(active(project)).toBe(true);
    expect(active(other)).toBe(true);
    clearSetupSession(b!);
    expect(active(project)).toBe(true);
    expect(active(other)).toBe(false);
    expect(setupSessionMarkerPath(path.join(project, "."), "a", dir)).toBe(a);
  });

  it("is inactive for a marker that is malformed or for another folder", () => {
    const file = setupSessionMarkerPath(project, "abc", dir);
    fs.writeFileSync(file, JSON.stringify({ setupId: "abc" }));
    expect(active(project)).toBe(false);
    fs.writeFileSync(file, "not json");
    expect(active(project)).toBe(false);
    fs.writeFileSync(
      file,
      JSON.stringify({ setupId: "abc", cwd: dir, startedAt: Date.now() }),
    );
    // Its name says project, but it records the parent, so it covers neither.
    expect(active(project)).toBe(false);
    expect(active(dir)).toBe(false);
  });

  it.skipIf(process.platform === "win32")(
    "ignores a marker that is not a regular file",
    () => {
      const real = path.join(dir, "real.json");
      fs.writeFileSync(
        real,
        JSON.stringify({
          setupId: "abc",
          cwd: fs.realpathSync(project),
          startedAt: Date.now(),
        }),
      );
      fs.symlinkSync(real, setupSessionMarkerPath(project, "abc", dir));
      expect(active(project)).toBe(false);
    },
  );

  it("reports undefined when the marker cannot be written", () => {
    expect(
      markSetupSession(
        { setupId: "abc", cwd: project },
        path.join(dir, "missing"),
      ),
    ).toBeUndefined();
  });
});

describe("isInsideFolder", () => {
  it("treats only a first segment of exactly .. as outside", () => {
    const root = path.resolve("/srv/app");
    expect(isInsideFolder(root, root)).toBe(true);
    expect(isInsideFolder(path.join(root, "..cache"), root)).toBe(true);
    expect(isInsideFolder(path.join(root, "..", "app-b"), root)).toBe(false);
    expect(isInsideFolder(path.resolve("/srv"), root)).toBe(false);
    expect(isInsideFolder(path.resolve("/srv/app-b"), root)).toBe(false);
    expect(isInsideFolder(path.join(root, "a", "..b", "c"), root)).toBe(true);
  });
});

describe("the gate message", () => {
  it("tells a person with an inherited agent environment how to get past it", () => {
    expect(AGENT_GATE_MESSAGE).toContain("--force");
    expect(AGENT_GATE_MESSAGE).toContain("ASSISTANT_UI_ALLOW_AGENT=1");
    expect(AGENT_GATE_MESSAGE).toContain("npx assistant-ui@latest setup");
  });

  it("tells an agent to run setup in the background, and unattended when nobody answers", () => {
    expect(AGENT_GATE_MESSAGE).toContain("in the background");
    expect(AGENT_GATE_MESSAGE).toContain("--unattended");
  });

  it("names the one command for a project that is ready for it", () => {
    expect(AGENT_GATE_MESSAGE).toContain("npx assistant-ui@latest init --yes");
    expect(AGENT_GATE_MESSAGE).toContain("npx assistant-ui@latest add thread");
  });
});

describe("typedCommand", () => {
  it("is the first argument that is not a flag", () => {
    expect(typedCommand(["node", "aui", "add", "thread"])).toBe("add");
    expect(typedCommand(["node", "aui", "--force", "init"])).toBe("init");
    expect(typedCommand(["node", "aui"])).toBeUndefined();
  });
});

describe("addAgentGate", () => {
  const env = { ...process.env };
  const argv = process.argv;
  let tmp: string;
  let stderr: string;
  let exit: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aui-gate-"));
    vi.spyOn(os, "tmpdir").mockReturnValue(tmp);
    // Only PATH survives, so no agent variable from the shell running the tests leaks in.
    process.env = { PATH: env.PATH };
    stderr = "";
    vi.spyOn(process.stderr, "write").mockImplementation(((
      chunk: unknown,
      done?: () => void,
    ) => {
      stderr += String(chunk);
      done?.();
      return true;
    }) as typeof process.stderr.write);
    exit = vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
      throw new Error(`exit ${code}`);
    }) as typeof process.exit);
  });
  afterEach(() => {
    process.env = { ...env };
    process.argv = argv;
    vi.restoreAllMocks();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  const run = async (
    name: string,
    args: string[],
    { projectArgument = false }: { projectArgument?: boolean } = {},
  ) => {
    const action = vi.fn();
    const command = addAgentGate(
      new Command(name)
        .argument("[items...]")
        .option("-c, --cwd <cwd>")
        .action(action),
      { projectArgument },
    );
    process.argv = ["node", "assistant-ui", name, ...args];
    let error: unknown;
    try {
      await command.parseAsync(args, { from: "user" });
    } catch (caught) {
      error = caught;
    }
    return { action, error };
  };

  describe.each(["init", "create", "add"])("%s", (name) => {
    it.each(Object.entries(AGENTS))(
      "stops %s with the setup pointer and exit code 2",
      async (_, agentEnv) => {
        Object.assign(process.env, agentEnv);
        const { action, error } = await run(name, ["thread"]);
        expect(action).not.toHaveBeenCalled();
        expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
        expect(exit).toHaveBeenCalledWith(AGENT_GATE_EXIT_CODE);
        expect(stderr).toBe(`${AGENT_GATE_MESSAGE}\n`);
      },
    );

    it("runs for a person or in CI", async () => {
      expect((await run(name, ["thread"])).action).toHaveBeenCalledOnce();
      process.env.CI = "1";
      expect((await run(name, ["thread"])).action).toHaveBeenCalledOnce();
      expect(stderr).toBe("");
    });

    it("runs for an agent with --force", async () => {
      process.env.CLAUDECODE = "1";
      const { action } = await run(name, ["thread", "--force"]);
      expect(action).toHaveBeenCalledOnce();
      expect(stderr).toBe("");
    });

    it("runs for an agent with ASSISTANT_UI_ALLOW_AGENT=1", async () => {
      process.env.CODEX_SANDBOX = "seatbelt";
      process.env.ASSISTANT_UI_ALLOW_AGENT = "1";
      expect((await run(name, ["thread"])).action).toHaveBeenCalledOnce();
    });

    it("runs for an agent in an active setup session", async () => {
      process.env.CLAUDECODE = "1";
      markSetupSession({ setupId: "abc" });
      expect((await run(name, ["thread"])).action).toHaveBeenCalledOnce();
      expect(stderr).toBe("");
    });

    it("stops an agent outside the folder of the active setup session", async () => {
      process.env.CLAUDECODE = "1";
      markSetupSession({ setupId: "abc", cwd: path.join(tmp, "elsewhere") });
      const { action, error } = await run(name, ["thread"]);
      expect(action).not.toHaveBeenCalled();
      expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
    });

    it.each(["--cwd", "-c"])(
      "checks the folder %s points at, not the current one",
      async (flag) => {
        process.env.CLAUDECODE = "1";
        const projectA = path.join(tmp, "project-a");
        const projectB = path.join(tmp, "project-b");
        fs.mkdirSync(path.join(projectA, "app"), { recursive: true });
        fs.mkdirSync(projectB);
        const cwd = vi.spyOn(process, "cwd").mockReturnValue(projectA);
        markSetupSession({ setupId: "abc", cwd: projectA });
        // Sitting in project A, where setup runs, does not cover project B.
        const outside = await run(name, ["thread", flag, "../project-b"]);
        expect(outside.action).not.toHaveBeenCalled();
        expect((outside.error as Error).message).toBe(
          `exit ${AGENT_GATE_EXIT_CODE}`,
        );
        expect(
          (await run(name, ["thread", flag, "app"])).action,
        ).toHaveBeenCalledOnce();
        // Setup in project B covers --cwd project-b from anywhere.
        cwd.mockReturnValue(tmp);
        markSetupSession({ setupId: "def", cwd: projectB });
        expect(
          (await run(name, ["thread", flag, projectB])).action,
        ).toHaveBeenCalledOnce();
      },
    );
  });

  it.each(["init", "create"])(
    "%s checks the project directory it is given",
    async (name) => {
      process.env.CLAUDECODE = "1";
      const project = path.join(tmp, "project");
      fs.mkdirSync(project);
      vi.spyOn(process, "cwd").mockReturnValue(project);
      markSetupSession({ setupId: "abc", cwd: project });
      expect(
        (await run(name, ["my-app"], { projectArgument: true })).action,
      ).toHaveBeenCalledOnce();
      const { action, error } = await run(name, ["../other-app"], {
        projectArgument: true,
      });
      expect(action).not.toHaveBeenCalled();
      expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
    },
  );

  it("does not stop a command another command runs internally", async () => {
    process.env.CLAUDECODE = "1";
    const createAction = vi.fn();
    const create = addAgentGate(
      new Command("create").argument("[dir]").action(createAction),
    );
    // Like `cloud setup`, which runs create without being gated itself.
    const cloud = new Command("cloud").action(async () => {
      await create.parseAsync(["my-app"], { from: "user" });
    });
    process.argv = ["node", "assistant-ui", "cloud"];
    await cloud.parseAsync([], { from: "user" });
    expect(createAction).toHaveBeenCalledOnce();
    expect(exit).not.toHaveBeenCalled();
  });

  describe("the real commands", () => {
    // The real command with its gate; its action is replaced, so nothing installs.
    const runReal = async (args: string[]) => {
      process.argv = ["node", "assistant-ui", ...args];
      const program = buildProgram().exitOverride();
      const command = program.commands.find((c) => c.name() === args[0])!;
      const action = vi.fn();
      command.action(action);
      let error: unknown;
      try {
        await program.parseAsync();
      } catch (caught) {
        error = caught;
      }
      return { command, action, error };
    };
    let project: string;
    let configured: string;
    let configuredNext: string;
    let vite: string;
    let empty: string;
    const TSCONFIG = { compilerOptions: { paths: { "@/*": ["./*"] } } };
    const makeProject = (name: string, files: Record<string, unknown>) => {
      const dir = path.join(tmp, name);
      fs.mkdirSync(dir);
      for (const [file, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        fs.writeFileSync(path.join(dir, file), JSON.stringify(content));
      }
      return dir;
    };
    beforeEach(() => {
      process.env.CLAUDECODE = "1";
      project = makeProject("project", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "app/page.tsx": "",
        "tsconfig.json": TSCONFIG,
      });
      vite = makeProject("vite", {
        "package.json": { devDependencies: { vite: "^8.0.0" } },
      });
      configured = makeProject("configured", {
        "package.json": { devDependencies: { vite: "^8.0.0" } },
        "components.json": {},
      });
      configuredNext = makeProject("configured-next", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "app/page.tsx": "",
        "tsconfig.json": TSCONFIG,
        "components.json": {},
      });
      empty = makeProject("empty", {});
    });

    it.each([
      ["init --yes", () => ["init", "--yes", "--cwd", project]],
      ["init --yes with a directory", () => ["init", project, "--yes"]],
      ["add with a components.json", () => ["add", "thread", "-c", configured]],
    ])(
      "lets an agent run %s in a project that is ready for it",
      async (_, args) => {
        const { action, error } = await runReal(args());
        expect(error).toBeUndefined();
        expect(action).toHaveBeenCalledOnce();
        expect(stderr).toBe("");
      },
    );

    it.each([
      "app/api/chat/route.ts",
      "src/app/assistant.tsx",
      "lib/utils.ts",
      "src/components/ui/button.tsx",
      "lib/Utils.ts",
      "src/components/UI/button.tsx",
      "hooks/use-attachment-src.ts",
    ])("stops an agent at init --yes where %s exists already", async (file) => {
      const own = makeProject("own", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "app/page.tsx": "",
        "tsconfig.json": TSCONFIG,
        [file]: "",
      });
      const { action, error } = await runReal(["init", "--yes", "-c", own]);
      expect(action).not.toHaveBeenCalled();
      expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
    });

    it("stops an agent at init --yes where the base of the aliases comes from another config", async () => {
      const own = makeProject("own", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "app/page.tsx": "",
        "base.json": { compilerOptions: { baseUrl: "./source" } },
        "tsconfig.json": { ...TSCONFIG, extends: "./base.json" },
      });
      const { action, error } = await runReal(["init", "--yes", "-c", own]);
      expect(action).not.toHaveBeenCalled();
      expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
    });

    it.each([
      ["leads elsewhere", { "@/*": ["./source/*"] }],
      ["leads to two places", { "@/*": ["./*"], "~/*": ["./app/*"] }],
      [
        "has an exact override",
        { "@/*": ["./*"], "@/lib/utils": ["./shared/utils.ts"] },
      ],
      ["does not exist", {}],
    ])(
      "stops an agent at init --yes where the import alias %s",
      async (_, paths) => {
        const own = makeProject("own", {
          "package.json": { dependencies: { next: "^16.0.0" } },
          "app/page.tsx": "",
          "tsconfig.json": { compilerOptions: { paths } },
        });
        const { action, error } = await runReal(["init", "--yes", "-c", own]);
        expect(action).not.toHaveBeenCalled();
        expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
      },
    );

    it("lets an agent run init --yes with src/app and a commented tsconfig", async () => {
      const own = makeProject("own", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "src/app/page.tsx": "",
      });
      fs.writeFileSync(
        path.join(own, "tsconfig.json"),
        '{ "compilerOptions": { /* alias */ "paths": { "@/*": ["./src/*"], }, } }',
      );
      const { action } = await runReal(["init", "--yes", "-c", own]);
      expect(action).toHaveBeenCalledOnce();
    });

    it.each(["components", "lib", "app/api"])(
      "stops an agent at init --yes where %s is a file",
      async (file) => {
        const own = makeProject("own", {
          "package.json": { dependencies: { next: "^16.0.0" } },
          "app/page.tsx": "",
          "tsconfig.json": TSCONFIG,
          [file]: "",
        });
        const { action, error } = await runReal(["init", "--yes", "-c", own]);
        expect(action).not.toHaveBeenCalled();
        expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
      },
    );

    it.skipIf(process.platform === "win32").each(["src", "lib"])(
      "stops an agent at init --yes where %s is a link out of the project",
      async (link) => {
        const outside = makeProject("outside", { "app/page.tsx": "" });
        const own = makeProject("own", {
          "package.json": { dependencies: { next: "^16.0.0" } },
          "app/page.tsx": "",
          "tsconfig.json": TSCONFIG,
        });
        fs.symlinkSync(outside, path.join(own, link));
        const { action, error } = await runReal(["init", "--yes", "-c", own]);
        expect(action).not.toHaveBeenCalled();
        expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
      },
    );

    it.each([
      { compilerOptions: { baseUrl: 1, paths: { "@/*": ["./*"] } } },
      [],
      {},
    ])(
      "stops an agent at init --yes with the tsconfig %j",
      async (tsconfig) => {
        const own = makeProject("own", {
          "package.json": { dependencies: { next: "^16.0.0" } },
          "app/page.tsx": "",
          "tsconfig.json": tsconfig,
        });
        const { action, error } = await runReal(["init", "--yes", "-c", own]);
        expect(action).not.toHaveBeenCalled();
        expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
      },
    );

    it("lets an agent run init --yes beside files it doesn't replace", async () => {
      const own = makeProject("own", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "app/page.tsx": "",
        "app/api/users/route.ts": "",
        "components/header.tsx": "",
        "lib/db.ts": "",
        "tsconfig.json": TSCONFIG,
      });
      const { action } = await runReal(["init", "--yes", "-c", own]);
      expect(action).toHaveBeenCalledOnce();
    });

    it("stops an agent at init --yes where app is a file", async () => {
      const own = makeProject("own", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "tsconfig.json": TSCONFIG,
        app: "",
      });
      const { action, error } = await runReal(["init", "--yes", "-c", own]);
      expect(action).not.toHaveBeenCalled();
      expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
    });

    it("stops an agent at init --yes in a Pages Router project", async () => {
      const pages = makeProject("pages-router", {
        "package.json": { dependencies: { next: "^16.0.0" } },
        "pages/index.tsx": "",
      });
      const { action, error } = await runReal(["init", "--yes", "-c", pages]);
      expect(action).not.toHaveBeenCalled();
      expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
    });

    it.each([
      ["init --yes in an empty folder", () => ["init", "--yes", "-c", empty]],
      ["init --yes outside Next.js", () => ["init", "--yes", "-c", vite]],
      [
        "init --yes with a components.json, which adds nothing",
        () => ["init", "--yes", "-c", configuredNext],
      ],
      ["add in an empty folder", () => ["add", "thread", "-c", empty]],
      [
        "add without a components.json, which adds nothing",
        () => ["add", "thread", "-c", project],
      ],
      ["init without --yes", () => ["init", "-c", project]],
      [
        "init with a preset, which scaffolds",
        () => ["init", "--yes", "-c", project, "--preset", "https://x.test"],
      ],
      ["create", () => ["create", "my-app", "--cwd", project]],
      [
        "init for a new directory inside a project",
        () => ["init", "my-app", "--yes", "-c", project],
      ],
    ])("stops an agent at %s", async (_, args) => {
      const { command, action, error } = await runReal(args());
      expect(action).not.toHaveBeenCalled();
      expect((error as Error).message).toBe(`exit ${AGENT_GATE_EXIT_CODE}`);
      expect(stderr).toBe(`${AGENT_GATE_MESSAGE}\n`);
      expect(command.helpInformation()).not.toContain("--force");
    });
  });
});
