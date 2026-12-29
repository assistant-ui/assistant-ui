// @vitest-environment node
import { expect, it } from "vitest";
import { messageFrom } from "./message.ts";

const callIn = (output: string | undefined, message: string) => {
  const { children } = messageFrom(
    {
      source: "agent",
      content: [{ type: "action", action_id: "c1" }],
      actions: [
        {
          action_id: "c1",
          name: "Bash",
          errored: true,
          error: { message },
          ...(output !== undefined && {
            output: [{ type: "text", text: output }],
          }),
        },
      ],
    },
    { id: "m1", harness: "x", isLast: true },
  );
  return children[0];
};

it("says why a call failed, unless its output begins with that", () => {
  expect(callIn("partial", "Not allowed")).toMatchObject({
    status: "failed",
    preview: "partial",
    error: "Not allowed",
  });
  expect(callIn(undefined, "Not allowed")).toMatchObject({
    status: "failed",
    error: "Not allowed",
  });
  const same = callIn("Not allowed\nat line 1", "Not allowed");
  expect(same).toMatchObject({ status: "failed" });
  expect(same).not.toHaveProperty("error");
});

it("cuts a long reason", () => {
  expect(callIn("x", "e".repeat(3_000))).toMatchObject({
    error: "e".repeat(2_000),
  });
});
