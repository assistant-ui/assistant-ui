import { AbstractAgent } from "@ag-ui/client";
import type { BaseEvent, RunAgentInput } from "@ag-ui/core";
import { Observable } from "rxjs";
import { diffTrees } from "unist-util-statepatch";
import { describe, expect, it } from "vitest";
import {
  AgUiTreeBuilder,
  createAgUiTreeStreamResponse,
  fromUIMessageChunks,
  jsonPatchToStatepatch,
  statepatchToJsonPatch,
  TreeAgent,
  type JsonPatchOp,
} from "./ag-ui.ts";
import { aiSdkRun, collect, streamOf } from "./__tests__/run.ts";

const ev = (type: string, fields: Record<string, unknown>) =>
  ({ type, ...fields }) as BaseEvent;

/** The AI SDK run as AG-UI events, with the agent's state set and patched along the way. */
async function agUiRun(): Promise<BaseEvent[]> {
  const events = await collect(
    fromUIMessageChunks(aiSdkRun(), { threadId: "thread-1", runId: "run-1" }),
  );
  const at = events.findIndex((e) => e.type === "TOOL_CALL_RESULT");
  events.splice(
    1,
    0,
    ev("STATE_SNAPSHOT", { snapshot: { city: null, todo: ["check weather"] } }),
  );
  events.splice(
    at + 2,
    0,
    ev("STATE_DELTA", {
      delta: [
        { op: "replace", path: "/city", value: "Tokyo" },
        { op: "add", path: "/todo/-", value: "plan weekend" },
        { op: "add", path: "/forecast", value: { sat: "sunny", sun: "rain" } },
      ],
    }),
    ev("STATE_DELTA", { delta: [{ op: "remove", path: "/todo/0" }] }),
  );
  return events;
}

/** An agent that replays events as they are: what an HttpAgent on AG-UI's own SSE ends with. */
class ReplayAgent extends AbstractAgent {
  private readonly events: BaseEvent[];
  constructor(events: BaseEvent[]) {
    super({ threadId: "thread-1" });
    this.events = events;
  }
  override run(_input: RunAgentInput) {
    return new Observable<BaseEvent>((s) => {
      for (const e of this.events) s.next(e);
      s.complete();
    }) as unknown as ReturnType<AbstractAgent["run"]>;
  }
}

describe("AG-UI transport", () => {
  it("leaves an AG-UI client with the messages and state of AG-UI's own stream", async () => {
    const events = await agUiRun();
    const baseline = new ReplayAgent(events);
    await baseline.runAgent({ runId: "run-1" });

    const agent = new TreeAgent({
      url: "http://agent.test/run",
      threadId: "thread-1",
      fetch: async (_url, init) => {
        const input = JSON.parse(String(init?.body)) as RunAgentInput;
        return createAgUiTreeStreamResponse({
          events: streamOf(events.slice(1)),
          input: { ...input, runId: "run-1" },
        });
      },
    });
    await agent.runAgent({ runId: "run-1" });

    expect(agent.messages).toEqual(baseline.messages);
    expect(agent.state).toEqual(baseline.state);
    expect(agent.state).toEqual({
      city: "Tokyo",
      todo: ["plan weekend"],
      forecast: { sat: "sunny", sun: "rain" },
    });
    expect(baseline.messages.map((m) => m.role)).toEqual([
      "reasoning",
      "assistant",
      "tool",
      "assistant",
    ]);
  });

  it("builds the same tree as the AI SDK side, up to the ids it keeps", async () => {
    const builder = new AgUiTreeBuilder({
      threadId: "thread-1",
      runId: "run-1",
    });
    for (const e of await agUiRun()) builder.push(e as never);
    const message = builder.tree.children[0]!;
    expect(message.children.map((p) => p.type)).toEqual([
      "step",
      "reasoning",
      "text",
      "call",
      "step",
      "text",
    ]);
    expect(builder.tree.status).toBe("done");
  });
});

describe("JSON Patch and statepatch", () => {
  const doc = { a: { b: [1, 2, 3], s: "hi" }, n: null as unknown };
  it("applies JSON Patch as statepatch", () => {
    const patch: JsonPatchOp[] = [
      { op: "add", path: "/a/b/1", value: 9 },
      { op: "add", path: "/a/b/-", value: 4 },
      { op: "replace", path: "/n", value: { x: 1 } },
      { op: "move", from: "/a/s", path: "/t" },
      { op: "copy", from: "/a/b/0", path: "/a/b/0" },
      { op: "remove", path: "/a/b/2" },
      { op: "add", path: "/k~1x", value: true },
      { op: "test", path: "/t", value: "hi" },
    ];
    const { ops, doc: out } = jsonPatchToStatepatch(doc, patch, ["state"]);
    expect(out).toEqual({
      a: { b: [1, 1, 2, 3, 4] },
      n: { x: 1 },
      t: "hi",
      "k/x": true,
    });
    expect(ops[0]).toEqual({
      op: "add",
      path: ["state", "a", "b", 1],
      value: 9,
    });
    expect(ops[2]).toEqual({
      op: "replace",
      path: ["state", "n"],
      value: { x: 1 },
    });
  });

  it("turns any diff into JSON Patch that rebuilds the target", () => {
    const to = { a: { b: [1, 2, 3, 5], s: "hi there" }, n: 3, m: ["x"] };
    const ops = diffTrees(doc, to);
    const { patch } = statepatchToJsonPatch(doc, ops);
    expect(jsonPatchToStatepatch(doc, patch).doc).toEqual(to);
  });
});
