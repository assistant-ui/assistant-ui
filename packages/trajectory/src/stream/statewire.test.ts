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
import { followTrajectory } from "../stream.ts";
import type { TrajectoryNode } from "../tree/nodes.ts";
import { createTranscriptSource } from "../tree/transcript-source.ts";
import { writeStatepatch } from "./statewire.ts";
import { running, source } from "./testUtils.ts";

describe("writeStatepatch", () => {
  it("serves the tree over statewire as the same appends, and the client's tree shares what didn't change", async () => {
    const fold = source();
    fold.add({ step_id: 1, source: "user", content: [{ text: "Fix it" }] });
    const step = fold.add(running());
    const follower = followTrajectory(createTranscriptSource(fold));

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
      const before = client.state!.tree as TrajectoryNode;

      frames.length = 0;
      step.content[0]!.text += " look";
      fold.touch(step);
      publish!();
      step.actions.push({ action_id: "c1", name: "Bash" });
      fold.touch(step);
      publish!();
      await settle();

      const after = client.state!.tree as TrajectoryNode;
      expect(after).toEqual(follower.tree);
      expect(after.children[0]).toBe(before.children[0]);
      const sent = frames.flatMap(
        (frame) =>
          (JSON.parse(frame) as { ops?: { op: string; path: unknown[] }[] })
            .ops ?? [],
      );
      expect(sent).toContainEqual(
        expect.objectContaining({ op: "add", value: " look" }),
      );
      expect(
        sent.filter((op) => op.op === "replace").map((op) => op.path.at(-1)),
      ).toEqual(["chars"]);
    } finally {
      client.dispose();
      await host.close();
    }
  });
});

describe("writeStatepatch's paths", () => {
  it("refuses a path through __proto__, constructor or prototype", () => {
    for (const path of [
      ["__proto__", "polluted"],
      ["children", "constructor", "prototype", "polluted"],
      ["__proto__"],
    ]) {
      const state: { tree: unknown } = { tree: { children: [] } };
      expect(() =>
        writeStatepatch(state, "tree", [{ op: "replace", path, value: 1 }]),
      ).toThrow("cannot name __proto__");
      expect(() =>
        writeStatepatch(state, "tree", [{ op: "add", path, value: "x" }]),
      ).toThrow("cannot name __proto__");
    }
    expect(() => writeStatepatch({}, "__proto__", [])).toThrow(
      "cannot name __proto__",
    );
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});
