// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fromTracehub } from "./tracehub.ts";

describe("fromTracehub", () => {
  it("makes a trajectory per session and sub-agent, with each turn's edits on its last reply", () => {
    const doc = fromTracehub({
      id: "s",
      agent: "claude-code",
      title: "Fix it",
      model: "claude-opus-5",
      committedAt: "2026-12-18T11:00:00Z",
      turns: [
        {
          at: "2026-12-18T10:00:00Z",
          messages: [
            { role: "user", at: "2026-12-18T10:00:00Z", text: "Fix it" },
            { role: "agent", at: "2026-12-18T10:01:00Z", text: "Fixed." },
            {
              role: "user",
              at: "2026-12-18T10:02:00Z",
              text: "",
              withheld: true,
            },
            {
              role: "user",
              at: "2026-12-18T10:03:00Z",
              text: "Merci",
              translation: { from: "French", text: "Thanks" },
            },
          ],
          changes: [{ path: "a.ts", added: 3, removed: 1 }],
          runs: [
            {
              label: "Explore",
              agent: "explorer",
              turns: [
                {
                  at: "2026-12-18T10:00:30Z",
                  messages: [
                    {
                      role: "agent",
                      at: "2026-12-18T10:00:30Z",
                      text: "Found",
                    },
                  ],
                  changes: [],
                  runs: [],
                },
              ],
            },
          ],
        },
        {
          at: "2026-12-18T10:05:00Z",
          messages: [
            { role: "system", at: "2026-12-18T10:05:00Z", text: "note" },
          ],
          changes: [{ path: "b.ts", added: 1, removed: 0 }],
          runs: [],
        },
      ],
    });
    const [main, sub] = doc.trajectories;

    expect(main!.trajectory).toMatchObject({
      title: "Fix it",
      status: "completed",
      agent: { name: "claude-code", model: { name: "claude-opus-5" } },
    });
    expect(
      main!.steps.map((s) => [s.source, s.content?.map((c) => c.text)]),
    ).toEqual([
      ["user", ["Fix it"]],
      ["agent", ["Fixed."]],
      ["user", ["(Withheld: it looked sensitive.)"]],
      ["user", ["Merci", "In English (from French):\n\nThanks"]],
      ["system", ["note"]],
      ["agent", undefined],
    ]);
    expect(main!.steps[1]!.actions?.map((a) => a.canonical)).toEqual([
      {
        type: "file_write",
        file_write: {
          path: "a.ts",
          operation: "edit",
          lines_added: 3,
          lines_deleted: 1,
        },
      },
      {
        type: "subagent",
        subagent: { trajectory_id: "s/0.0", agent_name: "Explore" },
      },
    ]);
    expect(main!.steps[5]!.start_time).toBe("2026-12-18T10:05:00Z");
    expect(sub!.trajectory).toMatchObject({
      parent_trajectory_id: "s",
      parent_action_id: "s:0:run0",
      parent_step_id: 2,
      parent_reason: "subagent",
      agent: { name: "explorer", role: "Explore" },
    });
    expect(sub!.trajectory.title).toBeUndefined();
    expect(doc.sessions?.[0]?.session).toMatchObject({
      title: "Fix it",
      start_time: "2026-12-18T10:00:00Z",
    });
  });

  it("leaves the title out when the upload has none", () => {
    const doc = fromTracehub({
      id: "s",
      agent: "codex",
      committedAt: "",
      turns: [
        {
          at: "2026-12-18T10:00:00Z",
          messages: [],
          changes: [{ path: "a", added: 1, removed: 0 }],
          runs: [],
        },
      ],
    });
    expect("title" in doc.trajectories[0]!.trajectory).toBe(false);
    expect(doc.trajectories[0]!.steps[0]!.start_time).toBe(
      "2026-12-18T10:00:00Z",
    );
  });
});
