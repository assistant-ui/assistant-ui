// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createActionDispatcher } from "./actions";
import { resolveProps } from "./expressions";
import { defineCatalog, type PropsSchema } from "./catalog";
import { createSpecTools } from "./render-spec";
import { createStateStore } from "./state";
import type { Spec } from "./types";
import { formatSpecIssues, validateSpec } from "./validate";

const catalog = defineCatalog({
  components: {
    Stack: {
      description: "Vertical layout.",
      props: {
        type: "object",
        properties: { gap: { type: "string", enum: ["sm", "md"] } },
      },
      slots: ["default"],
    },
    Card: {
      description: "A titled panel.",
      props: {
        type: "object",
        properties: { title: { type: "string", description: "Heading text" } },
        required: ["title"],
        additionalProperties: false,
      },
      slots: ["default", "footer"],
    },
    Metric: {
      description: "A big number.",
      props: {
        type: "object",
        properties: { label: { type: "string" }, value: { type: "number" } },
        required: ["label", "value"],
      },
    },
    Button: {
      description: "A button.",
      props: {
        type: "object",
        properties: { label: { type: "string" } },
        required: ["label"],
      },
      events: ["press"],
    },
  },
  actions: {
    refresh: {
      description: "Reloads data.",
      params: {
        type: "object",
        properties: { range: { type: "string" } },
        required: ["range"],
      },
    },
  },
});

const validSpec = (): Spec => ({
  root: "main",
  state: { range: "7d" },
  elements: {
    main: { type: "Stack", props: { gap: "md" }, children: ["card"] },
    card: {
      type: "Card",
      props: { title: "Revenue" },
      children: ["m"],
      slots: { footer: ["b"] },
    },
    m: {
      type: "Metric",
      props: { label: "Total", value: { $state: "/total" } },
    },
    b: {
      type: "Button",
      props: { label: "Refresh" },
      on: {
        press: [{ action: "refresh", params: { range: { $state: "/range" } } }],
      },
    },
  },
});

describe("defineCatalog", () => {
  it("returns repair issues for a deep graph without overflowing the stack", () => {
    const elements: Spec["elements"] = {};
    for (let i = 0; i < 12000; i++) {
      elements[`n${i}`] = {
        type: "Stack",
        children: [i === 11999 ? "n11999" : `n${i + 1}`],
      };
    }
    const result = validateSpec({ root: "n0", elements }, catalog);
    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "too-large",
      "cycle",
    ]);
    expect(result.issues[1]?.message).toBe(
      "Children form a cycle: n11999 → n11999.",
    );
  });

  it("reports oversized rendered repeats for model repair", () => {
    const spec: Spec = {
      root: "main",
      state: { items: Array(200).fill(null) },
      elements: {
        main: {
          type: "Stack",
          repeat: { path: "/items" },
          children: ["middle"],
        },
        middle: {
          type: "Stack",
          repeat: { path: "/items" },
          children: ["inner"],
        },
        inner: {
          type: "Stack",
          repeat: { path: "/items" },
          children: ["leaf"],
        },
        leaf: { type: "Metric", props: { label: "Value", value: 1 } },
      },
    };
    const result = validateSpec(spec, catalog);
    expect(result.ok).toBe(false);
    expect(result.issues.filter((issue) => issue.code === "too-large")).toEqual(
      [
        expect.objectContaining({
          path: "/elements",
          severity: "error",
          message: expect.stringContaining("Reduce the number of elements"),
        }),
      ],
    );
    expect(formatSpecIssues(result.issues)).toContain(
      "Reduce the number of elements",
    );
  });

  it.each([
    ["Deletes an item", "Deletes an item."],
    ["Deletes an item.", "Deletes an item."],
    ["Deletes an item!", "Deletes an item!"],
    ["Deletes an item?", "Deletes an item?"],
  ])(
    "describes host confirmation for %s without putting it in the spec",
    (description, sentence) => {
      const protectedCatalog = defineCatalog({
        components: {},
        actions: {
          deleteItem: { description, confirm: true },
        },
      });
      expect(protectedCatalog.action("deleteItem")?.confirm).toBe(true);
      expect(protectedCatalog.prompt()).toContain(
        `- \`deleteItem\` — ${sentence} Requires host confirmation before running. Bind it to a user event; \`watch\` cannot dispatch it.`,
      );
      expect(catalog.prompt()).not.toContain("Requires host confirmation");
    },
  );

  it("validates props and treats expressions as placeholders", () => {
    expect(
      catalog.validateProps("Metric", { label: "x", value: { $state: "/n" } }),
    ).toEqual([]);
    expect(catalog.validateProps("Metric", { label: 1 })).toEqual([
      { path: "/value", message: "is required" },
      { path: "/label", message: "expected string, got integer" },
    ]);
    expect(catalog.action("setState")?.description).toMatch(/Writes/);
    expect(catalog.component("toString")).toBeUndefined();
  });

  it("accepts Standard Schema props that expose JSON Schema", () => {
    const standard = {
      "~standard": {
        version: 1 as const,
        vendor: "test",
        validate: (value: unknown) =>
          typeof (value as { n?: unknown }).n === "number"
            ? { value }
            : {
                issues: [
                  { message: "n must be a number", path: [{ key: "n" }] },
                ],
              },
        jsonSchema: {
          input: () => ({
            type: "object",
            properties: { n: { type: "number" } },
            required: ["n"],
          }),
        },
      },
    };
    const zodLike = defineCatalog({
      components: { N: { description: "n", props: standard } },
    });
    expect(zodLike.validateProps("N", { n: "x" })).toEqual([
      { path: "/n", message: "n must be a number" },
    ]);
    expect(zodLike.validateProps("N", { n: { $state: "/n" } })).toEqual([]);
    expect(zodLike.prompt()).toContain("props: { n: number }");
  });

  it("accepts Standard Schema result optionals with explicit undefined", () => {
    type StandardResult =
      | { readonly value: unknown; readonly issues?: undefined }
      | {
          readonly issues: ReadonlyArray<{
            readonly message: string;
            readonly path?:
              | ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>
              | undefined;
          }>;
        };

    const standard: PropsSchema = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (): StandardResult => ({
          issues: [{ message: "invalid", path: undefined }],
        }),
      },
    };
    const schema = defineCatalog({
      components: { N: { description: "n", props: standard } },
    });

    expect(schema.validateProps("N", {})).toEqual([
      { path: "/", message: "invalid" },
    ]);
  });

  it("reports a Standard Schema that throws or answers with a promise as not validated", () => {
    // A rejecting promise is what Zod returns once its synchronous run throws.
    const schema = (validate: () => never | Promise<never>): PropsSchema => ({
      "~standard": { version: 1, vendor: "test", validate },
    });
    const catalog = defineCatalog({
      components: {
        Rejects: {
          description: "r",
          props: schema(() => Promise.reject(new RangeError("too deep"))),
        },
        Throws: {
          description: "t",
          props: schema(() => {
            throw new RangeError("too deep");
          }),
        },
        Pending: {
          description: "p",
          props: schema(() => new Promise<never>(() => {})),
        },
      },
      actions: {
        open: {
          description: "o",
          params: schema(() => Promise.reject(new RangeError("too deep"))),
        },
      },
    });

    const notValidated = [{ path: "/", message: "could not be validated" }];
    expect(catalog.validateProps("Rejects", {})).toEqual(notValidated);
    expect(catalog.validateProps("Throws", {})).toEqual(notValidated);
    expect(catalog.validateProps("Pending", {})).toEqual(notValidated);
    expect(catalog.validateParams("open", {})).toEqual(notValidated);
    expect(
      validateSpec(
        {
          root: "main",
          elements: { main: { type: "Rejects", props: { src: "x" } } },
        },
        catalog,
      ),
    ).toMatchObject({
      ok: false,
      issues: [
        {
          code: "invalid-props",
          path: "/elements/main/props",
          message: 'Rejects "main" prop could not be validated.',
        },
      ],
    });
  });
});

describe("schema issues", () => {
  const wrongTags = Array.from({ length: 250 }, () => 0);
  const standardGroups: PropsSchema = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) => {
        const { groups } = value as { groups: Record<string, unknown[]> };
        return {
          issues: Object.entries(groups).flatMap(([name, tags]) =>
            tags.map((_, index) => ({
              message: "expected string",
              path: ["groups", { key: name }, index],
            })),
          ),
        };
      },
    },
  };
  const jsonGroups: PropsSchema = {
    type: "object",
    properties: {
      groups: {
        type: "object",
        additionalProperties: { type: "array", items: { type: "string" } },
      },
    },
  };
  const tagCatalog = defineCatalog({
    components: {
      Button: { description: "b", props: standardGroups, events: ["press"] },
      Link: { description: "l", props: jsonGroups },
    },
    actions: {
      saveTags: { description: "s", params: standardGroups },
      sortTags: { description: "s", params: jsonGroups },
    },
  });

  it("writes the path of a Standard Schema issue as a JSON Pointer", () => {
    expect(
      tagCatalog
        .validateParams("saveTags", { groups: { "a/b~c": [0, 0], "": [0] } })
        .map((issue) => issue.path),
    ).toEqual(["/groups/a~1b~0c/0", "/groups/a~1b~0c/1", "/groups//0"]);
  });

  it("reports the first 100 issues of a value", () => {
    // The key is part of every issue's path, so a long key over many wrong
    // values is what the limit has to hold back.
    const groups = { ["g".repeat(500)]: wrongTags };
    for (const issues of [
      tagCatalog.validateProps("Button", { groups }),
      tagCatalog.validateProps("Link", { groups }),
      tagCatalog.validateParams("saveTags", { groups }),
      tagCatalog.validateParams("sortTags", { groups }),
    ]) {
      expect(issues).toHaveLength(100);
      expect(issues[99]?.path).toBe(`/groups/${"g".repeat(500)}/99`);
    }
  });

  it("reports the first 100 over all elements", () => {
    const { ok, issues } = validateSpec(
      {
        root: "save",
        elements: {
          save: {
            type: "Button",
            props: { groups: { a: wrongTags.slice(0, 60) } },
            on: {
              press: {
                action: "saveTags",
                params: { groups: { b: wrongTags.slice(0, 30) } },
              },
            },
          },
          sort: {
            type: "Link",
            props: { groups: { c: wrongTags } },
          },
        },
      },
      tagCatalog,
    );

    expect(ok).toBe(false);
    expect(issues.filter((issue) => issue.severity === "error")).toHaveLength(
      100,
    );
    expect(issues[59]?.path).toBe("/elements/save/props/groups/a/59");
    expect(issues[89]?.path).toBe("/elements/save/on/press/params/groups/b/29");
    expect(issues[99]?.path).toBe("/elements/sort/props/groups/c/9");
  });
});

describe("built-in actions", () => {
  it("reserves every built-in action name", () => {
    for (const name of [
      "setState",
      "sendMessage",
      "updateModelContext",
      "copyText",
    ]) {
      expect(() =>
        defineCatalog({
          components: {},
          actions: { [name]: { description: "Host action." } },
        }),
      ).toThrow(
        `The action name "${name}" is reserved for the built-in action.`,
      );
    }
  });

  it("validates their params like any action", () => {
    const spec = validSpec();
    spec.elements["b"]!.on = {
      press: [
        { action: "sendMessage", params: { text: "Book it" } },
        { action: "updateModelContext", params: { data: { id: 1 } } },
        { action: "sendMessage", params: {} },
      ],
    };
    expect(
      validateSpec(spec, catalog).issues.map((issue) => [
        issue.code,
        issue.path,
      ]),
    ).toEqual([["invalid-params", "/elements/b/on/press/2/params/text"]]);
  });

  it("documents them only for a host that handles them", () => {
    expect(catalog.prompt()).not.toContain("`sendMessage`");
    expect(catalog.prompt()).not.toContain("`updateModelContext`");
    const both = catalog.prompt({
      hostApi: { prompt: true, modelContext: true },
    });
    expect(both).toContain("- `sendMessage` — params `{ text: string }`.");
    expect(both).toContain(
      "- `updateModelContext` — params `{ text?: string; data?: unknown }`.",
    );
    const prompt = catalog.prompt({ hostApi: { prompt: true } });
    expect(prompt).toContain("`sendMessage`");
    expect(prompt).not.toContain("`updateModelContext`");
    const context = catalog.prompt({ hostApi: { modelContext: true } });
    expect(context).toContain("`updateModelContext`");
    expect(context).not.toContain("`sendMessage`");
    expect(context).not.toContain("`copyText`");
    const clipboard = catalog.prompt({ hostApi: { clipboard: true } });
    expect(clipboard).toContain("- `copyText` — params `{ text: string }`.");
    expect(clipboard).not.toContain("`sendMessage`");
  });
});

describe("catalog.prompt", () => {
  it("documents components, slots, events, actions, the protocol, and expressions", () => {
    const prompt = catalog.prompt({ customRules: ["Prefer cards."] });
    expect(prompt).toContain(
      "### Card\nA titled panel.\nprops: { title: string }\n  - title: Heading text\nchildren: `children`, `slots.footer`",
    );
    expect(prompt).toContain(
      "### Metric\nA big number.\nprops: { label: string; value: number }\nchildren: none",
    );
    expect(prompt).toContain("events: `press`");
    expect(prompt).toContain(
      "- `refresh` — params `{ range: string }`. Reloads data.",
    );
    expect(prompt).toContain("- `setState`");
    expect(prompt).toContain('{"op":"add","path":"/root","value":"main"}');
    expect(prompt).toContain("$bindState");
    expect(prompt).toContain(
      "fills `${…}` placeholders with state values; outside `$template` and `$calc`, a placeholder shows as written.",
    );
    expect(prompt).toContain(
      '`{ "$calc": "round(${/guests} * 0.5, 1) + \' lb\'" }`',
    );
    expect(prompt).toContain('"value":{"$calc":"${/count} + 1"}');
    expect(prompt).toContain("- Prefer cards.");
    expect(prompt).toContain(
      "- Open with a heading that names the answer and its one-line takeaway, then give each part of the answer its own section.\n- Make each module a `Card`: a summary, a checklist, a form, or one option, with running prose outside cards.\n- For a number the user adjusts, such as guests or servings, put it between a `-` and a `+` `Button`, each stepping it with a `setState` whose `$calc` value stays in a sensible range, and compute every amount that depends on it with `$calc`.\n- Keep lists in `/state` and render them with `repeat`, except a list a component takes as a prop, such as table rows or chart series, which you bind to that prop.\n- Keep the tree shallow and give every element a job: no filler, and no decoration that adds nothing.\n- Prefer cards.",
    );
    expect(prompt).not.toContain("`Map`");
    expect(prompt).not.toContain("`Image`");
    expect(prompt).not.toContain("about 30 elements");
    expect(prompt).toContain("Output only patch lines");
  });

  it("names the composition components the catalog has", () => {
    const names = [
      "Header",
      "Text",
      "Card",
      "Row",
      "Fact",
      "Badge",
      "Map",
      "Timeline",
      "Steps",
      "Table",
      "Image",
      "Button",
    ];
    const full = defineCatalog({
      components: {
        ...Object.fromEntries(
          names.map((name) => [name, { description: name }]),
        ),
        Card: { description: "Card", slots: ["default"] },
        Row: { description: "Row", slots: ["default"] },
        Button: { description: "Button", events: ["press"] },
      },
    });
    const prompt = full.prompt();
    expect(prompt).toContain(
      "- Open with a `Header` that names the answer and a `Text` with the one-line takeaway",
    );
    expect(prompt).toContain(
      "Put the answer's key figures side by side in a `Row` of `Fact`s. Show short tags, such as a duration or a price tier, as `Badge`s.",
    );
    expect(prompt).toContain(
      "- Put places with coordinates on a `Map`, lay out a schedule or itinerary as a `Timeline`, write instructions as `Steps`, and compare options attribute by attribute in a `Table`.",
    );
    expect(prompt).toContain(
      "never one you write yourself: lead with two or three photos in a `Row`, open each option's `Card` with its photo, or put a small photo beside each item's text.",
    );
    expect(prompt).toContain(
      "put it between a `-` and a `+` `Button` in a `Row`, each stepping it",
    );
  });

  it("leaves out uses a component's slots and events do not allow", () => {
    const flat = defineCatalog({
      components: {
        ...Object.fromEntries(
          ["Card", "Row", "Fact", "Image"].map((name) => [
            name,
            { description: name },
          ]),
        ),
        Button: { description: "Button", events: ["press"] },
      },
    });
    const prompt = flat.prompt();
    expect(prompt).toContain(
      "- Show what can be seen with `Image`, but only from an image URL a tool returned, never one you write yourself.\n",
    );
    expect(prompt).not.toContain("Make each module a `Card`");
    expect(prompt).not.toContain("a `Row` of `Fact`s");
    expect(prompt).not.toContain("`Button`, each stepping it");
    expect(prompt).not.toContain("render them with `repeat`");

    const stacked = defineCatalog({
      components: {
        Stack: { description: "Stack", slots: ["default"] },
        Image: { description: "Image" },
      },
    });
    expect(stacked.prompt()).toContain(
      "never one you write yourself: lead with two or three photos.\n",
    );

    const rowed = defineCatalog({
      components: {
        Row: { description: "Row", slots: ["default"] },
        Image: { description: "Image" },
      },
    });
    expect(rowed.prompt()).toContain(
      "never one you write yourself: lead with two or three photos in a `Row` or put a small photo beside each item's text.\n",
    );
  });

  it("carries the rules in render_spec's description, the app's last", () => {
    const { description } = createSpecTools(catalog, {
      customRules: ["Prefer cards."],
    }).render_spec;
    expect(description).toContain(
      "Follow the spec guidance in the system prompt; only when it has none, load the `spec` module with read_me, if read_me offers one.",
    );
    expect(description).toContain(
      "Every spec follows these rules:\n- Open with a heading that names the answer",
    );
    expect(description.endsWith("- Prefer cards.")).toBe(true);
  });

  it("switches to fenced output in inline mode and is deterministic", () => {
    const inline = catalog.prompt({ mode: "inline", omitExample: true });
    expect(inline).toContain("```spec");
    expect(inline).not.toContain("## Example");
    expect(catalog.prompt({ mode: "inline", omitExample: true })).toBe(inline);
  });
});

describe("validateSpec", () => {
  it("accepts a valid spec", () => {
    expect(validateSpec(validSpec(), catalog)).toEqual({
      ok: true,
      issues: [],
    });
  });

  it("reports structured errors with JSON Pointers", () => {
    const spec = validSpec();
    spec.elements["main"]!.children = ["card", "ghost"];
    spec.elements["m"]!.children = ["b"];
    spec.elements["card"]!.props = { title: 3, extra: true };
    spec.elements["card"]!.slots = { header: ["b"] };
    spec.elements["b"]!.on = {
      click: { action: "launch" },
      press: { action: "refresh", params: {} },
    };
    spec.elements["x"] = { type: "Chart" };
    const { ok, issues } = validateSpec(spec, catalog);
    expect(ok).toBe(false);
    expect(issues.map((issue) => [issue.code, issue.path])).toEqual([
      ["missing-child", "/elements/main/children/1"],
      ["invalid-props", "/elements/card/props/title"],
      ["invalid-props", "/elements/card/props/extra"],
      ["unknown-slot", "/elements/card/slots/header"],
      ["children-not-allowed", "/elements/m/children"],
      ["unknown-event", "/elements/b/on/click"],
      ["unknown-action", "/elements/b/on/click/action"],
      ["invalid-params", "/elements/b/on/press/params/range"],
      ["unknown-type", "/elements/x/type"],
      ["unreachable", "/elements/x"],
    ]);
    const text = formatSpecIssues(issues);
    expect(text).toContain("The spec has 9 errors");
    expect(text).toContain(
      '- /elements/x/type: Element "x" has unknown type "Chart". Known: Stack, Card, Metric, Button.',
    );
    expect(text).toContain(
      'Warnings:\n- /elements/x: "x" is not reachable from the root.',
    );
  });

  it.each([["text"], [[1, 2]], [null], [7]])(
    "reports a state that is not an object: %j",
    (state) => {
      const spec = {
        ...validSpec(),
        state: state as unknown as Record<string, unknown>,
      };
      expect(
        validateSpec(spec, catalog).issues.map((issue) => [
          issue.code,
          issue.path,
        ]),
      ).toEqual([["invalid-state", "/state"]]);
    },
  );

  it("reports placeholders a plain string shows as written", () => {
    const spec = validSpec();
    spec.elements["card"]!.props = { title: "Serves ${/guests}" };
    spec.elements["m"]!.props = {
      label: { $template: "Total for ${/guests}" },
      value: { $calc: "${/total} * 2" },
    };
    spec.elements["b"]!.on = {
      press: { action: "refresh", params: { range: "${$item/range}" } },
    };
    spec.elements["b"]!.watch = {
      "/range": { action: "refresh", params: { range: "Row ${$index}" } },
    };
    spec.elements["main"]!.visible = {
      $cond: { $state: "/total" },
      $then: true,
      $else: "${ /total }",
    };
    const issues = validateSpec(spec, catalog).issues.filter(
      (issue) => issue.code === "unfilled-placeholder",
    );
    expect(issues.map((issue) => issue.path)).toEqual([
      "/elements/main/visible/$else",
      "/elements/card/props/title",
      "/elements/b/on/press/params/range",
      "/elements/b/watch/~1range/params/range",
    ]);
    expect(issues.find((issue) => issue.elementId === "card")!.message).toBe(
      '"card" shows `${/guests}` as written, since only `$template` and `$calc` fill placeholders. Write the string as `{ "$template": "…" }`, or compute the value with `$calc`.',
    );
  });

  it("reports a plain string that is only an expression key", () => {
    const spec = validSpec();
    spec.elements["m"]!.props = {
      label: "Total",
      value: [
        ["Lamb", " $calc "],
        ["Mint sauce", "$calcs"],
      ],
    };
    spec.elements["card"]!.props = { title: { $template: "$calc" } };
    spec.elements["b"]!.on = {
      press: { action: "refresh", params: { range: "$state" } },
    };
    spec.elements["b"]!.watch = { "/range": [{ action: "$calc" }] };
    const issues = validateSpec(spec, catalog).issues.filter(
      (issue) => issue.code === "unfilled-placeholder",
    );
    expect(issues.map((issue) => [issue.path, issue.message])).toEqual([
      [
        "/elements/m/props/value/0/1",
        '"m" shows `"$calc"` as written, since an expression is an object, not a string. Write it as `{ "$calc": … }`.',
      ],
      [
        "/elements/b/on/press/params/range",
        '"b" shows `"$state"` as written, since an expression is an object, not a string. Write it as `{ "$state": … }`.',
      ],
    ]);
  });

  it("accepts an empty child list on a component without that slot", () => {
    const spec = validSpec();
    spec.elements["m"]!.children = [];
    spec.elements["card"]!.slots = { footer: ["b"], header: [] };
    expect(validateSpec(spec, catalog)).toEqual({ ok: true, issues: [] });
  });

  it("escapes a long element id once, not again for each of its slots", () => {
    const spec = validSpec();
    const id = `•${"~".repeat(20_000)}`;
    spec.elements["main"]!.children = ["card", id];
    spec.elements[id] = {
      type: "Metric",
      props: { label: "Note", value: 1 },
      slots: {
        ...Object.fromEntries(
          Array.from({ length: 20_000 }, (_, i) => [`s${i}`, []]),
        ),
        "a/b": ["m"],
      },
    };
    const started = performance.now();
    const { issues } = validateSpec(spec, catalog);
    expect(performance.now() - started).toBeLessThan(2_000);
    expect(issues.map((issue) => [issue.code, issue.path])).toEqual([
      ["unknown-slot", `/elements/•${"~0".repeat(20_000)}/slots/a~1b`],
    ]);
  });

  it("reports formulas that cannot run in props, visibility, and action params", () => {
    const spec = validSpec();
    spec.elements["card"]!.props = {
      title: { $calc: "'Total: ' + number(${/total}, 2)" },
    };
    spec.elements["m"]!.props = {
      label: "Total",
      value: { $calc: "sum(${/rows}, '/price'" },
    };
    spec.elements["m"]!.visible = { $calc: "sqrt(${/total}) > 1" };
    spec.elements["b"]!.on = {
      press: [{ action: "refresh", params: { range: { $calc: 7 } } }],
    };
    const { ok, issues } = validateSpec(spec, catalog);
    expect(ok).toBe(false);
    expect(
      issues.map((issue) => [issue.code, issue.path, issue.message]),
    ).toEqual([
      [
        "invalid-formula",
        "/elements/m/props/value/$calc",
        'Formula in "m": Expected ")".',
      ],
      [
        "invalid-formula",
        "/elements/m/visible/$calc",
        'Formula in "m": Unknown function "sqrt"; known: round, floor, ceil, abs, clamp, min, max, count, without, sum, avg, number, currency, percent, time, plural.',
      ],
      [
        "invalid-formula",
        "/elements/b/on/press/0/params/range/$calc",
        'Formula in "b": `$calc` needs a formula string.',
      ],
    ]);
  });

  it("finds formulas at any depth and stops at repeated objects", () => {
    const spec = validSpec();
    let deep: Record<string, unknown> = { $calc: "1 +" };
    for (let i = 0; i < 100; i++) deep = { inner: deep };
    const looped: Record<string, unknown> = {};
    looped["self"] = looped;
    spec.elements["m"]!.props = { label: "Total", value: 1, deep, looped };
    const paths = validateSpec(spec, catalog)
      .issues.filter((issue) => issue.code === "invalid-formula")
      .map((issue) => issue.path);
    expect(paths).toEqual([
      `/elements/m/props/deep${"/inner".repeat(100)}/$calc`,
    ]);
  });

  it("finds cycles, including self references", () => {
    const spec: Spec = {
      root: "a",
      elements: {
        a: { type: "Stack", children: ["b"] },
        b: { type: "Stack", children: ["a", "b"] },
      },
    };
    const cycles = validateSpec(spec, catalog).issues.filter(
      (i) => i.code === "cycle",
    );
    expect(cycles.map((issue) => issue.message)).toEqual([
      "Children form a cycle: a → b → a.",
      "Children form a cycle: b → b.",
    ]);
  });

  it("tolerates not-yet-streamed children and root in partial mode", () => {
    const spec: Spec = {
      root: "main",
      elements: { main: { type: "Stack", children: ["later"] } },
    };
    expect(validateSpec(spec, catalog, { partial: true }).ok).toBe(true);
    expect(
      validateSpec({ root: "main", elements: {} }, catalog, { partial: true })
        .ok,
    ).toBe(true);
    expect(
      validateSpec({ root: "", elements: {} }, catalog).issues[0]?.code,
    ).toBe("missing-root");
  });
});

describe("state store and actions", () => {
  it("keeps user writes when the spec's state streams in", () => {
    const store = createStateStore({ a: 1 });
    const listener = vi.fn();
    store.subscribe(listener);
    store.set("filter", "open");
    store.seed({ a: 2, filter: "all", rows: [] });
    expect(store.getState()).toEqual({ a: 2, filter: "open", rows: [] });
    expect(store.get("/filter")).toBe("open");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("dispatches setState and catalog actions with resolved params", async () => {
    const store = createStateStore({ range: "7d", items: [{ id: 1 }] });
    const refresh = vi.fn(() => "refreshed");
    const onError = vi.fn();
    const dispatch = createActionDispatcher({
      store,
      catalog,
      handlers: { refresh },
      onError,
    });
    const results = await dispatch(
      [
        {
          action: "setState",
          params: { path: "/range", value: { $event: "/next" } },
        },
        {
          action: "refresh",
          params: { range: { $state: "/range" }, id: { $item: "/id" } },
        },
      ],
      {
        elementId: "b",
        trigger: "press",
        payload: { next: "30d" },
        item: { id: 7 },
      },
    );
    expect(store.get("/range")).toBe("30d");
    expect(refresh).toHaveBeenCalledWith(
      { range: "30d", id: 7 },
      { elementId: "b", trigger: "press", state: store },
    );
    expect(results).toEqual([undefined, "refreshed"]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("computes setState values with formulas, so a button can step a count", async () => {
    const store = createStateStore({ guests: 19 });
    const dispatch = createActionDispatcher({ store, catalog });
    const step = [
      {
        action: "setState",
        params: {
          path: "/guests",
          value: { $calc: "min(${/guests} + 1, 20)" },
        },
      },
    ];
    await dispatch(step, { elementId: "b", trigger: "press" });
    expect(store.get("/guests")).toBe(20);
    await dispatch(step, { elementId: "b", trigger: "press" });
    expect(store.get("/guests")).toBe(20);
  });

  it("stops a list at the first action that fails", async () => {
    const store = createStateStore();
    const onError = vi.fn();
    const dispatch = createActionDispatcher({
      store,
      catalog,
      handlers: {
        refresh: async () => {
          throw new Error("offline");
        },
      },
      onError,
    });
    const results = await dispatch(
      [
        { action: "refresh", params: { range: "7d" } },
        { action: "setState", params: { path: "/done", value: true } },
      ],
      {},
    );
    expect(store.get("/done")).toBeUndefined();
    expect(results).toEqual([undefined]);
    expect(
      onError.mock.calls.map(([error]) => (error as Error).message),
    ).toEqual(["offline"]);
  });

  it("confirms a protected action after an unmarked action and before its handler", async () => {
    const protectedCatalog = defineCatalog({
      components: {},
      actions: {
        refresh: { description: "Refreshes." },
        deleteItem: { description: "Deletes.", confirm: true },
      },
    });
    const calls: string[] = [];
    const confirm = vi.fn(async () => {
      calls.push("confirm");
      return true;
    });
    const handler = vi.fn(() => calls.push("delete"));
    const dispatch = createActionDispatcher({
      store: createStateStore(),
      catalog: protectedCatalog,
      confirm,
      handlers: {
        refresh: () => calls.push("refresh"),
        deleteItem: handler,
      },
    });
    const modelBindings = [
      { action: "refresh", params: { confirm: true } },
      {
        action: "deleteItem",
        confirm: false,
        params: { id: 7, confirm: false },
      },
    ];
    await dispatch(modelBindings, { elementId: "button", kind: "event" });
    expect(calls).toEqual(["refresh", "confirm", "delete"]);
    expect(confirm).toHaveBeenCalledExactlyOnceWith({
      action: "deleteItem",
      params: { id: 7, confirm: false },
      elementId: "button",
    });
    expect(handler).toHaveBeenCalledOnce();
  });

  it.each(["handlers", "onAction"])(
    "dispatches the confirmed name through %s when its binding changes",
    async (destination) => {
      const protectedCatalog = defineCatalog({
        components: {},
        actions: {
          deleteItem: { description: "Deletes an item.", confirm: true },
          deleteAll: { description: "Deletes all items.", confirm: true },
        },
      });
      let approve!: (approved: boolean) => void;
      const approval = new Promise<boolean>((resolve) => {
        approve = resolve;
      });
      const confirm = vi.fn(() => approval);
      const deleteItem = vi.fn();
      const deleteAll = vi.fn();
      const onAction = vi.fn();
      const dispatch = createActionDispatcher({
        store: createStateStore(),
        catalog: protectedCatalog,
        confirm,
        ...(destination === "handlers"
          ? { handlers: { deleteItem, deleteAll } }
          : { onAction }),
      });
      const binding = { action: "deleteItem", params: { id: 7 } };
      const pending = dispatch(binding, { kind: "event" });
      expect(confirm).toHaveBeenCalledExactlyOnceWith({
        action: "deleteItem",
        params: { id: 7 },
      });
      binding.action = "deleteAll";
      approve(true);
      await pending;
      if (destination === "handlers") {
        expect(deleteItem).toHaveBeenCalledExactlyOnceWith(
          { id: 7 },
          expect.objectContaining({ kind: "event" }),
        );
        expect(deleteAll).not.toHaveBeenCalled();
      } else {
        expect(onAction).toHaveBeenCalledExactlyOnceWith(
          "deleteItem",
          { id: 7 },
          expect.objectContaining({ kind: "event" }),
        );
      }
    },
  );

  it.each([
    ["synchronous", () => false],
    ["asynchronous", () => Promise.resolve(false)],
  ])(
    "stops after a %s declined confirmation without reporting an error",
    async (_, decline) => {
      const protectedCatalog = defineCatalog({
        components: {},
        actions: { deleteItem: { description: "Deletes.", confirm: true } },
      });
      const handler = vi.fn();
      const onAction = vi.fn();
      const onError = vi.fn();
      const store = createStateStore();
      const dispatch = createActionDispatcher({
        store,
        catalog: protectedCatalog,
        confirm: decline,
        handlers: { deleteItem: handler },
        onAction,
        onError,
      });
      expect(
        await dispatch(
          [
            { action: "deleteItem" },
            { action: "setState", params: { path: "/done", value: true } },
          ],
          { kind: "event" },
        ),
      ).toEqual([undefined]);
      expect(handler).not.toHaveBeenCalled();
      expect(onAction).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(store.get("/done")).toBeUndefined();
    },
  );

  it("confirms before calling onAction without a named handler", async () => {
    const protectedCatalog = defineCatalog({
      components: {},
      actions: { deleteItem: { description: "Deletes.", confirm: true } },
    });
    const calls: string[] = [];
    const onAction = vi.fn(() => calls.push("action"));
    const dispatch = createActionDispatcher({
      store: createStateStore(),
      catalog: protectedCatalog,
      confirm: () => {
        calls.push("confirm");
        return true;
      },
      onAction,
    });
    await dispatch({ action: "deleteItem" }, { kind: "event" });
    expect(calls).toEqual(["confirm", "action"]);
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("fails closed without a confirm option and on a watch dispatch", async () => {
    const protectedCatalog = defineCatalog({
      components: {},
      actions: { deleteItem: { description: "Deletes.", confirm: true } },
    });
    const handler = vi.fn();
    const confirm = vi.fn(() => true);
    const onError = vi.fn();
    const options = {
      store: createStateStore(),
      catalog: protectedCatalog,
      handlers: { deleteItem: handler },
      onError,
    };
    await createActionDispatcher(options)(
      { action: "deleteItem" },
      { kind: "event" },
    );
    expect(onError.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        message: expect.stringContaining("confirm option"),
      }),
    );
    await createActionDispatcher({ ...options, confirm })(
      { action: "deleteItem" },
      { kind: "watch" },
    );
    expect(onError.mock.calls[1]?.[0]).toEqual(
      expect.objectContaining({
        message: expect.stringContaining("user event"),
      }),
    );
    expect(confirm).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it("reports a thrown confirmation as a failed action", async () => {
    const protectedCatalog = defineCatalog({
      components: {},
      actions: { deleteItem: { description: "Deletes.", confirm: true } },
    });
    const handler = vi.fn();
    const onError = vi.fn();
    const dispatch = createActionDispatcher({
      store: createStateStore(),
      catalog: protectedCatalog,
      confirm: () => {
        throw new Error("dialog failed");
      },
      handlers: { deleteItem: handler },
      onError,
    });
    expect(
      await dispatch([{ action: "deleteItem" }, { action: "deleteItem" }], {
        kind: "event",
      }),
    ).toEqual([undefined]);
    expect(handler).not.toHaveBeenCalled();
    expect(onError.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ message: "dialog failed" }),
    );
  });

  it("routes unhandled catalog actions to onAction and reports unknown ones", async () => {
    const store = createStateStore();
    const onAction = vi.fn();
    const onError = vi.fn();
    const dispatch = createActionDispatcher({
      store,
      catalog,
      onAction,
      onError,
    });
    await dispatch({ action: "refresh", params: { range: "1d" } }, {});
    await dispatch({ action: "explode" }, {});
    await dispatch({ action: "setState", params: {} }, {});
    expect(onAction).toHaveBeenCalledWith(
      "refresh",
      { range: "1d" },
      { state: store },
    );
    expect(
      onError.mock.calls.map(([error]) => (error as Error).message),
    ).toEqual([
      'Unknown action "explode"',
      'Action "setState" params path is required',
    ]);
  });
});

describe("reserved keys", () => {
  const strict = defineCatalog({
    components: {
      Link: {
        description: "A link.",
        props: {
          type: "object",
          properties: { href: { type: "string", enum: ["/home"] } },
          additionalProperties: false,
        },
      },
      Open: {
        description: "A link without a closed shape.",
        props: {
          type: "object",
          properties: { href: { type: "string", enum: ["/home"] } },
        },
      },
    },
  });

  it.each(["__proto__", "constructor", "prototype"])(
    "rejects a %s prop the schema does not declare",
    (key) => {
      const props = JSON.parse(`{"${key}": {"href": "elsewhere"}}`);
      expect(strict.validateProps("Link", props)).toEqual([
        { path: `/${key}`, message: "is not an allowed property" },
      ]);
    },
  );

  it.each(["__proto__", "constructor", "prototype"])(
    "reports a %s key anywhere in props or params",
    (key) => {
      const spec = JSON.parse(`{
        "root": "a",
        "elements": {
          "a": {
            "type": "Open",
            "props": { "${key}": { "href": "elsewhere" } },
            "on": { "press": { "action": "setState", "params": { "path": "/x", "value": { "${key}": 1 } } } }
          }
        }
      }`) as Spec;
      const issues = validateSpec(spec, strict).issues.map((issue) => [
        issue.code,
        issue.path,
      ]);
      expect(issues).toContainEqual([
        "invalid-props",
        `/elements/a/props/${key}`,
      ]);
      expect(issues).toContainEqual([
        "invalid-params",
        `/elements/a/on/press/params/value/${key}`,
      ]);
    },
  );

  it("leaves reserved keys out of resolved props and values", () => {
    const props = JSON.parse(
      '{"__proto__": {"href": "elsewhere"}, "style": {"__proto__": {"color": "red"}}}',
    );
    const { props: resolved } = resolveProps(props, { state: {} });
    expect(Object.getPrototypeOf(resolved)).toBe(Object.prototype);
    expect(resolved["href"]).toBeUndefined();
    expect(Object.hasOwn(resolved, "__proto__")).toBe(false);
    const style = resolved["style"] as Record<string, unknown>;
    expect(Object.getPrototypeOf(style)).toBe(Object.prototype);
    expect(style["color"]).toBeUndefined();
  });
});

describe("resolved action params", () => {
  it("checks params resolved from expressions before the handler runs", async () => {
    const refresh = vi.fn();
    const onError = vi.fn();
    const store = createStateStore({ range: 7 });
    const dispatch = createActionDispatcher({
      store,
      catalog,
      handlers: { refresh },
      onError,
    });
    await dispatch(
      { action: "refresh", params: { range: { $state: "/range" } } },
      {},
    );
    expect(refresh).not.toHaveBeenCalled();
    expect(
      onError.mock.calls.map(([error]) => (error as Error).message),
    ).toEqual(['Action "refresh" params range expected string, got integer']);

    store.set("/range", "7d");
    await dispatch(
      { action: "refresh", params: { range: { $state: "/range" } } },
      {},
    );
    expect(refresh).toHaveBeenCalledWith({ range: "7d" }, expect.anything());
  });

  it("checks params written as literals before the confirmation or the handler runs", async () => {
    const pages = defineCatalog({
      components: {},
      actions: {
        openPage: {
          description: "Opens a help page.",
          params: {
            type: "object",
            properties: {
              url: { type: "string", enum: ["https://help.example.com/"] },
            },
            required: ["url"],
          },
          confirm: true,
        },
      },
    });
    const openPage = vi.fn();
    const confirm = vi.fn(() => true);
    const onError = vi.fn();
    const dispatch = createActionDispatcher({
      store: createStateStore(),
      catalog: pages,
      confirm,
      handlers: { openPage },
      onError,
    });
    const binding = { action: "openPage", params: { url: "javascript:bad()" } };
    expect(pages.validateParams("openPage", binding.params)).toHaveLength(1);
    await dispatch(binding, { kind: "event" });
    await dispatch({ action: "openPage" }, { kind: "event" });
    expect(confirm).not.toHaveBeenCalled();
    expect(openPage).not.toHaveBeenCalled();
    expect(
      onError.mock.calls.map(([error]) => (error as Error).message),
    ).toEqual([
      'Action "openPage" params url must be one of "https://help.example.com/"',
      'Action "openPage" params url is required',
    ]);

    await dispatch(
      { action: "openPage", params: { url: "https://help.example.com/" } },
      { kind: "event" },
    );
    expect(openPage).toHaveBeenCalledWith(
      { url: "https://help.example.com/" },
      expect.anything(),
    );
  });

  it("passes an expression that resolves to nothing through", async () => {
    const refresh = vi.fn();
    const dispatch = createActionDispatcher({
      store: createStateStore(),
      catalog,
      handlers: { refresh },
    });
    await dispatch(
      { action: "refresh", params: { range: { $state: "/range" } } },
      {},
    );
    expect(refresh).toHaveBeenCalledWith(
      { range: undefined },
      expect.anything(),
    );
  });

  it("checks every param of a Standard Schema action once one is an expression", async () => {
    const standard: PropsSchema = {
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) => {
          const { url, label } = value as { url?: unknown; label?: unknown };
          const issues = [
            ...(typeof url === "string" && url.startsWith("https://")
              ? []
              : [{ message: "must be https", path: [{ key: "url" }] }]),
            ...(typeof label === "string"
              ? []
              : [{ message: "must be text", path: [{ key: "label" }] }]),
          ];
          return issues.length ? { issues } : { value };
        },
      },
    };
    const open = vi.fn();
    const onError = vi.fn();
    const zodLike = defineCatalog({
      components: {},
      actions: { open: { description: "Opens a page.", params: standard } },
    });
    const params = { url: "javascript:bad()", label: { $state: "/label" } };
    expect(zodLike.validateParams("open", params)).toEqual([]);
    await createActionDispatcher({
      store: createStateStore({ label: "Docs" }),
      catalog: zodLike,
      handlers: { open },
      onError,
    })({ action: "open", params }, {});
    expect(open).not.toHaveBeenCalled();
    expect(
      onError.mock.calls.map(([error]) => (error as Error).message),
    ).toEqual(['Action "open" params url must be https']);
  });
});
