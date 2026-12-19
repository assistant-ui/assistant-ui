import { expect, it } from "vitest";
import { LONG_ANSWER, pieces } from "../__tests__/model.ts";
import { proseOf } from "./prose.ts";
import { proseSession } from "./prose-session.ts";

it("streams the long answer into the same hast a full parse makes, keeping each settled block's object", async () => {
  const parse = proseSession();
  let text = "";
  let hast: Awaited<ReturnType<typeof parse>> = [];
  let first: unknown;
  for (const delta of pieces(LONG_ANSWER)) {
    text += delta;
    hast = await parse(text);
    if (first === undefined && hast.length > 2) first = hast[0];
  }
  expect(hast[0]).toBe(first);
  expect(hast).toEqual(await proseOf(LONG_ANSWER));
});
