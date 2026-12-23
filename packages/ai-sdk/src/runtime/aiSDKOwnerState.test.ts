import type { UIMessage } from "@ai-sdk/react";
import { expect, it } from "vitest";
import { getToolMessageProjection } from "./aiSDKOwnerState";

it("keeps a streaming assistant message running when it joins a superseded request", () => {
  const messages: UIMessage[] = [
    {
      id: "request",
      role: "assistant",
      parts: [
        {
          type: "tool-deploy",
          toolCallId: "deploy",
          state: "approval-requested",
          input: {},
          approval: { id: "approval" },
        },
      ],
    },
    {
      id: "reply",
      role: "assistant",
      parts: [{ type: "text", text: "Continuing" }],
    },
  ];

  expect(
    getToolMessageProjection(messages, new Set(), undefined, true),
  ).toEqual({
    approvalIds: new Set(["approval"]),
    unknownOutcomeMessageIds: new Set(),
    statusMessageIds: new Set(),
  });
  expect(getToolMessageProjection(messages, new Set(), "none", true)).toEqual({
    approvalIds: new Set(["approval"]),
    unknownOutcomeMessageIds: new Set(),
    statusMessageIds: new Set(["request"]),
  });
});
