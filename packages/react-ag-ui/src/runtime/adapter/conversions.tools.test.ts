import { describe, expect, expectTypeOf, it } from "vitest";
import type { RunAgentParameters } from "@ag-ui/client";
import { ToolSchema } from "@ag-ui/core/schemas";
import { fromAgUiMessages, toAgUiMessages, toAgUiTools } from "./conversions";

describe("toAgUiTools", () => {
  it("normalizes a missing description to an empty string", () => {
    const tools = toAgUiTools({
      described: { description: "Has one", parameters: { type: "object" } },
      undescribed: { parameters: { type: "object" } },
    });

    expect(tools).toEqual([
      {
        name: "described",
        description: "Has one",
        parameters: { type: "object" },
      },
      { name: "undescribed", description: "", parameters: { type: "object" } },
    ]);
  });

  it("serializes a description-less tool that upstream still accepts", () => {
    const [tool] = toAgUiTools({ undescribed: { parameters: {} } });

    expect(ToolSchema.safeParse(JSON.parse(JSON.stringify(tool))).success).toBe(
      true,
    );
  });

  it("produces tools the upstream run parameters accept", () => {
    const tools = toAgUiTools({
      search: { description: "Search", parameters: { type: "object" } },
    });

    expectTypeOf(tools).toExtend<NonNullable<RunAgentParameters["tools"]>>();

    const parameters: RunAgentParameters = { runId: "run-1", tools };
    expect(parameters.tools).toHaveLength(1);
  });
});

describe("tool call encrypted values", () => {
  // Pydantic AI sends a call's tool_kind and a failed result's outcome this
  // way and reads them back from the history it is sent.
  const history = [
    { id: "u1", role: "user", content: "go" },
    {
      id: "a1",
      role: "assistant",
      content: "",
      toolCalls: [
        {
          id: "tc1",
          type: "function",
          function: { name: "lookup", arguments: '{"q":"a"}' },
          encryptedValue: "call-value",
        },
      ],
    },
    {
      id: "tool-1",
      role: "tool",
      content: "failed",
      toolCallId: "tc1",
      encryptedValue: "result-value",
    },
  ];

  it("survive a round trip through the thread", () => {
    const [, assistant] = fromAgUiMessages(history);
    const part = (assistant!.content as any[]).find(
      (p) => p.type === "tool-call",
    );
    expect(part.providerMetadata).toEqual({
      agui: {
        encryptedValue: "call-value",
        resultEncryptedValue: "result-value",
      },
    });

    const exported = toAgUiMessages(fromAgUiMessages(history) as any);
    expect(exported.find((m) => m.role === "assistant")).toMatchObject({
      toolCalls: [{ id: "tc1", encryptedValue: "call-value" }],
    });
    expect(exported.find((m) => m.role === "tool")).toMatchObject({
      id: "tool-1",
      encryptedValue: "result-value",
    });
  });

  it("are left off a call that has none", () => {
    const exported = toAgUiMessages(
      fromAgUiMessages(
        history.map(({ encryptedValue: _, ...rest }: any) => ({
          ...rest,
          ...(rest.toolCalls
            ? {
                toolCalls: rest.toolCalls.map(
                  ({ encryptedValue: __, ...call }: any) => call,
                ),
              }
            : {}),
        })),
      ) as any,
    );
    expect(JSON.stringify(exported)).not.toContain("encryptedValue");
  });
});
