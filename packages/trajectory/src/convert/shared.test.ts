// @vitest-environment node
import { describe, expect, it } from "vitest";
import { claudeCode } from "./claude-code.ts";
import { fromTracehub } from "./tracehub.ts";

describe("a converter's document", () => {
  it("says it is trajectory-v1 and names the converter that wrote it", () => {
    const tracehub = fromTracehub({
      id: "s",
      agent: "claude-code",
      committedAt: "2026-12-18T10:00:00Z",
      turns: [],
    });
    const log = JSON.stringify({
      type: "user",
      uuid: "u1",
      timestamp: "2026-12-18T10:00:00Z",
      message: { role: "user", content: "hi" },
    });
    const claude = claudeCode.convert(
      new Map([["project/0b6f7a3e-6f1c-4a8e-9d2b-1c3e5f7a9b0d.jsonl", log]]),
    );

    expect(tracehub.meta).toEqual({
      schema_version: "trajectory-v1",
      document_type: "trajectories",
      extensions: { "com.assistant-ui.tracelake": { converter: "tracehub" } },
    });
    expect(claude.meta).toEqual({
      schema_version: "trajectory-v1",
      document_type: "trajectories",
      extensions: {
        "com.assistant-ui.tracelake": { converter: "claude-code@2" },
      },
    });
  });
});
