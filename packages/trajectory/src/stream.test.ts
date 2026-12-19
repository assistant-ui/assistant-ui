import { resource } from "@assistant-ui/tap";
import { useEffect } from "react";
import { StatewireClient, StatewireWebsocket } from "statewire";
import {
  statewireHost,
  useStatewireCommands,
  useStatewireState,
} from "statewire/host";
import { inProcessWebSocket, settle } from "statewire/testing";
import { describe, expect, it } from "vitest";
import { followTrajectory, writeStatepatch } from "./stream.ts";
import type { Action, Step } from "./types.ts";

/** A small stand-in for the trajectory tree: a step's text, and its calls with their output. */
const text = (value: string) => ({ type: "text", value });
const stepNode = (step: Step, index: number) => ({
  type: "step",
  id: String(step.step_id ?? `#${index}`),
  source: step.source,
  children: [
    ...(step.content ?? []).map((part) => ({
      type: "root",
      data: { part: "text" },
      children: [text(part.text ?? "")],
    })),
    ...(step.actions ?? []).map((action) => ({
      type: "call",
      id: action.action_id,
      name: action.name ?? "",
      children: (action.output ?? []).map((part) => text(part.text ?? "")),
    })),
  ],
});
const root = (children: unknown[]) => ({
  type: "trajectory",
  id: "t",
  children,
});

/** A fold's surface, driven by hand: steps keep their objects while they change. */
const source = () => {
  const steps: Step[] = [];
  let changed = new Set<Step>();
  let removed = false;
  return {
    steps,
    takeChanges() {
      const out = { changed, removed };
      changed = new Set();
      removed = false;
      return out;
    },
    add<S extends Step>(step: S): S {
      steps.push(step);
      changed.add(step);
      return step;
    },
    touch(step: Step) {
      changed.add(step);
    },
    drop(index: number) {
      steps.splice(index, 1);
      removed = true;
    },
  };
};

const running = (): Step & {
  content: { text: string }[];
  actions: Action[];
} => ({
  step_id: 2,
  source: "agent",
  content: [{ text: "Let me" }],
  actions: [],
});

describe("followTrajectory", () => {
  it("mounts the tree first, then sends a running step as appends", () => {
    const fold = source();
    fold.add({ step_id: 1, source: "user", content: [{ text: "Fix it" }] });
    const step = fold.add(running());
    let conversions = 0;
    const follower = followTrajectory({
      source: fold,
      step: (s, i) => (conversions++, stepNode(s, i)),
      root,
    });

    expect(follower.update()).toEqual([{ op: "mount", value: follower.tree }]);
    expect(conversions).toBe(2);

    step.content[0]!.text += " look 😀";
    fold.touch(step);
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: ["children", 1, "children", 0, "children", 0, "value", 6],
        value: " look 😀",
      },
    ]);
    expect(conversions).toBe(3);

    const call: Action = { action_id: "c1", name: "Bash" };
    step.actions.push(call);
    fold.touch(step);
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: ["children", 1, "children", 1],
        value: { type: "call", id: "c1", name: "Bash", children: [] },
      },
    ]);

    call.output = [{ text: "ok\n" }];
    fold.touch(step);
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: ["children", 1, "children", 1, "children", 0],
        value: text("ok\n"),
      },
    ]);

    fold.add({ step_id: 3, source: "agent", content: [{ text: "Done" }] });
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: ["children", 2],
        value: stepNode(fold.steps[2]!, 2),
      },
    ]);
    expect(conversions).toBe(6);
    expect(follower.update()).toEqual([]);
  });

  it("removes the steps a fold drops and keeps the rest", () => {
    const fold = source();
    for (let i = 1; i <= 3; i++)
      fold.add({ step_id: i, source: "agent", content: [{ text: `s${i}` }] });
    const follower = followTrajectory({ source: fold, step: stepNode, root });
    follower.update();
    const kept = follower.tree!.children[2];
    fold.drop(1);
    expect(follower.update()).toEqual([
      { op: "remove", path: ["children", 1] },
    ]);
    expect(follower.tree!.children[1]).toBe(kept);
  });
});

describe("writeStatepatch", () => {
  it("serves the tree over statewire as the same appends, and the client's tree shares what didn't change", async () => {
    const fold = source();
    fold.add({ step_id: 1, source: "user", content: [{ text: "Fix it" }] });
    const step = fold.add(running());
    const follower = followTrajectory({ source: fold, step: stepNode, root });

    let publish: (() => void) | undefined;
    const Host = resource(function useTreeHost() {
      const [state] = useStatewireState<{ tree: unknown }>(() => ({
        tree: null,
      }));
      useEffect(() => {
        publish = () => writeStatepatch(state, "tree", follower.update());
        publish();
      }, [state]);
      const commands = useStatewireCommands({});
      return { state, commands };
    });

    const host = statewireHost({ transport: Host(), allowedOrigins: "*" });
    const frames: string[] = [];
    const client = new StatewireClient<{ tree: unknown } | undefined>({
      transport: StatewireWebsocket({
        url: "ws://host.test/",
        webSocket: inProcessWebSocket(async (request) => {
          const accepted = await host.upgrade(request);
          if (accepted instanceof Response) return accepted;
          return {
            protocol: accepted.protocol,
            attach: (socket) =>
              accepted.attach({
                ...socket,
                send: (data: string) => {
                  frames.push(data);
                  socket.send(data);
                },
                get onmessage() {
                  return socket.onmessage;
                },
                set onmessage(handler) {
                  socket.onmessage = handler;
                },
                get onclose() {
                  return socket.onclose;
                },
                set onclose(handler) {
                  socket.onclose = handler;
                },
              }),
          };
        }),
      }),
    });
    try {
      await settle();
      expect(client.state?.tree).toEqual(follower.tree);
      const before = client.state!.tree as ReturnType<typeof root>;

      frames.length = 0;
      step.content[0]!.text += " look";
      fold.touch(step);
      publish!();
      step.actions.push({ action_id: "c1", name: "Bash" });
      fold.touch(step);
      publish!();
      await settle();

      const after = client.state!.tree as ReturnType<typeof root>;
      expect(after).toEqual(follower.tree);
      expect(after.children[0]).toBe(before.children[0]);
      const sent = frames.join("\n");
      expect(sent).toContain('"op":"add"');
      expect(sent).toContain('" look"');
      expect(sent).not.toContain('"op":"replace"');
    } finally {
      client.dispose();
      await host.close();
    }
  });
});
