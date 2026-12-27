// @vitest-environment jsdom
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  onMounted,
  shallowRef,
  ref,
  type App,
  type Component,
} from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineCatalog } from "../catalog";
import { createStateStore } from "../state";
import type { Spec } from "../types";
import {
  SpecRenderer,
  useSpecElement,
  type SpecComponents,
  type SpecRendererProps,
} from "./SpecRenderer";

const catalog = defineCatalog({
  components: {
    Stack: { description: "Layout", slots: ["default", "footer"] },
    Text: {
      description: "Text",
      props: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
      },
    },
    Button: {
      description: "Button",
      props: {
        type: "object",
        properties: { label: { type: "string" } },
        required: ["label"],
      },
      events: ["press"],
    },
    Toggle: {
      description: "Checkbox",
      props: {
        type: "object",
        properties: { checked: { type: "boolean" }, label: { type: "string" } },
      },
    },
    Photo: {
      description: "Image",
      props: { type: "object", properties: { src: {} } },
    },
  },
  actions: { refresh: { description: "Reload" } },
});
const confirmationCatalog = defineCatalog({
  components: catalog.components,
  actions: {
    refresh: { description: "Reload" },
    deleteItem: { description: "Deletes an item", confirm: true },
  },
});
const components: SpecComponents = {
  Stack: defineComponent({
    setup(_, { slots }) {
      const { id } = useSpecElement();
      return () =>
        h("section", { "data-id": id }, [
          slots.default?.(),
          slots.footer ? h("footer", slots.footer()) : null,
        ]);
    },
  }),
  Text: defineComponent({
    props: { text: String },
    setup(props) {
      return () => h("p", props.text);
    },
  }),
  Button: defineComponent({
    props: { label: String },
    emits: ["press"],
    setup(props, { emit }) {
      return () =>
        h(
          "button",
          { type: "button", onClick: () => emit("press", { at: 1 }) },
          props.label,
        );
    },
  }),
  Toggle: defineComponent({
    props: { checked: Boolean, label: String },
    emits: ["update:checked"],
    setup(props, { emit }) {
      return () =>
        h("label", [
          h("input", {
            type: "checkbox",
            checked: props.checked,
            onChange: (event: Event) =>
              emit(
                "update:checked",
                (event.target as HTMLInputElement).checked,
              ),
          }),
          props.label,
        ]);
    },
  }),
  Photo: defineComponent({
    props: ["src"],
    setup(props) {
      return () => {
        if (typeof props["src"] !== "string") {
          throw new Error("src is not text");
        }
        return h("img", { alt: "", src: props["src"] });
      };
    },
  }),
};
const spec = (elements: Spec["elements"], state: Spec["state"] = {}): Spec => ({
  root: "main",
  elements,
  state,
});
const mounted: App[] = [];
function mount(props: SpecRendererProps) {
  const container = document.createElement("div");
  document.body.append(container);
  const input = shallowRef(props);
  const app = createApp(
    defineComponent({ setup: () => () => h(SpecRenderer, input.value) }),
  );
  app.mount(container);
  mounted.push(app);
  return {
    container,
    update: async (next: SpecRendererProps) => {
      input.value = next;
      await nextTick();
    },
  };
}
const click = async (element: Element) => {
  element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await nextTick();
};
afterEach(() => {
  for (const app of mounted.splice(0)) app.unmount();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const expectInputs = (
  container: HTMLElement,
  expected: { node: HTMLInputElement; value: string }[],
) => {
  const inputs = [...container.querySelectorAll("input")];
  expect(inputs).toHaveLength(expected.length);
  expected.forEach(({ node, value }, index) => {
    expect(inputs[index]).toBe(node);
    expect(inputs[index]!.value).toBe(value);
  });
};

describe("SpecRenderer", () => {
  it("retries a failed element when the locale changes", async () => {
    const onError = vi.fn();
    const hosts: SpecComponents = {
      ...components,
      Price: defineComponent({
        props: { text: String },
        setup(props) {
          return () => {
            if (props.text !== "1,234.5") throw new Error("Unsupported format");
            return h("p", props.text);
          };
        },
      }),
      Editor: defineComponent({
        setup() {
          const value = ref("");
          return () =>
            h("input", {
              value: value.value,
              onInput: (event: Event) => {
                value.value = (event.target as HTMLInputElement).value;
              },
            });
        },
      }),
    };
    const input = spec({
      main: { type: "Stack", children: ["price", "editor"] },
      price: { type: "Price", props: { text: { $calc: "number(1234.5)" } } },
      editor: { type: "Editor" },
    });
    const view = mount({
      components: hosts,
      spec: input,
      locale: "de-DE",
      onError,
    });
    await nextTick();
    expect(view.container.textContent).toBe("Price failed: Unsupported format");
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Unsupported format" }),
      { elementId: "price" },
    );
    const editor = view.container.querySelector("input")!;
    editor.value = "draft";
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    await view.update({
      components: hosts,
      spec: input,
      locale: "en-US",
      onError,
    });
    expect(view.container.textContent).toBe("1,234.5");
    expect(
      view.container.querySelector('[data-gf-spec-placeholder="error"]'),
    ).toBeNull();
    expect(view.container.querySelector("input")).toBe(editor);
    expect(editor.value).toBe("draft");
  });

  it("counts the formulas of a spec and state against one budget, once when an element renders again", async () => {
    const fits = spec({
      main: { type: "Stack", repeat: { path: "/rows" }, children: ["row"] },
      row: {
        type: "Text",
        props: { text: { $calc: "'' + (sum(${/list}) + ${$index})" } },
      },
    });
    const list = Array.from({ length: 9000 }, () => 1);
    const state = createStateStore({ rows: Array(100).fill(null), list });
    const view = mount({ components, spec: fits, state, streaming: true });
    const texts = () =>
      [...view.container.querySelectorAll("p")].map((p) => p.textContent);
    const sums = Array.from({ length: 100 }, (_, n) => String(9000 + n));
    expect(texts()).toEqual(sums);
    await view.update({ components, spec: fits, state });
    expect(texts()).toEqual(sums);
    await view.update({ components, spec: fits, state, locale: "de-DE" });
    expect(texts()).toEqual(sums);

    state.set("/list", [...list, 1]);
    await nextTick();
    expect(texts()).toEqual(sums.map((sum) => String(Number(sum) + 1)));

    state.set("/rows", Array(200).fill(null));
    await nextTick();
    expect(texts()).toHaveLength(200);
    expect(texts().slice(0, 100)).toEqual(
      sums.map((sum) => String(Number(sum) + 1)),
    );
    expect(texts().slice(112)).toEqual(Array(88).fill(""));
  });

  it("ignores default entries in named slots when applying the budget", () => {
    const view = mount({
      components,
      spec: spec({
        main: {
          type: "Stack",
          children: ["leaf"],
          slots: { default: Array(5000).fill("leaf"), footer: ["leaf"] },
        },
        leaf: { type: "Text", props: { text: "Safe" } },
      }),
    });
    expect(view.container.querySelectorAll("p")).toHaveLength(2);
    expect(view.container.querySelector("footer")?.textContent).toBe("Safe");
    expect(
      view.container.querySelector('[data-gf-spec-placeholder="too-large"]'),
    ).toBeNull();
  });

  it.each(["default", "footer"])(
    "preserves repeated child identities when %s siblings move",
    async (slot) => {
      const Editor = defineComponent({
        setup() {
          const value = ref("");
          return () =>
            h("input", {
              value: value.value,
              onInput: (event: Event) => {
                value.value = (event.target as HTMLInputElement).value;
              },
            });
        },
      });
      const registry = { ...components, Editor };
      const draw = (ids: string[]): SpecRendererProps => ({
        components: registry,
        spec: spec({
          main: {
            type: "Stack",
            ...(slot === "default"
              ? { children: ids }
              : { slots: { footer: ids } }),
          },
          editor: { type: "Editor" },
          other: { type: "Editor" },
          label: { type: "Text", props: { text: "new label" } },
        }),
      });
      const view = mount(draw(["editor", "editor", "other"]));
      const [first, second, other] = [
        ...view.container.querySelectorAll("input"),
      ];
      for (const [input, value] of [
        [first!, "first draft"],
        [second!, "second draft"],
        [other!, "other draft"],
      ] as const) {
        input.value = value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      await nextTick();
      second!.focus();
      await view.update(draw(["label", "other", "editor", "editor"]));
      expectInputs(view.container, [
        { node: other!, value: "other draft" },
        { node: first!, value: "first draft" },
        { node: second!, value: "second draft" },
      ]);
      expect(document.activeElement).toBe(second);
      await view.update(draw(["editor", "editor"]));
      expectInputs(view.container, [
        { node: first!, value: "first draft" },
        { node: second!, value: "second draft" },
      ]);
      expect(document.activeElement).toBe(second);
    },
  );

  it("writes bound props, repeats item scoped children, and keeps the same input node", async () => {
    const store = createStateStore({
      todos: [
        { id: "a", title: "Write", done: false },
        { id: "b", title: "Ship", done: true },
      ],
    });
    const view = mount({
      catalog,
      components,
      state: store,
      spec: spec({
        main: {
          type: "Stack",
          repeat: { path: "/todos", key: "id" },
          children: ["todo"],
        },
        todo: {
          type: "Toggle",
          props: {
            checked: { $bindItem: "/done" },
            label: { $item: "/title" },
          },
        },
      }),
    });
    const boxes = [
      ...view.container.querySelectorAll("input"),
    ] as HTMLInputElement[];
    expect(boxes.map((box) => box.checked)).toEqual([false, true]);
    expect(view.container.textContent).toBe("WriteShip");
    await click(boxes[0]!);
    expect(store.get("/todos/0/done")).toBe(true);
    expect(view.container.querySelector("input")).toBe(boxes[0]);
    expect(boxes[0]!.checked).toBe(true);
  });

  it("writes a root binding and preserves it through reseeding and restoration", async () => {
    const store = createStateStore({ name: "model" });
    const view = mount({
      state: store,
      spec: spec({
        main: { type: "Form", props: { value: { $bindState: "" } } },
      }),
      components: {
        Form: defineComponent({
          props: { value: Object },
          emits: ["update:value"],
          setup(props, { emit }) {
            return () =>
              h(
                "button",
                {
                  onClick: () => emit("update:value", { name: "edited" }),
                },
                JSON.stringify(props.value),
              );
          },
        }),
      },
    });
    expect(view.container.textContent).toBe('{"name":"model"}');
    await click(view.container.querySelector("button")!);
    expect(store.getState()).toEqual({ name: "edited" });
    expect(view.container.textContent).toBe('{"name":"edited"}');
    store.seed({ name: "replacement", extra: true });
    await nextTick();
    expect(store.getState()).toEqual({ name: "edited" });
    expect(view.container.textContent).toBe('{"name":"edited"}');
    const restored = createStateStore(
      { name: "restored" },
      {
        writes: JSON.parse(JSON.stringify(store.writes())),
      },
    );
    expect(restored.getState()).toEqual({ name: "edited" });
  });

  it("reports a binding whose path cannot be written and keeps the element", async () => {
    const onError = vi.fn();
    const store = createStateStore({ order: "milk" });
    const view = mount({
      catalog,
      components,
      state: store,
      onError,
      spec: spec({
        main: {
          type: "Toggle",
          props: { checked: { $bindState: "/order/terms" }, label: "Accept" },
        },
      }),
    });
    await click(view.container.querySelector("input")!);
    expect(onError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        message: 'Path segment "terms" does not exist',
      }),
      { elementId: "main" },
    );
    expect(store.getState()).toEqual({ order: "milk" });
    expect(
      view.container.querySelector("[data-gf-spec-placeholder]"),
    ).toBeNull();
    expect(view.container.querySelector("input")).not.toBeNull();
  });

  it("sends emitted payloads to handlers and onAction", async () => {
    const refresh = vi.fn();
    const onAction = vi.fn();
    const tree = spec({
      main: { type: "Stack", children: ["a"] },
      a: {
        type: "Button",
        props: { label: "Go" },
        on: {
          press: { action: "refresh", params: { from: { $event: "/at" } } },
        },
      },
    });
    const view = mount({
      catalog,
      components,
      handlers: { refresh },
      spec: tree,
    });
    await click(view.container.querySelector("button")!);
    expect(refresh).toHaveBeenCalledWith(
      { from: 1 },
      expect.objectContaining({ elementId: "a", trigger: "press" }),
    );
    await view.update({ catalog, components, onAction, spec: tree });
    await click(view.container.querySelector("button")!);
    expect(onAction).toHaveBeenCalledWith(
      "refresh",
      { from: 1 },
      expect.objectContaining({ elementId: "a" }),
    );
  });

  it("uses the latest host handler committed while approval is pending", async () => {
    let approve!: (approved: boolean) => void;
    const approval = new Promise<boolean>((resolve) => {
      approve = resolve;
    });
    const confirmAction = vi.fn(() => approval);
    const previous = vi.fn();
    const current = vi.fn();
    const props = {
      catalog: confirmationCatalog,
      components,
      confirmAction,
      spec: spec({
        main: {
          type: "Button",
          props: { label: "Delete" },
          on: { press: { action: "deleteItem" } },
        },
      }),
    };
    const view = mount({ ...props, handlers: { deleteItem: previous } });
    await click(view.container.querySelector("button")!);
    expect(confirmAction).toHaveBeenCalledOnce();
    await view.update({ ...props, handlers: { deleteItem: current } });
    approve(true);
    await vi.waitFor(() =>
      expect(current).toHaveBeenCalledExactlyOnceWith(
        {},
        expect.objectContaining({ elementId: "main", kind: "event" }),
      ),
    );
    expect(previous).not.toHaveBeenCalled();
  });

  it("renders an element again once it changes after its component threw", async () => {
    const tools = Object.assign(Object.create(null), {
      photos: ["https://example.com/bridge.jpg"],
    });
    const photo = (path: string) =>
      spec(
        { main: { type: "Photo", props: { src: { $state: path } } } },
        { tools },
      );
    const failing = photo("/tools");
    const view = mount({
      catalog,
      components,
      spec: failing,
      streaming: true,
    });
    await nextTick();
    expect(
      view.container.querySelector('[data-gf-spec-placeholder="error"]'),
    ).toBeNull();

    await view.update({ catalog, components, spec: failing });
    expect(view.container.textContent).toContain("Photo failed");

    await view.update({ catalog, components, spec: photo("/tools/photos/0") });
    expect(view.container.querySelector("img")?.getAttribute("src")).toBe(
      "https://example.com/bridge.jpg",
    );
  });

  it("keeps an element's last valid render while the spec streams", async () => {
    const mounted = vi.fn();
    const Text = defineComponent({
      props: { text: String },
      setup(props) {
        onMounted(mounted);
        return () => h("p", props.text);
      },
    });
    const probe = { ...components, Text };
    const text = (value: unknown) =>
      spec({ main: { type: "Text", props: { text: value } } });
    const view = mount({
      catalog,
      components: probe,
      spec: text("Hi"),
      streaming: true,
    });
    await view.update({
      catalog,
      components: probe,
      spec: text(5),
      streaming: true,
    });
    expect(view.container.querySelector("p")?.textContent).toBe("Hi");
    expect(
      view.container.querySelector(
        '[data-gf-spec-placeholder="invalid-props"]',
      ),
    ).toBeNull();

    await view.update({
      catalog,
      components: probe,
      spec: text("Hello"),
      streaming: true,
    });
    expect(view.container.querySelector("p")?.textContent).toBe("Hello");
    expect(mounted).toHaveBeenCalledTimes(1);

    await view.update({ catalog, components: probe, spec: text(5) });
    expect(view.container.querySelector("p")).toBeNull();
    expect(
      view.container.querySelector(
        '[data-gf-spec-placeholder="invalid-props"]',
      ),
    ).not.toBeNull();
  });

  it("writes a held element's binding to the path it shows", async () => {
    const store = createStateStore({ form: { agree: false } });
    const Toggle = defineComponent({
      props: { checked: Boolean },
      emits: ["update:checked"],
      setup(props, { emit }) {
        const element = useSpecElement();
        return () =>
          h("label", [
            h("input", {
              type: "checkbox",
              checked: props.checked,
              onChange: (event: Event) =>
                emit(
                  "update:checked",
                  (event.target as HTMLInputElement).checked,
                ),
            }),
            h("span", element.bindings["checked"]),
          ]);
      },
    });
    const probe = { ...components, Toggle };
    const toggle = (path: string) =>
      spec({
        main: { type: "Toggle", props: { checked: { $bindState: path } } },
      });
    const view = mount({
      catalog,
      components: probe,
      state: store,
      spec: toggle("/f"),
      streaming: true,
    });
    await view.update({
      catalog,
      components: probe,
      state: store,
      spec: toggle("/form"),
      streaming: true,
    });
    expect(view.container.querySelector("span")?.textContent).toBe("/f");
    await click(view.container.querySelector("input")!);
    expect(store.getState()).toEqual({ form: { agree: false }, f: true });
  });

  it("keeps elements mounted when the spec stops streaming", async () => {
    const mounted = vi.fn();
    const Text = defineComponent({
      props: { text: String },
      setup(props) {
        onMounted(mounted);
        return () => h("p", props.text);
      },
    });
    const probe = { ...components, Text };
    const done = spec({ main: { type: "Text", props: { text: "Hi" } } });
    const view = mount({
      catalog,
      components: probe,
      spec: done,
      streaming: true,
    });
    await view.update({ catalog, components: probe, spec: done });
    expect(view.container.textContent).toBe("Hi");
    expect(mounted).toHaveBeenCalledTimes(1);
  });

  it("tracks replacement watches from their first subsequent change", async () => {
    const store = createStateStore({ a: 0, b: 0 });
    const refresh = vi.fn();
    const draw = (paths: string[]): SpecRendererProps => ({
      components,
      state: store,
      handlers: { refresh },
      spec: spec({
        main: {
          type: "Stack",
          watch: Object.fromEntries(
            paths.map((path) => [path, { action: "refresh" }]),
          ),
        },
      }),
    });
    const view = mount(draw(["/a"]));
    await view.update(draw(["/b"]));
    expect(refresh).not.toHaveBeenCalled();
    store.set("/b", 1);
    await nextTick();
    expect(refresh).toHaveBeenCalledExactlyOnceWith(
      {},
      expect.objectContaining({ trigger: "/b" }),
    );
    store.set("/a", 1);
    await nextTick();
    expect(refresh).toHaveBeenCalledTimes(1);
    await view.update(draw(["/b", "/a"]));
    expect(refresh).toHaveBeenCalledTimes(1);
    store.set("/a", 2);
    await nextTick();
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it.each(["state", "item"])(
    "replaces a %s-bound array item without growing the list",
    async (binding) => {
      const store = createStateStore({ items: [false, true] });
      const view = mount({
        catalog,
        components,
        state: store,
        spec: spec({
          main: {
            type: "Stack",
            children: ["toggle"],
            ...(binding === "item" ? { repeat: { path: "/items" } } : {}),
          },
          toggle: {
            type: "Toggle",
            props: {
              checked:
                binding === "item"
                  ? { $bindItem: "" }
                  : { $bindState: "/items/0" },
            },
          },
        }),
      });
      const toggle = view.container.querySelector("input")!;
      toggle.checked = true;
      toggle.dispatchEvent(new Event("change", { bubbles: true }));
      await nextTick();
      expect(store.get("/items")).toEqual([true, true]);
      expect(view.container.querySelectorAll("input")).toHaveLength(
        binding === "item" ? 2 : 1,
      );
      store.seed({ items: [false, false], extra: "streamed" });
      await nextTick();
      expect(store.getState()).toEqual({
        items: [true, false],
        extra: "streamed",
      });
    },
  );

  it.each([
    { name: "a setState", actions: [] },
    { name: "a handler and a setState", actions: [{ action: "refresh" }] },
  ])(
    "stops a watch whose actions, $name, keep changing the value it watches",
    async ({ actions }) => {
      const onError = vi.fn();
      const refresh = vi.fn();
      const store = createStateStore({ page: 0 });
      mount({
        catalog,
        components,
        state: store,
        handlers: { refresh },
        onError,
        spec: spec({
          main: {
            type: "Stack",
            watch: {
              "/page": [
                ...actions,
                {
                  action: "setState",
                  params: { path: "/page", value: { $calc: "${/page} + 1" } },
                },
              ],
            },
          },
        }),
      });
      const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
      store.set("/page", 1);
      await settle();
      expect(store.get("/page")).toBe(51);
      expect(refresh).toHaveBeenCalledTimes(actions.length * 50);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'The watch of "main" on "/page" was stopped after 50 rounds of watches in a row',
        }),
        { elementId: "main" },
      );

      store.set("/page", 1);
      await settle();
      expect(store.get("/page")).toBe(51);
      expect(onError).toHaveBeenCalledTimes(2);
    },
  );

  it("provides element context to the host component", () => {
    let context: ReturnType<typeof useSpecElement> | undefined;
    const Probe: Component = defineComponent({
      setup() {
        const current = useSpecElement();
        context = current;
        return () => h("div", current.id);
      },
    });
    const store = createStateStore({ value: "ready" });
    mount({
      components: { Probe },
      state: store,
      streaming: true,
      spec: spec({
        main: { type: "Probe", props: { value: { $bindState: "/value" } } },
      }),
    });
    expect(context?.id).toBe("main");
    expect(context?.element.type).toBe("Probe");
    expect(context?.bindings).toEqual({ value: "/value" });
    expect(context?.state).toBe(store);
    expect(context?.streaming).toBe(true);
  });

  it("resolves an element's props once for any number of bindings reads", async () => {
    let context: ReturnType<typeof useSpecElement> | undefined;
    const Probe: Component = defineComponent({
      setup() {
        const current = useSpecElement();
        context = current;
        return () => h("div", Object.keys(current.bindings).join());
      },
    });
    const probe = (path: string): SpecRendererProps => ({
      components: { Probe },
      spec: spec({
        main: { type: "Probe", props: { value: { $bindState: path } } },
      }),
    });
    const view = mount(probe("/first"));
    const bindings = context?.bindings;
    expect(bindings).toEqual({ value: "/first" });
    expect(context?.bindings).toBe(bindings);
    await view.update(probe("/second"));
    expect(context?.bindings).toEqual({ value: "/second" });
  });

  it("passes only declared array and object props without DOM fallthrough", () => {
    const hosts = {
      Stack: components.Stack!,
      ArrayHost: defineComponent({
        props: ["safeValue"],
        setup(props) {
          return () => h("div", props.safeValue);
        },
      }),
      ObjectHost: defineComponent({
        props: { safeValue: String },
        setup(props) {
          return () => h("div", props.safeValue);
        },
      }),
      BareHost: defineComponent({
        setup() {
          return () => h("div", "bare");
        },
      }),
    };
    const hostile = {
      "safe-value": "accepted",
      innerHTML: "<img src=x>",
      style: "color: red",
      class: "injected",
      href: "https://example.com",
      key: "injected",
      ref: "injected",
    };
    const view = mount({
      components: hosts,
      spec: spec({
        main: { type: "Stack", children: ["array", "object", "bare"] },
        array: { type: "ArrayHost", props: hostile },
        object: { type: "ObjectHost", props: hostile },
        bare: { type: "BareHost", props: hostile },
      }),
    });
    const roots = [...view.container.querySelectorAll("section > div")];
    expect(roots.map((root) => root.textContent)).toEqual([
      "accepted",
      "accepted",
      "bare",
    ]);
    for (const root of roots) {
      expect(root.getAttribute("style")).toBeNull();
      expect(root.getAttribute("class")).toBeNull();
      expect(root.getAttribute("href")).toBeNull();
      expect(root.querySelector("img")).toBeNull();
    }
  });

  it("listens only for events a component declares in emits", async () => {
    const refresh = vi.fn();
    const Bare = defineComponent({
      setup(_, { emit }) {
        return () =>
          h("button", { type: "button", onClick: () => emit("click") }, "bare");
      },
    });
    const Declared = defineComponent({
      emits: ["click"],
      setup(_, { emit }) {
        return () =>
          h(
            "button",
            { type: "button", onClick: () => emit("click") },
            "declared",
          );
      },
    });
    const view = mount({
      components: { Stack: components.Stack!, Bare, Declared },
      handlers: { refresh },
      spec: spec({
        main: { type: "Stack", children: ["bare", "declared"] },
        bare: {
          type: "Bare",
          on: {
            click: { action: "refresh" },
            mouseover: { action: "refresh" },
          },
        },
        declared: { type: "Declared", on: { click: { action: "refresh" } } },
      }),
    });
    const [bare, declared] = view.container.querySelectorAll("button");
    bare!.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    await click(bare!);
    expect(refresh).not.toHaveBeenCalled();
    await click(declared!);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("listens only for events the catalog lists for the component", async () => {
    const store = createStateStore({ month: "" });
    const refresh = vi.fn();
    const Chart = defineComponent({
      props: { month: String },
      emits: ["ready", "select", "update:month"],
      setup(_, { emit }) {
        onMounted(() => emit("ready"));
        return () =>
          h(
            "button",
            {
              type: "button",
              onClick: () => {
                emit("update:month", "May");
                emit("select");
              },
            },
            "May",
          );
      },
    });
    const view = mount({
      catalog: defineCatalog({
        components: { Chart: { description: "Chart", events: ["select"] } },
        actions: { refresh: { description: "Reload" } },
      }),
      components: { Chart },
      state: store,
      handlers: { refresh },
      spec: spec({
        main: {
          type: "Chart",
          props: { month: { $bindState: "/month" } },
          on: {
            ready: { action: "refresh" },
            "update:month": { action: "refresh" },
            select: { action: "refresh" },
          },
        },
      }),
    });
    await nextTick();
    expect(refresh).not.toHaveBeenCalled();
    await click(view.container.querySelector("button")!);
    expect(store.get("/month")).toBe("May");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ trigger: "select" }),
    );
  });

  it("dispatches update actions for a declared prop without emits", async () => {
    const store = createStateStore({ on: false });
    const refresh = vi.fn();
    const Check = defineComponent({
      props: { checked: Boolean },
      setup(_, { emit }) {
        return () =>
          h(
            "button",
            { type: "button", onClick: () => emit("update:checked", true) },
            "check",
          );
      },
    });
    const view = mount({
      components: { Check },
      state: store,
      handlers: { refresh },
      spec: spec({
        main: {
          type: "Check",
          props: { checked: { $bindState: "/on" } },
          on: { "update:checked": { action: "refresh" } },
        },
      }),
    });
    await click(view.container.querySelector("button")!);
    expect(store.get("/on")).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("matches a kebab-case spec event to its camelCase emit", async () => {
    const refresh = vi.fn();
    const Item = defineComponent({
      emits: ["itemClick"],
      setup(_, { emit }) {
        return () =>
          h(
            "button",
            { type: "button", onClick: () => emit("itemClick") },
            "item",
          );
      },
    });
    const view = mount({
      components: { Item },
      handlers: { refresh },
      spec: spec({
        main: { type: "Item", on: { "item-click": { action: "refresh" } } },
      }),
    });
    await click(view.container.querySelector("button")!);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("runs every action a spec binds to one event in either spelling", async () => {
    const refresh = vi.fn();
    const reload = vi.fn();
    const Item = defineComponent({
      emits: ["itemClick"],
      setup(_, { emit }) {
        return () =>
          h(
            "button",
            { type: "button", onClick: () => emit("itemClick") },
            "item",
          );
      },
    });
    const view = mount({
      components: { Item },
      handlers: { refresh, reload },
      spec: spec({
        main: {
          type: "Item",
          on: {
            "item-click": { action: "refresh" },
            itemClick: { action: "reload" },
          },
        },
      }),
    });
    await click(view.container.querySelector("button")!);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("accepts props and events declared through extends and mixins", async () => {
    const refresh = vi.fn();
    const Inherited = defineComponent({
      extends: defineComponent({ props: { label: String }, emits: ["press"] }),
      mixins: [defineComponent({ props: { hint: String } })],
      render() {
        return h(
          "button",
          {
            type: "button",
            title: this.hint,
            onClick: () => this.$emit("press"),
          },
          this.label,
        );
      },
    });
    const view = mount({
      components: { Inherited },
      handlers: { refresh },
      spec: spec({
        main: {
          type: "Inherited",
          props: { label: "go", hint: "tip" },
          on: { press: { action: "refresh" } },
        },
      }),
    });
    const button = view.container.querySelector("button")!;
    expect(button.textContent).toBe("go");
    expect(button.getAttribute("title")).toBe("tip");
    await click(button);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("writes a bound update before dispatching its action", async () => {
    const store = createStateStore({ on: false });
    const refresh = vi.fn();
    const view = mount({
      components,
      state: store,
      handlers: { refresh },
      spec: spec({
        main: {
          type: "Toggle",
          props: { checked: { $bindState: "/on" } },
          on: {
            "update:checked": {
              action: "refresh",
              params: { current: { $state: "/on" } },
            },
          },
        },
      }),
    });
    await click(view.container.querySelector("input")!);
    expect(store.get("/on")).toBe(true);
    expect(refresh).toHaveBeenCalledWith(
      { current: true },
      expect.objectContaining({ trigger: "update:checked" }),
    );
  });

  it("uses children as the repeated default slot despite slots.default", () => {
    const view = mount({
      components,
      state: createStateStore({ items: ["a", "b"] }),
      spec: spec({
        main: {
          type: "Stack",
          repeat: { path: "/items" },
          children: ["item"],
          slots: { default: ["wrong"], footer: ["footer"] },
        },
        item: { type: "Text", props: { text: { $item: "" } } },
        wrong: { type: "Text", props: { text: "wrong" } },
        footer: { type: "Text", props: { text: "footer" } },
      }),
    });
    expect(view.container.querySelector("section")?.textContent).toBe(
      "abfooter",
    );
  });

  it("keeps a caught error until the element changes", async () => {
    const onError = vi.fn();
    const hosts = {
      MaybeBoom: defineComponent({
        props: { fail: Boolean },
        setup(props) {
          return () => {
            if (props.fail) throw new Error("kaboom");
            return h("div", "recovered");
          };
        },
      }),
    };
    const failing = spec({
      main: { type: "MaybeBoom", props: { fail: true } },
    });
    const recovered = spec({
      main: { type: "MaybeBoom", props: { fail: false } },
    });
    const view = mount({ components: hosts, onError, spec: failing });
    await nextTick();
    expect(
      view.container.querySelector('[data-gf-spec-placeholder="error"]'),
    ).not.toBeNull();
    await view.update({ components: hosts, onError, spec: { ...failing } });
    expect(
      view.container.querySelector('[data-gf-spec-placeholder="error"]'),
    ).not.toBeNull();
    expect(onError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ message: "kaboom" }),
      { elementId: "main" },
    );
    await view.update({ components: hosts, onError, spec: recovered });
    expect(view.container.textContent).toBe("recovered");
  });
});

describe("SpecRenderer model state", () => {
  it.each([false, true])(
    "clears a removed model base while preserving user writes (external: %s)",
    async (external) => {
      const refresh = vi.fn();
      const initial = spec(
        {
          main: {
            type: "Stack",
            children: ["label", "toggle"],
            watch: { "": { action: "refresh" } },
          },
          label: { type: "Text", props: { text: { $state: "/label" } } },
          toggle: { type: "Toggle", props: { checked: { $bindState: "/on" } } },
        },
        { label: "model", on: false },
      );
      const state = external
        ? createStateStore({ label: "external", on: false })
        : undefined;
      const optionalState = state ? { state } : {};
      const next: Spec = { root: initial.root, elements: initial.elements };
      const view = mount({
        components,
        handlers: { refresh },
        spec: initial,
        ...optionalState,
      });
      await click(view.container.querySelector("input")!);
      expect(view.container.textContent).toBe(external ? "external" : "model");
      await view.update({
        components,
        handlers: { refresh },
        spec: next,
        ...optionalState,
      });
      expect(view.container.textContent).toBe(external ? "external" : "");
      expect(view.container.querySelector("input")!.checked).toBe(true);
      await view.update({
        components,
        handlers: { refresh },
        spec: { ...next },
        ...optionalState,
      });
      expect(view.container.textContent).toBe(external ? "external" : "");
      expect(view.container.querySelector("input")!.checked).toBe(true);
      expect(refresh).toHaveBeenCalledTimes(1);
    },
  );
});
