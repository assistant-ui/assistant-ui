import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { ModelRuntime, SessionManager } from "@earendil-works/pi-coding-agent";
import { PiThreadSupervisor } from "./ThreadSupervisor";

let root: string;
let agentDir: string;
const supervisors: PiThreadSupervisor[] = [];

const writeModels = async (directory: string, provider: string) => {
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, "models.json"),
    JSON.stringify({
      providers: {
        [provider]: {
          baseUrl: "http://127.0.0.1:1/v1",
          api: "openai-completions",
          apiKey: "unused-fixture-key",
          models: [
            { id: "first", contextWindow: 32768 },
            { id: "second", contextWindow: 65536 },
          ],
        },
      },
    }),
  );
};

const createSupervisor = (directory?: string, modelRuntime?: ModelRuntime) => {
  const supervisor = new PiThreadSupervisor({
    workspacePath: root,
    ...(directory ? { agentDir: directory } : {}),
    ...(modelRuntime ? { modelRuntime } : {}),
  });
  supervisors.push(supervisor);
  return supervisor;
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "pi-model-directory-"));
  agentDir = join(root, "custom-agent");
  const defaultDirectory = join(root, "default-agent");
  await writeModels(agentDir, "custom-fixture");
  await writeModels(defaultDirectory, "default-fixture");
  vi.stubEnv("PI_CODING_AGENT_DIR", defaultDirectory);
  vi.stubEnv("PI_OFFLINE", "1");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error("Unexpected network request");
    }),
  );
});

afterEach(async () => {
  for (const supervisor of supervisors.splice(0)) await supervisor.dispose();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(root, { recursive: true, force: true });
});

describe("PiThreadSupervisor model directories", () => {
  it("keeps the SDK model directory default without an override", async () => {
    const models = await createSupervisor().getAvailableModels();
    expect(
      models
        .filter((model) => model.provider === "default-fixture")
        .map((model) => model.modelId),
    ).toEqual(["first", "second"]);
  });

  it.each(["absolute", "relative", "file-url", "tilde"])(
    "lists models from a %s configured agent directory",
    async (form) => {
      const directory =
        form === "relative"
          ? relative(process.cwd(), agentDir)
          : form === "file-url"
            ? pathToFileURL(agentDir).href
            : form === "tilde"
              ? `~/${relative(homedir(), agentDir)}`
              : agentDir;
      const models = await createSupervisor(directory).getAvailableModels();
      expect(
        models
          .filter((model) => model.provider === "custom-fixture")
          .map((model) => model.modelId),
      ).toEqual(["first", "second"]);
      expect(models.some((model) => model.provider === "default-fixture")).toBe(
        false,
      );
    },
  );

  it("selects a model from the same custom catalog as the live session", async () => {
    const supervisor = createSupervisor(agentDir);
    const thread = await supervisor.createThread();
    await supervisor.setModel(thread.metadata.id, {
      provider: "custom-fixture",
      modelId: "second",
    });
    const updated = await supervisor.getThread(thread.metadata.id);
    expect(updated.metadata.config).toMatchObject({
      provider: "custom-fixture",
      modelId: "second",
    });
  });

  it("uses a host model runtime for the catalog and the live session", async () => {
    const hostDirectory = join(root, "host");
    await writeModels(hostDirectory, "host-fixture");
    const modelRuntime = await ModelRuntime.create({
      authPath: join(hostDirectory, "auth.json"),
      modelsPath: join(hostDirectory, "models.json"),
      refreshOnCreate: false,
    });
    const supervisor = createSupervisor(agentDir, modelRuntime);

    const models = await supervisor.getAvailableModels();
    expect(new Set(models.map((model) => model.provider))).toEqual(
      new Set(["host-fixture"]),
    );

    const thread = await supervisor.createThread();
    await supervisor.setModel(thread.metadata.id, {
      provider: "host-fixture",
      modelId: "second",
    });
    const updated = await supervisor.getThread(thread.metadata.id);
    expect(updated.metadata.config).toMatchObject({
      provider: "host-fixture",
      modelId: "second",
    });
  });

  it("keeps the selected model when an evicted thread is reopened", async () => {
    await writeFile(
      join(agentDir, "auth.json"),
      JSON.stringify({ "custom-fixture": { type: "api_key", key: "unused" } }),
    );
    const runtime = await ModelRuntime.create({
      authPath: join(agentDir, "auth.json"),
      modelsPath: join(agentDir, "models.json"),
      refreshOnCreate: false,
    });
    await runtime.refresh();
    const first = runtime.getModel("custom-fixture", "first");
    const supervisor = new PiThreadSupervisor({
      workspacePath: root,
      agentDir,
      modelRuntime: runtime,
      ...(first ? { model: first } : {}),
    });
    supervisors.push(supervisor);

    vi.stubEnv("PI_CODING_AGENT_DIR", agentDir);
    const saved = SessionManager.create(root);
    saved.appendMessage({ role: "user", content: "hi", timestamp: 1 });
    saved.appendMessage({
      role: "assistant",
      content: [{ type: "text", text: "hello" }],
      api: "openai-completions",
      provider: "custom-fixture",
      model: "second",
      usage: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 0,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
      stopReason: "stop",
      timestamp: 2,
    });
    saved.appendModelChange("custom-fixture", "second");
    const id = saved.getSessionId();

    await supervisor.setThinkingLevel(id, "off");
    expect((await supervisor.getThread(id)).metadata.config).toMatchObject({
      modelId: "second",
    });
    await supervisor.evictThread(id);
    await supervisor.setThinkingLevel(id, "off");

    const reopened = await supervisor.getThread(id);
    expect(reopened.seq).toBeDefined();
    expect(reopened.metadata.config).toMatchObject({
      provider: "custom-fixture",
      modelId: "second",
    });
  });
});
