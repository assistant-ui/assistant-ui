// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { applyWidgetEdits } from "./edits";
import { createWidgetRegistry } from "./registry";
import { defineCatalog } from "../spec/catalog";
import { createSpecTools, specGuidanceModule } from "../spec/render-spec";
import { getToolDeclarations, toAISDKTools } from "./define";
import { buildWidgetInstructions, createWidgetTools } from "./tools";

const CODE = `<h3>Revenue</h3><p class="note">Q1</p><p class="note">Q2</p>`;

describe("applyWidgetEdits", () => {
  it("applies exact replacements in order", () => {
    const result = applyWidgetEdits(CODE, [
      { old_string: "<h3>Revenue</h3>", new_string: "<h3>Revenue (USD)</h3>" },
      { old_string: "(USD)", new_string: "($M)" },
    ]);
    expect(result).toEqual({
      ok: true,
      code: CODE.replace("Revenue", "Revenue ($M)"),
    });
  });

  it("fails when old_string is missing, without applying earlier edits", () => {
    const result = applyWidgetEdits(CODE, [
      { old_string: "Revenue", new_string: "Sales" },
      { old_string: "<h2>", new_string: "<h1>" },
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.index).toBe(1);
    expect(result.error).toMatch(
      /edits\[1\]\.old_string was not found: "<h2>"/,
    );
  });

  it("keeps a missing edit preview on a code point boundary", () => {
    const prefix = "x".repeat(79);
    const result = applyWidgetEdits(CODE, [
      { old_string: `${prefix}😀tail`, new_string: "Q3" },
    ]);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining(`"${prefix}…"`),
    });
  });

  it("fails when old_string is ambiguous", () => {
    const result = applyWidgetEdits(CODE, [
      { old_string: '<p class="note">', new_string: "<p>" },
    ]);
    expect(result).toMatchObject({ ok: false, index: 0 });
    if (!result.ok) expect(result.error).toMatch(/more than once/);
  });

  it("rejects empty and no-op edits", () => {
    expect(applyWidgetEdits(CODE, [])).toMatchObject({ ok: false });
    expect(
      applyWidgetEdits(CODE, [{ old_string: "", new_string: "x" }]),
    ).toMatchObject({ ok: false });
    expect(
      applyWidgetEdits(CODE, [{ old_string: "Q1", new_string: "Q1" }]),
    ).toMatchObject({ ok: false });
  });

  it("rejects an edit that is not a pair of strings, without throwing", () => {
    for (const edit of [
      null,
      "Q1",
      {},
      { old_string: "Q1" },
      { old_string: 1, new_string: "x" },
      { old_string: { length: 100 }, new_string: "x" },
      { old_string: "Q1", new_string: { a: 1 } },
    ]) {
      const result = applyWidgetEdits(CODE, [
        { old_string: "Revenue", new_string: "Sales" },
        edit as never,
      ]);
      expect(result).toMatchObject({ ok: false, index: 1 });
      if (!result.ok) expect(result.error).toMatch(/^edits\[1\] must be/);
    }
  });
});

describe("createWidgetRegistry", () => {
  it("versions records by title and notifies subscribers", () => {
    const registry = createWidgetRegistry();
    const listener = vi.fn();
    const unsubscribe = registry.subscribe(listener);
    expect(registry.set("a", "1").version).toBe(1);
    expect(registry.set("a", "2").version).toBe(2);
    expect(registry.get("a")).toEqual({ title: "a", code: "2", version: 2 });
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    registry.set("b", "x");
    expect(listener).toHaveBeenCalledTimes(2);
    expect(registry.list().map((r) => r.title)).toEqual(["a", "b"]);
  });
});

describe("createWidgetTools", () => {
  it("records shown widgets and edits them by title", async () => {
    const registry = createWidgetRegistry();
    const tools = createWidgetTools({ registry });
    await expect(
      tools.show_widget.execute({
        title: "rev",
        widget_code: '<svg viewBox="0 0 1 1"/>',
      }),
    ).resolves.toEqual({ ok: true, title: "rev", kind: "svg", version: 1 });
    await tools.show_widget.execute({ title: "rev", widget_code: CODE });

    const edited = await tools.edit_widget.execute({
      title: "rev",
      edits: [{ old_string: "<h3>Revenue</h3>", new_string: "<h3>Sales</h3>" }],
    });
    expect(edited).toEqual({ ok: true, title: "rev", version: 3, applied: 1 });
    expect(registry.get("rev")!.code).toContain("<h3>Sales</h3>");
  });

  it("reports missing, ambiguous, and unknown-title edits without changing code", async () => {
    const registry = createWidgetRegistry([{ title: "rev", code: CODE }]);
    const tools = createWidgetTools({ registry });

    const missing = await tools.edit_widget.execute({
      title: "rev",
      edits: [{ old_string: "nope", new_string: "x" }],
    });
    expect(missing).toMatchObject({ ok: false, title: "rev" });
    const ambiguous = await tools.edit_widget.execute({
      title: "rev",
      edits: [{ old_string: "note", new_string: "x" }],
    });
    expect(ambiguous).toMatchObject({ ok: false });
    if (!ambiguous.ok) expect(ambiguous.error).toMatch(/more than once/);
    const unknown = await tools.edit_widget.execute({
      title: "other",
      edits: [{ old_string: "a", new_string: "b" }],
    });
    expect(unknown).toMatchObject({ ok: false });
    if (!unknown.ok)
      expect(unknown.error).toBe(
        'No widget titled "other". Known widgets: rev. Use show_widget to create it.',
      );
    expect(registry.get("rev")).toEqual({
      title: "rev",
      code: CODE,
      version: 1,
    });
  });

  it("rejects empty widget code", async () => {
    const tools = createWidgetTools();
    await expect(
      tools.show_widget.execute({ title: "x", widget_code: "  " }),
    ).resolves.toMatchObject({ ok: false });
  });

  it("read_me returns guidance for the requested modules and platform", async () => {
    const tools = createWidgetTools({
      guidance: { cdnOrigins: ["https://cdn.example.com"] },
    });
    const text = await tools.read_me.execute({
      modules: ["chart", "bogus" as never],
      platform: "mobile",
    });
    expect(text).toContain("## Module: chart");
    expect(text).not.toContain("## Module: diagram");
    expect(text).toContain("## Platform: mobile");
    expect(text).toContain("https://cdn.example.com");
  });

  it("preview_widget delegates to the configured renderer", async () => {
    const preview = vi.fn(async () => ({
      ok: true,
      kind: "html" as const,
      width: 680,
      height: 120,
      blank: false,
      errors: [],
      console: [],
    }));
    const tools = createWidgetTools({ preview });
    await tools.preview_widget.execute({
      widget_code: "<p>x</p>",
      appearance: "dark",
    });
    expect(preview).toHaveBeenCalledWith("<p>x</p>", { appearance: "dark" });

    await tools.preview_widget.execute({
      widget_code: "<p>y</p>",
      width: "100vw;height:100vh/*",
      appearance: "sepia",
    } as never);
    expect(preview).toHaveBeenLastCalledWith("<p>y</p>", {});
    await tools.preview_widget.execute({ widget_code: "<p>z</p>", width: 1e9 });
    expect(preview).toHaveBeenLastCalledWith("<p>z</p>", { width: 1600 });

    const without = await createWidgetTools().preview_widget.execute({
      widget_code: "<p>x</p>",
    });
    expect(without.ok).toBe(false);
  });

  it("describes inputs as JSON Schema objects with widget_code last", () => {
    const tools = createWidgetTools();
    for (const tool of Object.values(tools)) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.name).toMatch(/^[a-z_]+$/);
    }
    expect(Object.keys(tools.show_widget.inputSchema.properties!)).toEqual([
      "title",
      "loading_messages",
      "widget_code",
    ]);
  });
});

describe("toAISDKTools", () => {
  it("wraps schemas with the injected jsonSchema helper", async () => {
    const jsonSchema = vi.fn((schema: object) => ({ wrapped: schema }));
    const tools = createWidgetTools();
    const sdkTools = toAISDKTools(tools, { jsonSchema });
    expect(Object.keys(sdkTools)).toEqual([
      "read_me",
      "show_widget",
      "edit_widget",
      "preview_widget",
    ]);
    expect(sdkTools.show_widget.inputSchema).toEqual({
      wrapped: tools.show_widget.inputSchema,
    });
    expect(sdkTools.show_widget.description).toBe(
      tools.show_widget.description,
    );
    await expect(
      sdkTools.show_widget.execute({ title: "t", widget_code: "<p>x</p>" }),
    ).resolves.toMatchObject({ ok: true });
  });

  it("takes the AI SDK's helper, which types JSON Schema with mutable arrays", () => {
    type SdkJsonSchema = {
      type?: string | string[];
      required?: string[];
      enum?: unknown[];
    };
    const jsonSchema = <T = unknown>(
      schema: SdkJsonSchema | PromiseLike<SdkJsonSchema>,
    ): { schema: typeof schema; value?: T } => ({ schema });
    const tools = createWidgetTools();

    const { inputSchema } = toAISDKTools(tools, { jsonSchema }).show_widget;

    expect(inputSchema.schema).toBe(tools.show_widget.inputSchema);
  });
});

const catalog = defineCatalog({
  components: {
    Stack: { description: "Layout", slots: ["default"] },
    Metric: {
      description: "A number",
      props: {
        type: "object",
        properties: { label: { type: "string" }, value: { type: "number" } },
        required: ["label", "value"],
      },
    },
  },
});

const PATCHES = [
  '{"op":"add","path":"/root","value":"main"}',
  '{"op":"add","path":"/elements/main","value":{"type":"Stack","children":["m"]}}',
  '{"op":"add","path":"/elements/m","value":{"type":"Metric","props":{"label":"Users","value":"many"}}}',
].join("\n");

const withSpec = () =>
  createWidgetTools({
    extraTools: createSpecTools(catalog),
    modules: [specGuidanceModule(catalog)],
  });

describe("spec tools", () => {
  it("adds render_spec and the spec module only when composed in", async () => {
    expect("render_spec" in createWidgetTools()).toBe(false);
    const tools = withSpec();
    expect(
      tools.read_me.inputSchema.properties?.["modules"]?.items?.enum,
    ).toContain("spec");
    const specOnly = await tools.read_me.execute({ modules: ["spec"] });
    expect(specOnly.startsWith("# Declarative UI")).toBe(true);
    expect(specOnly).toContain("### Metric");
    expect(specOnly).toContain("Output only patch lines");
    const both = await tools.read_me.execute({ modules: ["chart", "spec"] });
    expect(both).toContain("## Module: chart");
    expect(both).toContain("# Declarative UI");
    const withoutCatalog = await createWidgetTools().read_me.execute({
      modules: ["spec" as never],
    });
    expect(withoutCatalog).not.toContain("Declarative UI");
  });

  it("validates streamed patches and returns repair feedback", async () => {
    const specs = new Map();
    const tools = createSpecTools(catalog, { specs });
    const first = await tools.render_spec.execute({
      title: "kpis",
      patches: `${PATCHES}\n{oops`,
    });
    expect(first.ok).toBe(false);
    expect(first.version).toBe(1);
    expect(first.elementCount).toBe(2);
    expect(first.issues.map((issue) => [issue.code, issue.path])).toEqual([
      ["invalid-patch", ""],
      ["invalid-props", "/elements/m/props/value"],
    ]);
    expect(first.feedback).toContain(
      "Patch line 4 was skipped: not valid JSON",
    );
    expect(first.feedback).toContain(
      '/elements/m/props/value: Metric "m" prop value expected number, got string.',
    );

    const fixed = await tools.render_spec.execute({
      title: "kpis",
      patches: '{"op":"replace","path":"/elements/m/props/value","value":42}',
    });
    expect(fixed).toMatchObject({
      ok: true,
      version: 2,
      issues: [],
      feedback: "The spec is valid.",
    });
    expect(specs.get("kpis").spec.elements.m.props.value).toBe(42);

    const replaced = await tools.render_spec.execute({
      title: "kpis",
      spec: { root: "x", elements: { x: { type: "Stack" } } },
    });
    expect(replaced).toMatchObject({ ok: true, version: 3, elementCount: 1 });

    const empty = await tools.render_spec.execute({ title: "other" });
    expect(empty.ok).toBe(false);
    expect(empty.issues[0]?.message).toBe("Pass `patches` or `spec`.");
  });
});

describe("server helpers", () => {
  it("declares tools without execute", () => {
    const declarations = getToolDeclarations(withSpec());
    expect(Object.keys(declarations)).toEqual([
      "read_me",
      "show_widget",
      "edit_widget",
      "preview_widget",
      "render_spec",
    ]);
    expect(declarations.show_widget).toEqual({
      description: expect.stringContaining("Shows a visual widget"),
      inputSchema: expect.objectContaining({
        required: ["title", "widget_code"],
      }),
    });
    expect("execute" in declarations.show_widget).toBe(false);
  });

  it("builds instructions with optional preloaded guidance", async () => {
    const plain = await buildWidgetInstructions(createWidgetTools());
    expect(plain).toContain("## Visual widgets");
    expect(plain).not.toContain("render_spec");
    expect(plain).toContain("instead of describing it");
    const preloaded = await buildWidgetInstructions(withSpec(), {
      preload: { modules: ["spec"] },
    });
    expect(preloaded).toContain("## Choosing how to answer");
    expect(preloaded).toContain(
      "- Markdown, with no tool call, for explanations, advice, short answers, and anything read once.",
    );
    expect(preloaded).not.toContain("## Visual widgets");
    expect(preloaded).toContain(
      "its output rules apply to those patches, not to your answer.",
    );
    expect(preloaded).not.toContain("`spec` module");
    expect(preloaded).toContain(
      "- Call `read_me` once, silently, before your first `show_widget` call, with the modules you need.",
    );
    expect(preloaded).toContain(
      "- The guidance for `spec` follows, so never load it with `read_me`.",
    );
    expect(preloaded).toContain(
      "- The `diagram`, `chart`, `data_viz`, `interactive`, `mockup`, `elicitation`, `art` modules of `read_me` guide `show_widget` code, so a `render_spec` answer never needs them.",
    );
    expect(preloaded).toContain("# Declarative UI");
    const onDemand = await buildWidgetInstructions(withSpec(), {
      preload: { modules: [] },
    });
    expect(onDemand).toContain(
      "Load the `spec` module with `read_me` before your first `render_spec` call.",
    );
    expect(onDemand).not.toContain("follows, so never load it");
    expect(onDemand).not.toContain("# Declarative UI");
    expect(onDemand).not.toMatch(/^# Widgets$/m);
    expect(onDemand).not.toContain("## Modules");
    const chartOnly = await buildWidgetInstructions(withSpec(), {
      preload: { modules: ["chart"] },
    });
    expect(chartOnly).toContain("## Module: chart");
    expect(chartOnly).not.toContain("# Declarative UI");
    expect(chartOnly).toContain(
      "Load the `spec` module with `read_me` before your first `render_spec` call.",
    );
    const withoutModule = await buildWidgetInstructions(
      createWidgetTools({ extraTools: createSpecTools(catalog) }),
    );
    expect(withoutModule).toContain("## Choosing how to answer");
    expect(withoutModule).toContain(
      "- `render_spec` for structured content the user scans or acts on, built from the app's components:",
    );
    expect(withoutModule).not.toContain("`spec` module");
    expect(withoutModule).toContain(
      "- The `diagram`, `chart`, `data_viz`, `interactive`, `mockup`, `elicitation`, `art` modules of `read_me` guide `show_widget` code, so a `render_spec` answer never needs them.",
    );
  });

  it("preloads spec guidance by default only when read_me offers it", async () => {
    const withModule = await buildWidgetInstructions(withSpec());
    expect(withModule).toContain("# Declarative UI");
    expect(withModule).toContain("### Metric");
    expect(withModule).toContain(
      "- The guidance for `spec` follows, so never load it with `read_me`.",
    );
    expect(withModule).not.toContain(
      "Load the `spec` module with `read_me` before your first `render_spec` call.",
    );

    const withoutModule = await buildWidgetInstructions(createWidgetTools());
    expect(withoutModule).not.toContain("# Declarative UI");
    expect(withoutModule).not.toContain("The guidance for `spec` follows");
  });

  it("does not read guidance when preloading is disabled", async () => {
    const tools = withSpec();
    const readMe = vi.spyOn(tools.read_me, "execute");
    await buildWidgetInstructions(tools, { preload: { modules: [] } });
    expect(readMe).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { platform: "mobile" as const },
    { modules: [], platform: "mobile" as const },
  ])("retains base guidance for an explicit preload %j", async (preload) => {
    const instructions = await buildWidgetInstructions(withSpec(), { preload });
    expect(instructions).toMatch(/^# Widgets$/m);
    expect(instructions).toContain("## Modules");
    expect(instructions).not.toContain("# Declarative UI");
    expect(instructions).toContain(
      "Load the `spec` module with `read_me` before your first `render_spec` call.",
    );
  });

  it("retains on-demand instructions when default spec guidance fails", async () => {
    const tools = withSpec();
    const error = new Error("Guidance unavailable");
    vi.spyOn(tools.read_me, "execute").mockRejectedValue(error);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const instructions = await buildWidgetInstructions(tools);
    expect(instructions).toContain("## Choosing how to answer");
    expect(instructions).toContain(
      "Call `read_me` once, silently, before your first `show_widget` call",
    );
    expect(instructions).toContain(
      "Load the `spec` module with `read_me` before your first `render_spec` call.",
    );
    expect(instructions).not.toContain("follows, so never load it");
    expect(instructions).not.toContain("# Declarative UI");
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("[generative-frame]"),
      error,
    );
    await expect(
      buildWidgetInstructions(tools, { preload: { modules: ["spec"] } }),
    ).rejects.toBe(error);
  });
});
