// @vitest-environment node
import { describe, expect, it } from "vitest";
import { aheadOfLog } from "./ahead-of-log.ts";
import { codexStream } from "./codex-stream.ts";
import type { Message, MessagePart } from "./message.ts";

const say = (
  id: string,
  texts: string[],
  more: Partial<Message> = {},
  calls: MessagePart[] = [],
): Message => ({
  type: "message",
  id,
  role: "assistant",
  status: "done",
  harness: "claude-code",
  children: [
    ...texts.map((text): MessagePart => ({ type: "text", text })),
    ...calls,
  ],
  ...more,
});
const call = (status: "running" | "done"): MessagePart => ({
  type: "call",
  id: "c1",
  name: "Read",
  status,
  input: {},
});
const words = (id: string) => say(id, [id], { role: "user" });
const ids = (messages: readonly Message[]) => messages.map(({ id }) => id);

describe("aheadOfLog", () => {
  it("shows an answer after the log's messages, and the log's own once it has it", () => {
    const { put, join } = aheadOfLog();
    const logged = [words("u1")];
    put(say("m1", ["On"], { status: "streaming" }));
    const growing = say("m1", ["One"], { status: "streaming" });
    put(growing);
    expect(join(logged)).toEqual([...logged, growing]);
    const written = say("m1", ["One"]);
    expect(join([...logged, written])[1]).toBe(written);
    // the stream goes on saying it
    put(growing);
    expect(join([...logged, written])[1]).toBe(written);
  });

  it("keeps an answer the log doesn't have yet when the next one begins", () => {
    const { put, join } = aheadOfLog();
    put(say("m1", ["One"]));
    put(say("m2", ["Two"]));
    expect(ids(join([words("u1")]))).toEqual(["u1", "m1", "m2"]);
  });

  it("shows whichever says more: a part or a call's end the log lacks", () => {
    const { put, join } = aheadOfLog();
    const ended = say("m1", ["One"], {}, [call("done")]);
    put(ended);
    expect(join([say("m1", ["One"], {}, [call("running")])])).toEqual([ended]);
    expect(join([say("m1", ["One"])])).toEqual([ended]);
    const written = say("m1", ["One"], {}, [call("done")]);
    expect(join([written])[0]).toBe(written);
  });

  it("lets go what the log will never have: it has an answer that began later", () => {
    const { put, join } = aheadOfLog();
    put(say("broken", ["Half a sen"]));
    put(say("cut", ["Whole", "half"]));
    put(say("m3", ["Three"]));
    const logged = [say("cut", ["Whole"]), say("m3", ["Three"])];
    expect(join(logged)).toEqual(logged);
    expect(join([])).toEqual([]);
  });

  it("keeps a person's words until the log has them, also when the answer before changes again", () => {
    const { put, join } = aheadOfLog();
    const running = say("m1", ["One"], {}, [call("running")]);
    put(running);
    const logged = [words("u1"), running];
    join(logged);
    put(words("u2"));
    const ended = say("m1", ["One"], {}, [call("done")]);
    put(ended);
    expect(join(logged)).toEqual([words("u1"), ended, words("u2")]);
    expect(ids(join([...logged, words("u2")]))).toEqual(["u1", "m1", "u2"]);
  });

  it("shows a growing text and a whole input when the log's message has as many parts", () => {
    const { put, join } = aheadOfLog();
    const grown = say("m1", ["One"]);
    put(grown);
    expect(join([say("m1", ["On"])])).toEqual([grown]);
    const whole = { ...call("running"), input: { file_path: "a" } };
    const asked = say("m1", ["One"], {}, [whole as MessagePart]);
    put(asked);
    expect(join([say("m1", ["One"], {}, [call("running")])])).toEqual([asked]);
  });

  it("believes the log about an answer once it has one after it, whoever wrote that", () => {
    const { put, join } = aheadOfLog();
    put(say("cut", ["Whole", "half"]));
    const logged = [say("cut", ["Whole"]), say("m3", ["Three"])];
    expect(join(logged)).toEqual(logged);
  });

  it("keeps Codex's answer after its turn until the rollout has it, also under a call's id", () => {
    const { push } = codexStream();
    const { put, join } = aheadOfLog();
    const item = { type: "agentMessage", id: "a1", text: "Done" };
    put(push({ method: "item/started", params: { item } }));
    put(push({ method: "turn/completed" }));
    expect(ids(join([words("u1")]))).toEqual(["u1", "a1"]);
    const logged = [words("u1"), say("call_1", ["Done"], {}, [call("done")])];
    expect(join(logged)).toEqual(logged);
    expect(ids(join([words("u1")]))).toEqual(["u1"]);
  });
});
