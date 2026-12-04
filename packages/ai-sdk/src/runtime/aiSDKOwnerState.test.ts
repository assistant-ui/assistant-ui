import type { UIMessage } from "@ai-sdk/react";
import { expect, it } from "vitest";
import { getSupersededApprovalProjection } from "./aiSDKOwnerState";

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
    getSupersededApprovalProjection(messages, new Set(), undefined, true),
  ).toEqual({
    approvalIds: new Set(["approval"]),
    statusMessageIds: new Set(),
  });
  expect(
    getSupersededApprovalProjection(messages, new Set(), "none", true),
  ).toEqual({
    approvalIds: new Set(["approval"]),
    statusMessageIds: new Set(["request"]),
  });
});
