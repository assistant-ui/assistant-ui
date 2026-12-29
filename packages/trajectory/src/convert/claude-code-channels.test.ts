// @vitest-environment node
import { describe, expect, it } from "vitest";
import { channelSteps, type ChannelMemo } from "./claude-code-channels.ts";

const block = (source: string, attrs: string, body: string) =>
  `<channel source="${source}"${attrs}>${body}</channel>`;

describe("channelSteps", () => {
  it("leaves text that isn't only channel blocks alone", () => {
    expect(channelSteps("plain words")).toBeUndefined();
    expect(channelSteps(`${block("board", "", "x")} and more`)).toBeUndefined();
  });

  it("reads a person's board message as theirs, and other events as system rows", () => {
    const steps = channelSteps(
      [
        block(
          "plugin:board:board",
          ' type="message" from="Ada" task="X-1" note="a &amp; b"',
          "Ship it",
        ),
        block(
          "plugin:board:board",
          ' type="step.outcome"',
          "done: merged\nmore detail",
        ),
        block("github", "", "pr.merged"),
      ].join("\n"),
    );

    expect(steps).toEqual([
      {
        source: "user",
        text: "Ship it",
        via: { label: "Ada · X-1", channel: "board" },
        channel: {
          source: "plugin:board:board",
          attributes: {
            type: "message",
            from: "Ada",
            task: "X-1",
            note: "a & b",
          },
          body: "Ship it",
        },
      },
      {
        source: "system",
        text: "board · step.outcome: done: merged\nmore detail",
        channel: {
          source: "plugin:board:board",
          attributes: { type: "step.outcome" },
          body: "done: merged\nmore detail",
        },
      },
      {
        source: "system",
        text: "github · event: pr.merged",
        channel: { source: "github", attributes: {}, body: "pr.merged" },
      },
    ]);
  });

  it("names a session message's sender by the owner a board message named earlier", () => {
    const memo: ChannelMemo = {};
    const first = channelSteps(
      block(
        "board",
        ' type="message" from="Simon" title="focus"',
        "Your owner Simon on LIFE-1: hello",
      ),
      memo,
    );
    const second = channelSteps(
      block(
        "board",
        ' type="session.message" title="focus"',
        "Delivered on this machine before (first at 10:00): this again. Your owner: go on",
      ),
      memo,
    );
    const anonymous = channelSteps(
      block("board", ' type="session.message"', "hi"),
    );

    expect(memo.owner).toBe("Simon");
    expect(first?.[0]).toMatchObject({
      source: "user",
      text: "hello",
      via: { label: "Simon · session focus" },
    });
    expect(second?.[0]).toMatchObject({
      source: "user",
      text: "go on",
      via: { label: "Simon · session focus" },
    });
    expect(anonymous?.[0]).toMatchObject({ via: { label: "Owner · session" } });
  });

  it("reads JSON events: a person's message, an agent's, and the rest by what they say", () => {
    const json = (v: unknown) => JSON.stringify(v);
    const steps = channelSteps(
      [
        block(
          "plugin:harness:channel",
          "",
          json({
            data: {
              type: "session.message",
              message: { text: "from the owner" },
            },
          }),
        ),
        block(
          "plugin:harness:channel",
          "",
          json({ message: { text: "status", by: "nom" } }),
        ),
        block(
          "plugin:harness:channel",
          "",
          json({ from: "Ada", text: "a person" }),
        ),
        block(
          "plugin:harness:channel",
          "",
          json({ from: "board", text: "the board itself" }),
        ),
        block(
          "plugin:harness:channel",
          "",
          json({ kind: "step_closed", summary: "it closed" }),
        ),
        block(
          "plugin:harness:channel",
          "",
          json({
            source: "github",
            name: "push",
            data: { keys: ["a", "b", 1] },
          }),
        ),
        block("plugin:harness:channel", "", json({ kind: "event" })),
        block("plugin:harness:channel", "", "{not json"),
        block("plugin:harness:channel", "", "[1]"),
      ].join(""),
      { owner: "Simon" },
    );

    expect(steps?.map((s) => [s.source, s.text, s.via?.label])).toEqual([
      ["user", "from the owner", "Simon · session"],
      ["system", "nom: status", undefined],
      ["user", "a person", "Ada"],
      ["system", "channel: the board itself", undefined],
      ["system", "step closed: it closed", undefined],
      ["system", "github · push: a, b", undefined],
      ["system", "channel", undefined],
      ["system", "channel · event: {not json", undefined],
      ["system", "channel · event: [1]", undefined],
    ]);
  });

  describe("reads long adversarial text in linear time", () => {
    const N = 50_000;
    const fast = <T>(f: () => T): T => {
      const start = performance.now();
      const out = f();
      expect(performance.now() - start).toBeLessThan(200);
      return out;
    };

    it("blocks that never close", () => {
      expect(
        fast(() => channelSteps('<channel source="x">'.repeat(N))),
      ).toBeUndefined();
    });

    it("a run of name characters with no value", () => {
      const steps = fast(() =>
        channelSteps(`<channel source="x" ${"a".repeat(N)} b="c">d</channel>`),
      );
      expect(steps?.[0]?.channel.attributes).toEqual({ b: "c" });
    });

    it("a redelivery note that never says again", () => {
      const body = `Delivered on this machine before (${"): ".repeat(N)}`;
      const steps = fast(() =>
        channelSteps(
          `<channel source="b" type="session.message">${body}</channel>`,
        ),
      );
      expect(steps?.[0]?.text).toBe(body.trim());
    });
  });
});
