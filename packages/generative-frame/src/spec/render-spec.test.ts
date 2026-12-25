// @vitest-environment node
import { expect, it } from "vitest";
import { defineCatalog } from "./catalog";
import { createSpecTools } from "./render-spec";
import type { Spec } from "./types";

it("returns repair feedback for invalid root patches and keeps the previous spec patchable", async () => {
  const specs = new Map<string, { spec: Spec; version: number }>();
  const { render_spec } = createSpecTools(
    defineCatalog({ components: { Text: { description: "Text" } } }),
    { specs },
  );
  const initial: Spec = {
    root: "text",
    elements: { text: { type: "Text", props: { text: "original" } } },
  };
  await render_spec.execute({ title: "panel", spec: initial });
  const saved = specs.get("panel")!.spec;
  const result = await render_spec.execute({
    title: "panel",
    patches: JSON.stringify({ op: "replace", path: "", value: null }),
  });
  expect(result).toMatchObject({
    ok: false,
    elementCount: 1,
    issues: [{ code: "invalid-patch" }],
  });
  expect(result.feedback).toContain("Patch line 1 was skipped");
  expect(specs.get("panel")!.spec).toBe(saved);
  await expect(
    render_spec.execute({
      title: "panel",
      patches:
        '{"op":"replace","path":"/elements/text/props/text","value":"repaired"}',
    }),
  ).resolves.toMatchObject({ ok: true });
  expect(specs.get("panel")!.spec.elements["text"]?.props?.["text"]).toBe(
    "repaired",
  );
});

it("reports a null root on the first call without throwing", async () => {
  const { render_spec } = createSpecTools(defineCatalog({ components: {} }));
  await expect(
    render_spec.execute({
      title: "panel",
      patches: '{"op":"replace","path":"","value":null}',
    }),
  ).resolves.toMatchObject({ ok: false, elementCount: 0 });
});

it("returns repair feedback for a complete spec whose state is not an object", async () => {
  const { render_spec } = createSpecTools(
    defineCatalog({ components: { Text: { description: "Text" } } }),
  );
  const result = await render_spec.execute({
    title: "panel",
    spec: {
      root: "text",
      elements: { text: { type: "Text" } },
      state: "nope" as unknown as Record<string, unknown>,
    },
  });
  expect(result).toMatchObject({
    ok: false,
    issues: [{ code: "invalid-state", path: "/state" }],
  });
  expect(result.feedback).toContain("/state");
});

it.each([
  { id: "x".repeat(5_000), shown: "x".repeat(300) },
  { id: `${"x".repeat(299)}😀tail`, shown: "x".repeat(299) },
])(
  "limits reports to 20 issues without splitting a code point at the text cap",
  async ({ id, shown }) => {
    const { render_spec } = createSpecTools(
      defineCatalog({ components: { Text: { description: "Text" } } }),
    );
    const result = await render_spec.execute({
      title: "panel",
      patches: JSON.stringify({
        op: "add",
        path: `/elements/${id}`,
        value: { type: "Text", props: { text: Array(600).fill("$item") } },
      }),
    });
    expect(result.ok).toBe(false);
    expect(result.issues).toHaveLength(20);
    for (const issue of result.issues) {
      expect(issue.path.length).toBeLessThanOrEqual(301);
      expect(issue.message.length).toBeLessThanOrEqual(301);
      expect(issue.elementId?.length ?? 0).toBeLessThanOrEqual(301);
    }
    expect(result.issues.at(-1)).toMatchObject({
      code: "unfilled-placeholder",
      elementId: `${shown}…`,
    });
    expect(result.feedback).toContain("more issues than the 20 shown");
    expect(result.feedback.length).toBeLessThan(20 * 700);
    const again = await render_spec.execute({ title: "panel" });
    expect(again.issues).toHaveLength(20);
    expect(again.feedback.length).toBeLessThan(20 * 700);
  },
);

it("keeps the errors when it leaves issues out", async () => {
  const { render_spec } = createSpecTools(
    defineCatalog({
      components: { Box: { description: "Box", slots: ["default"] } },
    }),
  );
  const unreachable = Object.fromEntries(
    Array.from({ length: 30 }, (_, index) => [`box${index}`, { type: "Box" }]),
  );
  const result = await render_spec.execute({
    title: "panel",
    spec: {
      root: "root",
      elements: {
        root: { type: "Box" },
        ...unreachable,
        loop: { type: "Box", children: ["loop"] },
      },
    },
  });
  expect(result.ok).toBe(false);
  expect(result.issues).toHaveLength(20);
  expect(result.issues[0]).toMatchObject({ code: "cycle", severity: "error" });
  expect(result.issues.slice(1).map((issue) => issue.severity)).toEqual(
    Array(19).fill("warning"),
  );
  expect(result.feedback).toContain("Children form a cycle: loop → loop.");
});
