import { streamText, tool, zodSchema } from "ai";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { weatherModel } from "../__tests__/model.ts";
import { readFrames } from "../__tests__/run.ts";
import { fromUIMessageStream } from "./ai-sdk.ts";
import { Conversation } from "./conversation.ts";

type Options = Parameters<typeof streamText>[0];

async function ask(options: {
  needsApproval?: boolean;
  toolApproval?: Options["toolApproval"];
}) {
  const execute = vi.fn(async () => "sunny");
  const { needsApproval = false, toolApproval } = options;
  const result = streamText({
    model: weatherModel({ answer: "Sunny." }),
    prompt: "Weather?",
    tools: {
      get_weather: tool({
        inputSchema: zodSchema(z.object({ city: z.string() })),
        needsApproval,
        execute,
      }),
    },
    ...(toolApproval && { toolApproval }),
  });
  const conversation = new Conversation("c", { flushMs: 0 });
  const frames = await readFrames(
    conversation.run(
      { id: "hi", text: "Hi" },
      fromUIMessageStream(result.toUIMessageStream()),
    ),
  );
  const call = conversation.tree.children[1]!.children.find(
    (node) => node.type === "tool-call",
  );
  return { call, execute, frames, status: conversation.tree.status };
}

describe("fromUIMessageStream", () => {
  it("shows a call that needs approval as waiting for it, not as running", async () => {
    const { call, execute, status } = await ask({ needsApproval: true });
    expect(execute).not.toHaveBeenCalled();
    expect(status).toBe("idle");
    expect(call).toMatchObject({ status: "approval-requested", children: [] });
  });

  it("never shows an automatic approval as waiting", async () => {
    const { call, frames } = await ask({
      toolApproval: { get_weather: "approved" },
    });
    expect(call).toMatchObject({
      status: "done",
      children: [{ value: "sunny" }],
    });
    expect(JSON.stringify(frames)).not.toContain("approval-requested");
  });
});
