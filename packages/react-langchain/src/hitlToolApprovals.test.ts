import { describe, expect, it } from "vitest";
import {
  decideHitlToolApproval,
  getHitlToolApprovalGates,
  projectHitlToolApprovals,
} from "./hitlToolApprovals";

const toolCalls = [
  { id: "call-delete", name: "delete_file", args: { path: "/a", force: true } },
  { id: "call-read", name: "read_file", args: { path: "/b" } },
  { id: "call-delete-2", name: "delete_file", args: { path: "/c" } },
];

const reviewOf = (
  requests: { name: string; args: Record<string, unknown> }[],
  allowedDecisions: string[] = ["approve", "edit", "reject"],
) => ({
  actionRequests: requests.map((request) => ({
    ...request,
    description: `Review ${request.name}`,
  })),
  reviewConfigs: [{ actionName: "delete_file", allowedDecisions }],
});

describe("getHitlToolApprovalGates", () => {
  it("binds each action request to the matching call in the order the middleware lists them", () => {
    const value = reviewOf([
      { name: "delete_file", args: { force: true, path: "/a" } },
      { name: "delete_file", args: { path: "/c" } },
    ]);

    expect(getHitlToolApprovalGates(value, toolCalls)).toEqual([
      { toolCallId: "call-delete", description: "Review delete_file" },
      { toolCallId: "call-delete-2", description: "Review delete_file" },
    ]);
  });

  it("reads the snake_case request a Python server sends", () => {
    const value = {
      action_requests: [{ name: "read_file", args: { path: "/b" } }],
      review_configs: [
        { action_name: "read_file", allowed_decisions: ["approve", "reject"] },
      ],
    };

    expect(getHitlToolApprovalGates(value, toolCalls)).toEqual([
      { toolCallId: "call-read", description: undefined },
    ]);
  });

  it.each([
    ["a value that is not a review request", "approval-needed"],
    [
      "a request whose arguments match no call",
      reviewOf([{ name: "delete_file", args: { path: "/z" } }]),
    ],
    [
      "a request after its call was already bound",
      reviewOf([
        { name: "delete_file", args: { path: "/c" } },
        { name: "delete_file", args: { force: true, path: "/a" } },
      ]),
    ],
    [
      "a review that does not allow reject",
      reviewOf(
        [{ name: "delete_file", args: { path: "/c" } }],
        ["approve", "edit"],
      ),
    ],
    [
      "a request with no review config",
      {
        actionRequests: [{ name: "read_file", args: { path: "/b" } }],
        reviewConfigs: [],
      },
    ],
  ])("leaves %s to the interrupt hooks", (_label, value) => {
    expect(getHitlToolApprovalGates(value, toolCalls)).toEqual([]);
  });

  it("leaves a call that shares its id with another call of the message to the interrupt hooks", () => {
    const value = reviewOf([{ name: "delete_file", args: { path: "/c" } }]);

    expect(
      getHitlToolApprovalGates(value, [
        { id: "call-delete", name: "delete_file", args: { path: "/a" } },
        { id: "call-delete", name: "delete_file", args: { path: "/c" } },
      ]),
    ).toEqual([]);
  });
});

describe("decideHitlToolApproval", () => {
  const gates = getHitlToolApprovalGates(
    reviewOf([
      { name: "delete_file", args: { force: true, path: "/a" } },
      { name: "delete_file", args: { path: "/c" } },
    ]),
    toolCalls,
  );

  it("holds a decision until every gate has one, then answers in request order", () => {
    const first = decideHitlToolApproval(gates, new Map(), {
      approvalId: "call-delete-2",
      approved: false,
      reason: "Keep /c",
    });
    expect(first.response).toBeUndefined();
    expect(projectHitlToolApprovals(gates, first.decisions)).toEqual(
      new Map([
        ["call-delete", { id: "call-delete", prompt: "Review delete_file" }],
        [
          "call-delete-2",
          {
            id: "call-delete-2",
            prompt: "Review delete_file",
            approved: false,
            reason: "Keep /c",
          },
        ],
      ]),
    );

    const second = decideHitlToolApproval(gates, first.decisions, {
      approvalId: "call-delete",
      approved: true,
    });
    expect(second.response).toEqual({
      decisions: [{ type: "approve" }, { type: "reject", message: "Keep /c" }],
    });
  });

  it.each([
    ["is not a gate", "call-read", new Map()],
    [
      "already has a decision",
      "call-delete",
      new Map([["call-delete", { approved: true }]]),
    ],
  ])("rejects an approval id that %s", (_label, approvalId, decisions) => {
    expect(() =>
      decideHitlToolApproval(gates, decisions, { approvalId, approved: true }),
    ).toThrow(`No open human-in-the-loop approval has id "${approvalId}"`);
  });
});
