// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  getByRole,
  render,
} from "@testing-library/react";
import { createApp, defineComponent, h, nextTick, shallowRef } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineCatalog } from "./catalog";
import { SpecRenderer as ReactSpecRenderer } from "./react/SpecRenderer";
import { createStateStore, type SpecStateStore } from "./state";
import { createSpecStream, parseSpecStream } from "./stream";
import type { Spec } from "./types";
import {
  SpecRenderer as VueSpecRenderer,
  type SpecRendererProps as VueSpecRendererProps,
} from "./vue/SpecRenderer";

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
        properties: { checked: { type: "boolean" } },
      },
    },
    Boom: { description: "Throws" },
    Picture: {
      description: "Image",
      props: { type: "object", properties: { src: { type: "string" } } },
    },
  },
  actions: {
    first: { description: "First" },
    fail: { description: "Failure" },
    last: { description: "Last" },
    refresh: { description: "Refresh" },
  },
});

const reactComponents = {
  Stack: ({
    children,
    slots,
  }: {
    children: React.ReactNode;
    slots: Record<string, React.ReactNode>;
  }) => (
    <section>
      {children}
      {slots["footer"] && <footer>{slots["footer"]}</footer>}
    </section>
  ),
  Text: ({ props }: { props: { text: string } }) => <p>{props.text}</p>,
  Button: ({
    props,
    emit,
  }: {
    props: { label: string };
    emit: (event: string, payload: unknown) => void;
  }) => (
    <button type="button" onClick={() => emit("press", { at: 1 })}>
      {props.label}
    </button>
  ),
  Toggle: ({
    props,
    setProp,
  }: {
    props: { checked?: boolean };
    setProp: (name: string, value: unknown) => void;
  }) => (
    <input
      type="checkbox"
      checked={props.checked ?? false}
      onChange={(event) => setProp("checked", event.target.checked)}
    />
  ),
  Picture: ({ props }: { props: { src: string } }) => (
    <img alt="" src={props.src} />
  ),
  Boom: () => {
    throw new Error("kaboom");
  },
};

const vueComponents = {
  Stack: defineComponent({
    setup(_, { slots }) {
      return () =>
        h("section", [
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
    props: { checked: Boolean },
    emits: ["update:checked"],
    setup(props, { emit }) {
      return () =>
        h("input", {
          type: "checkbox",
          checked: props.checked,
          onChange: (event: Event) =>
            emit("update:checked", (event.target as HTMLInputElement).checked),
        });
    },
  }),
  Picture: defineComponent({
    props: ["src"],
    setup(props) {
      return () => h("img", { alt: "", src: props["src"] });
    },
  }),
  Boom: defineComponent({
    setup() {
      return () => {
        throw new Error("kaboom");
      };
    },
  }),
};

type ActionCall = {
  name: string;
  params: Record<string, unknown>;
  elementId: string;
  trigger: string;
};
type ReportedError = { message: string; elementId: string | null };
type Result = {
  text: string[];
  actions: ActionCall[];
  placeholders: string[];
  inputs: boolean[];
  containers: string[];
  errors: ReportedError[];
};
type Step =
  | { kind: "update"; spec?: Spec; streaming?: boolean; expected: Result }
  | { kind: "click"; selector: string; expected: Result }
  | {
      kind: "setState";
      path: string;
      value: unknown;
      expected: Result;
      retainedInputOrder?: number[];
    };
type Fixture = {
  name: string;
  spec: Spec;
  streaming?: boolean;
  expected: Result;
  steps?: Step[];
};

const tree = (elements: Spec["elements"], state: Spec["state"] = {}): Spec => ({
  root: "main",
  elements,
  state,
});
const result = (
  text: string[],
  placeholders: string[] = [],
  actions: ActionCall[] = [],
  containers: string[] = [],
  inputs: boolean[] = [],
  errors: ReportedError[] = [],
): Result => ({
  text,
  actions,
  placeholders,
  containers,
  inputs,
  errors,
});
const call = (
  name: string,
  params: Record<string, unknown>,
  elementId: string,
  trigger: string,
): ActionCall => ({
  name,
  params,
  elementId,
  trigger,
});

const fixtures: Fixture[] = [
  {
    name: "streaming children arrive and leave one pending placeholder",
    spec: tree({
      main: { type: "Stack", children: ["a", "b"] },
      a: { type: "Text", props: { text: "A" } },
    }),
    streaming: true,
    expected: result(["A"], ["pending"], [], ["section"]),
    steps: [
      {
        kind: "update",
        spec: tree({
          main: { type: "Stack", children: ["a", "b"] },
          a: { type: "Text", props: { text: "A" } },
          b: { type: "Text", props: { text: "B" } },
        }),
        expected: result(["A", "B"], ["pending"], [], ["section", "section"]),
      },
      {
        kind: "update",
        streaming: false,
        expected: result(["A", "B"], [], [], ["section", "section"]),
      },
    ],
  },
  {
    name: "invalid props retain the last valid render only while streaming",
    spec: tree({ main: { type: "Text", props: { text: "Valid" } } }),
    streaming: true,
    expected: result(["Valid"], ["pending"], [], ["root"]),
    steps: [
      {
        kind: "update",
        spec: tree({ main: { type: "Text", props: { text: 5 } } }),
        expected: result(["Valid"], ["pending"], [], ["root"]),
      },
      {
        kind: "update",
        streaming: false,
        expected: result([], ["invalid-props"]),
      },
    ],
  },
  {
    name: "unknown component type",
    spec: tree({ main: { type: "Chart" } }),
    expected: result([], ["unknown-type"]),
  },
  {
    name: "cycle through a child",
    spec: tree({ main: { type: "Stack", children: ["main"] } }),
    expected: result([], ["cycle"]),
  },
  {
    name: "throwing component reports its error and renders a placeholder",
    spec: tree({ main: { type: "Boom" } }),
    expected: result(
      [],
      ["error"],
      [],
      [],
      [],
      [{ message: "kaboom", elementId: "main" }],
    ),
  },
  {
    name: "repeat resolves item and index with a stable key",
    spec: tree(
      {
        main: {
          type: "Stack",
          repeat: { path: "/items", key: "id" },
          children: ["row", "toggle"],
        },
        row: {
          type: "Text",
          props: { text: { $template: "${$index}: ${$item/title}" } },
        },
        toggle: { type: "Toggle", props: { checked: { $bindItem: "/done" } } },
      },
      {
        items: [
          { id: "a", title: "Alpha", done: false },
          { id: "b", title: "Beta", done: true },
        ],
      },
    ),
    expected: result(
      ["0: Alpha", "1: Beta"],
      [],
      [],
      ["section", "section", "section", "section"],
      [false, true],
    ),
    steps: [
      {
        kind: "setState",
        path: "/items",
        value: [
          { id: "b", title: "Beta", done: true },
          { id: "a", title: "Alpha", done: false },
        ],
        expected: result(
          ["0: Beta", "1: Alpha"],
          [],
          [],
          ["section", "section", "section", "section"],
          [true, false],
        ),
        retainedInputOrder: [1, 0],
      },
    ],
  },
  {
    name: "named slots follow default children",
    spec: tree({
      main: { type: "Stack", children: ["body"], slots: { footer: ["foot"] } },
      body: { type: "Text", props: { text: "Body" } },
      foot: { type: "Text", props: { text: "Footer" } },
    }),
    expected: result(["Body", "Footer"], [], [], ["section", "footer"]),
  },
  {
    name: "visibility comparisons, conjunction, disjunction, negation, and unknown shapes",
    spec: tree(
      {
        main: {
          type: "Stack",
          children: ["comparison", "and", "or", "not", "unknown"],
        },
        comparison: {
          type: "Text",
          visible: { $state: "/count", gt: 2 },
          props: { text: "Compare" },
        },
        and: {
          type: "Text",
          visible: { $and: [{ $state: "/count", eq: 3 }, true] },
          props: { text: "And" },
        },
        or: {
          type: "Text",
          visible: { $or: [false, { $state: "/count", lt: 4 }] },
          props: { text: "Or" },
        },
        not: {
          type: "Text",
          visible: { not: { $state: "/open" } },
          props: { text: "Not" },
        },
        unknown: {
          type: "Text",
          visible: { mystery: true },
          props: { text: "Hidden" },
        },
      },
      { count: 3, open: false },
    ),
    expected: result(
      ["Compare", "And", "Or", "Not"],
      [],
      [],
      ["section", "section", "section", "section"],
    ),
  },
  {
    name: "template and calculation resolve state",
    spec: tree(
      {
        main: { type: "Stack", children: ["template", "calculation"] },
        template: {
          type: "Text",
          props: { text: { $template: "Count: ${/count}" } },
        },
        calculation: {
          type: "Text",
          props: { text: { $calc: "${/count} * 2 + ' total'" } },
        },
      },
      { count: 3 },
    ),
    expected: result(["Count: 3", "6 total"], [], [], ["section", "section"]),
  },
  {
    name: "conditional expression chooses a branch",
    spec: tree(
      {
        main: {
          type: "Text",
          props: {
            text: {
              $cond: { $state: "/ready" },
              $then: "Ready",
              $else: "Waiting",
            },
          },
        },
      },
      { ready: false },
    ),
    expected: result(["Waiting"], [], [], ["root"]),
    steps: [
      {
        kind: "setState",
        path: "/ready",
        value: true,
        expected: result(["Ready"], [], [], ["root"]),
      },
    ],
  },
  {
    name: "action lists run in order and stop at failure",
    spec: tree({
      main: {
        type: "Button",
        props: { label: "Run" },
        on: {
          press: [
            { action: "first", params: { from: { $event: "/at" } } },
            { action: "fail", params: { step: 2 } },
            { action: "last", params: { step: 3 } },
          ],
        },
      },
    }),
    expected: result(["Run"], [], [], ["root"]),
    steps: [
      {
        kind: "click",
        selector: "button",
        expected: result(
          ["Run"],
          [],
          [
            call("first", { from: 1 }, "main", "press"),
            call("fail", { step: 2 }, "main", "press"),
          ],
          ["root"],
          [],
          [{ message: "action failed", elementId: null }],
        ),
      },
    ],
  },
  {
    name: "bound state writes back from an input",
    spec: tree(
      {
        main: { type: "Stack", children: ["toggle", "status"] },
        toggle: { type: "Toggle", props: { checked: { $bindState: "/on" } } },
        status: {
          type: "Text",
          props: { text: { $template: "Enabled: ${/on}" } },
        },
      },
      { on: false },
    ),
    expected: result(
      ["Enabled: false"],
      [],
      [],
      ["section", "section"],
      [false],
    ),
    steps: [
      {
        kind: "click",
        selector: "input",
        expected: result(
          ["Enabled: true"],
          [],
          [],
          ["section", "section"],
          [true],
        ),
      },
      {
        kind: "setState",
        path: "/on",
        value: false,
        expected: result(
          ["Enabled: false"],
          [],
          [],
          ["section", "section"],
          [false],
        ),
      },
    ],
  },
  {
    name: "watch ignores mount and fires after a state change",
    spec: tree(
      {
        main: {
          type: "Stack",
          children: ["status"],
          watch: {
            "/range": {
              action: "refresh",
              params: { range: { $state: "/range" } },
            },
          },
        },
        status: {
          type: "Text",
          props: { text: { $template: "Range: ${/range}" } },
        },
      },
      { range: "7d" },
    ),
    expected: result(["Range: 7d"], [], [], ["section"]),
    steps: [
      {
        kind: "setState",
        path: "/range",
        value: "30d",
        expected: result(
          ["Range: 30d"],
          [],
          [call("refresh", { range: "30d" }, "main", "/range")],
          ["section"],
        ),
      },
    ],
  },
];

const mounted: ReturnType<typeof createApp>[] = [];
afterEach(() => {
  cleanup();
  for (const app of mounted.splice(0)) app.unmount();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function normalize(
  container: HTMLElement,
  actions: ActionCall[],
  errors: ReportedError[],
): Result {
  return {
    text: [...container.querySelectorAll("p, button")].map(
      (node) => node.textContent ?? "",
    ),
    actions: [...actions],
    inputs: [...container.querySelectorAll("input")].map(
      (node) => node.checked,
    ),
    containers: [...container.querySelectorAll("p, button, input")].map(
      (node) =>
        node.closest("footer")
          ? "footer"
          : node.closest("section")
            ? "section"
            : "root",
    ),
    errors: [...errors],
    placeholders: [
      ...container.querySelectorAll("[data-gf-spec-placeholder]"),
    ].map((node) => node.getAttribute("data-gf-spec-placeholder") ?? ""),
  };
}

describe("React and Vue spec renderer parity", () => {
  it.each(fixtures)("$name", async (fixture) => {
    const reactStore = createStateStore(fixture.spec.state ?? {});
    const vueStore = createStateStore(fixture.spec.state ?? {});
    const reactActions: ActionCall[] = [];
    const vueActions: ActionCall[] = [];
    const reactErrors: ReportedError[] = [];
    const vueErrors: ReportedError[] = [];
    const onError =
      (reports: ReportedError[]) =>
      (error: Error, context: { elementId?: string }) => {
        reports.push({
          message: error.message,
          elementId: context.elementId ?? null,
        });
      };
    const onAction =
      (calls: ActionCall[]) =>
      (
        name: string,
        params: Record<string, unknown>,
        context: { elementId?: string; trigger?: string },
      ) => {
        calls.push(
          call(name, params, context.elementId ?? "", context.trigger ?? ""),
        );
        if (name === "fail") throw new Error("action failed");
      };
    let spec = fixture.spec;
    let streaming = fixture.streaming ?? false;
    const reactProps = () => ({
      catalog,
      components: reactComponents,
      spec,
      state: reactStore,
      streaming,
      onAction: onAction(reactActions),
      onError: onError(reactErrors),
    });
    const vueProps = (): VueSpecRendererProps => ({
      catalog,
      components: vueComponents,
      spec,
      state: vueStore,
      streaming,
      onAction: onAction(vueActions),
      onError: onError(vueErrors),
    });
    const reactView = render(<ReactSpecRenderer {...reactProps()} />);
    const vueContainer = document.createElement("div");
    document.body.append(vueContainer);
    const input = shallowRef(vueProps());
    const app = createApp(
      defineComponent({ setup: () => () => h(VueSpecRenderer, input.value) }),
    );
    app.mount(vueContainer);
    mounted.push(app);
    await nextTick();
    const initialReactInputs = [
      ...reactView.container.querySelectorAll("input"),
    ];
    const initialVueInputs = [...vueContainer.querySelectorAll("input")];

    const check = (expected: Result) => {
      expect(normalize(reactView.container, reactActions, reactErrors)).toEqual(
        expected,
      );
      expect(normalize(vueContainer, vueActions, vueErrors)).toEqual(expected);
      expect(reactErrors).toEqual(vueErrors);
    };
    check(fixture.expected);

    for (const step of fixture.steps ?? []) {
      if (step.kind === "update") {
        spec = step.spec ?? spec;
        streaming = step.streaming ?? streaming;
        reactView.rerender(<ReactSpecRenderer {...reactProps()} />);
        input.value = vueProps();
        await nextTick();
      } else if (step.kind === "click") {
        const reactTarget = reactView.container.querySelector(step.selector);
        const vueTarget = vueContainer.querySelector(step.selector);
        expect(reactTarget).not.toBeNull();
        expect(vueTarget).not.toBeNull();
        await act(async () => {
          fireEvent.click(reactTarget!);
        });
        fireEvent.click(vueTarget!);
        await nextTick();
      } else {
        act(() => reactStore.set(step.path, step.value));
        vueStore.set(step.path, step.value);
        await nextTick();
      }
      check(step.expected);
      if (step.kind === "setState" && step.retainedInputOrder) {
        const reactInputs = [...reactView.container.querySelectorAll("input")];
        const vueInputs = [...vueContainer.querySelectorAll("input")];
        expect(reactInputs).toHaveLength(step.retainedInputOrder.length);
        expect(vueInputs).toHaveLength(step.retainedInputOrder.length);
        step.retainedInputOrder.forEach((index, position) => {
          expect(reactInputs[position]).toBe(initialReactInputs[index]);
          expect(vueInputs[position]).toBe(initialVueInputs[index]);
        });
      }
    }
  });
});

const confirmationCatalog = defineCatalog({
  components: catalog.components,
  actions: {
    refresh: { description: "Reload" },
    deleteItem: { description: "Deletes an item", confirm: true },
  },
});

type ScenarioProps = Pick<
  VueSpecRendererProps,
  | "spec"
  | "catalog"
  | "streaming"
  | "state"
  | "locale"
  | "handlers"
  | "onAction"
  | "confirmAction"
  | "onError"
>;
type ScenarioDriver = {
  mount: (props: ScenarioProps) => {
    container: HTMLElement;
    update: (props: ScenarioProps) => Promise<void>;
  };
  /** Runs `work` and waits for one renderer update. */
  commit: (work: () => void) => Promise<void>;
  /** Action lists can resume after an awaited handler while a confirmation stays pending. */
  flush: (work: () => void) => Promise<void>;
};

const scenarioDrivers = {
  React: {
    mount(props) {
      const content = (input: ScenarioProps) => (
        <ReactSpecRenderer {...input} components={reactComponents} />
      );
      const view = render(content(props));
      return {
        container: view.container,
        update: async (next) => view.rerender(content(next)),
      };
    },
    commit: async (work) => {
      act(work);
    },
    flush: async (work) => {
      await act(async () => work());
    },
  },
  Vue: {
    mount(props) {
      const container = document.createElement("div");
      document.body.append(container);
      const input = shallowRef(props);
      const app = createApp(
        defineComponent({
          setup: () => () =>
            h(VueSpecRenderer, {
              ...input.value,
              components: vueComponents,
            }),
        }),
      );
      app.mount(container);
      mounted.push(app);
      return {
        container,
        update: async (next) => {
          input.value = next;
          await nextTick();
        },
      };
    },
    commit: async (work) => {
      work();
      await nextTick();
    },
    flush: async (work) => {
      work();
      // The action list can resume after Vue's next tick for each awaited handler.
      await new Promise<void>((resolve) => setImmediate(resolve));
    },
  },
} satisfies Record<string, ScenarioDriver>;

const clickDelete = (container: HTMLElement) =>
  getByRole(container, "button", { name: "Delete" }).click();

const placeholders = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-gf-spec-placeholder]")].map((node) => [
    node.getAttribute("data-gf-spec-placeholder"),
    node.textContent,
  ]);

const picture = (src: unknown, state?: Spec["state"]) =>
  tree({ main: { type: "Picture", props: { src } } }, state);

const photoTools = () =>
  Object.assign(Object.create(null), {
    photos: ["https://example.com/bridge.jpg"],
  });

const scenarios: {
  name: string;
  run: (driver: ScenarioDriver) => Promise<void>;
}[] = [
  {
    name: "confirms protected actions, then stops a declined list without an error",
    async run({ mount, flush }) {
      const calls: string[] = [];
      const confirmAction = vi.fn(async () => {
        calls.push("confirm");
        return true;
      });
      const deleteItem = vi.fn(() => calls.push("delete"));
      const onError = vi.fn();
      const store = createStateStore();
      const props: ScenarioProps = {
        catalog: confirmationCatalog,
        spec: tree({
          main: {
            type: "Button",
            props: { label: "Delete" },
            on: {
              press: [
                { action: "refresh" },
                { action: "deleteItem", params: { id: { $event: "/at" } } },
                { action: "setState", params: { path: "/done", value: true } },
              ],
            },
          },
        }),
        state: store,
        handlers: { refresh: () => calls.push("refresh"), deleteItem },
        onError,
      };
      const view = mount({ ...props, confirmAction });
      await flush(() => clickDelete(view.container));
      expect(store.get("/done")).toBe(true);
      expect(calls).toEqual(["refresh", "confirm", "delete"]);
      expect(confirmAction).toHaveBeenCalledExactlyOnceWith({
        action: "deleteItem",
        params: { id: 1 },
        elementId: "main",
      });

      await flush(() => store.set("/done", false));
      calls.length = 0;
      await view.update({ ...props, confirmAction: () => false });
      await flush(() => clickDelete(view.container));
      expect(calls).toEqual(["refresh"]);
      expect(deleteItem).toHaveBeenCalledTimes(1);
      expect(store.get("/done")).toBe(false);
      expect(onError).not.toHaveBeenCalled();

      await view.update(props);
      await flush(() => clickDelete(view.container));
      expect(onError).toHaveBeenCalledOnce();
      expect(deleteItem).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0]?.[0].message).toContain("confirm option");
    },
  },
  {
    name: "runs the confirmed action when its binding changes while approval is pending",
    async run({ mount, flush }) {
      let approve!: (approved: boolean) => void;
      const approval = new Promise<boolean>((resolve) => {
        approve = resolve;
      });
      const confirmAction = vi.fn(() => approval);
      const deleteItem = vi.fn();
      const refresh = vi.fn();
      const binding = { action: "deleteItem", params: { id: 7 } };
      const view = mount({
        catalog: confirmationCatalog,
        handlers: { deleteItem, refresh },
        confirmAction,
        spec: tree({
          main: {
            type: "Button",
            props: { label: "Delete" },
            on: { press: binding },
          },
        }),
      });
      await flush(() => clickDelete(view.container));
      expect(confirmAction).toHaveBeenCalledExactlyOnceWith({
        action: "deleteItem",
        params: { id: 7 },
        elementId: "main",
      });
      expect(deleteItem).not.toHaveBeenCalled();
      binding.action = "refresh";
      await flush(() => approve(true));
      expect(deleteItem).toHaveBeenCalledExactlyOnceWith(
        { id: 7 },
        expect.objectContaining({ elementId: "main", kind: "event" }),
      );
      expect(refresh).not.toHaveBeenCalled();
    },
  },
  {
    name: "never confirms a protected watch action",
    async run({ mount, flush }) {
      const confirmAction = vi.fn(() => true);
      const deleteItem = vi.fn();
      const onError = vi.fn();
      const store = createStateStore({ value: 0 });
      mount({
        catalog: confirmationCatalog,
        state: store,
        handlers: { deleteItem },
        confirmAction,
        onError,
        spec: tree({
          main: {
            type: "Stack",
            watch: { "/value": { action: "deleteItem" } },
          },
        }),
      });
      await flush(() => store.set("/value", 1));
      expect(confirmAction).not.toHaveBeenCalled();
      expect(deleteItem).not.toHaveBeenCalled();
      expect(onError.mock.calls[0]?.[0].message).toContain("user event");
    },
  },
  {
    name: "does not stand an element of another type in for one that is still invalid",
    async run({ mount }) {
      const view = mount({
        catalog,
        spec: tree({ main: { type: "Text", props: { text: "Hi" } } }),
        streaming: true,
      });
      expect(view.container.querySelector("p")?.textContent).toBe("Hi");
      await view.update({ catalog, spec: picture(5), streaming: true });
      expect(view.container.querySelector("p")).toBeNull();
      expect(view.container.querySelector("img")).toBeNull();
    },
  },
  {
    name: "does not carry accepted props over to an element's new type",
    async run({ mount }) {
      const tools = photoTools();
      const view = mount({
        catalog,
        spec: tree(
          { main: { type: "Text", props: { text: "Hi" } } },
          { tools },
        ),
        streaming: true,
      });
      expect(view.container.querySelector("p")?.textContent).toBe("Hi");
      await view.update({
        catalog,
        spec: picture({ $state: "/tools" }, { tools }),
        streaming: true,
      });
      expect(view.container.querySelector("p")).toBeNull();
      expect(view.container.querySelector("img")).toBeNull();
    },
  },
  {
    name: "keeps an element's last accepted props while a bound value streams",
    async run({ mount }) {
      const tools = photoTools();
      const view = mount({
        catalog,
        spec: picture("https://example.com/first.jpg", { tools }),
        streaming: true,
      });
      await view.update({
        catalog,
        spec: picture({ $state: "/tools" }, { tools }),
        streaming: true,
      });
      expect(view.container.querySelector("img")?.getAttribute("src")).toBe(
        "https://example.com/first.jpg",
      );
      await view.update({
        catalog,
        spec: picture({ $state: "/tools" }, { tools }),
      });
      expect(view.container.querySelector("img")).toBeNull();
      expect(
        view.container.querySelector(
          '[data-gf-spec-placeholder="invalid-props"]',
        ),
      ).not.toBeNull();
    },
  },
  {
    name: "waits for a primitive prop to resolve while streaming",
    async run({ mount }) {
      const tools = photoTools();
      const view = mount({
        catalog,
        spec: picture({ $state: "/tools" }, { tools }),
        streaming: true,
      });
      expect(
        [...view.container.querySelectorAll("[data-gf-spec-placeholder]")].map(
          (node) => node.getAttribute("data-gf-spec-placeholder"),
        ),
      ).toEqual(["pending"]);
      expect(view.container.querySelector("img")).toBeNull();

      await view.update({
        catalog,
        spec: picture({ $state: "/tools/photos/0" }, { tools }),
      });
      expect(view.container.querySelector("img")?.getAttribute("src")).toBe(
        "https://example.com/bridge.jpg",
      );
    },
  },
  {
    name: "shows invalid props when a primitive prop resolves to an object",
    async run({ mount }) {
      const { container } = mount({
        catalog,
        spec: picture({ $state: "/tools" }, { tools: photoTools() }),
      });
      expect(
        container.querySelector('[data-gf-spec-placeholder="invalid-props"]')
          ?.textContent,
      ).toBe("Picture: src expected string, got object");
    },
  },
  {
    name: "shows invalid props when a bound value breaks the prop schema",
    async run({ mount }) {
      const { container } = mount({
        catalog,
        spec: picture({ $state: "/src" }, { src: 5 }),
      });
      expect(
        container.querySelector('[data-gf-spec-placeholder="invalid-props"]')
          ?.textContent,
      ).toBe("Picture: src expected string, got integer");
      expect(container.querySelector("img")).toBeNull();
    },
  },
  {
    name: "revalidates the same element when the host changes catalogs",
    async run({ mount }) {
      const spec = tree({ main: { type: "Text", props: { text: "Hi" } } });
      const restricted = defineCatalog({
        components: {
          Text: {
            description: "Text",
            props: {
              type: "object",
              properties: { text: { type: "string", enum: ["Bye"] } },
            },
          },
        },
      });
      const view = mount({ catalog, spec });
      const text = () => view.container.querySelector("p")?.textContent;
      expect(text()).toBe("Hi");

      await view.update({ spec, catalog: restricted });
      expect(text()).toBeUndefined();
      expect(
        view.container.querySelector(
          '[data-gf-spec-placeholder="invalid-props"]',
        ),
      ).not.toBeNull();

      await view.update({ catalog, spec });
      expect(text()).toBe("Hi");
    },
  },
  {
    name: "preserves each occurrence of a repeated child id during a reorder",
    async run({ mount }) {
      const reordered = (children: string[]) =>
        tree({
          main: { type: "Stack", children },
          a: { type: "Text", props: { text: "A" } },
          b: { type: "Text", props: { text: "B" } },
        });
      const view = mount({ catalog, spec: reordered(["a", "a", "a", "b"]) });
      const nodes = () => [...view.container.querySelectorAll("p")];
      const before = nodes();
      expect(view.container.textContent).toBe("AAAB");

      await view.update({ catalog, spec: reordered(["b", "a", "a", "a"]) });
      expect(view.container.textContent).toBe("BAAA");
      expect(nodes().map((node) => before.indexOf(node))).toEqual([3, 0, 1, 2]);
    },
  },
  {
    name: "names the component when catalog validation throws on literal props",
    async run({ mount, flush }) {
      const brokenCatalog = defineCatalog({
        components: {
          Text: {
            description: "Text",
            props: {
              type: "object",
              get properties(): never {
                throw new Error("schema broke");
              },
            },
          },
        },
      });
      const { container } = mount({
        spec: tree({ main: { type: "Text", props: { text: "Hi" } } }),
        catalog: brokenCatalog,
      });
      await flush(() => {});
      expect(
        container.querySelector('[data-gf-spec-placeholder="error"]')
          ?.textContent,
      ).toBe("Text failed: schema broke");
    },
  },
  {
    name: "shows an element's problem only once the spec stops streaming",
    async run({ mount }) {
      const { spec: broken } = parseSpecStream(
        JSON.stringify({
          root: "main",
          elements: {
            main: { type: "Stack", children: ["a", "b", "c", "d"] },
            a: { type: "Text", props: { text: 5 } },
            b: { type: "Nope" },
            c: null,
            d: {},
          },
        }),
      );
      const view = mount({ catalog, spec: broken, streaming: true });
      const reasons = () =>
        [...view.container.querySelectorAll("[data-gf-spec-placeholder]")].map(
          (node) => node.getAttribute("data-gf-spec-placeholder"),
        );
      expect(reasons()).toEqual(["pending"]);
      await view.update({ catalog, spec: broken });
      expect(reasons()).toEqual([
        "invalid-props",
        "unknown-type",
        "missing",
        "missing",
      ]);
    },
  },
  {
    name: "shows one pending placeholder after the spec while it streams",
    async run({ mount }) {
      const streamed = (elements: Spec["elements"]) =>
        tree({
          main: {
            type: "Stack",
            children: ["a", "b", "c"],
            slots: { footer: ["f"] },
          },
          a: { type: "Text", props: { text: "A" } },
          ...elements,
        });
      const complete = streamed({
        b: { type: "Text", props: { text: "B" } },
        c: { type: "Text", props: { text: "C" } },
        f: { type: "Text", props: { text: "F" } },
      });
      const view = mount({ catalog, spec: streamed({}), streaming: true });
      const pending = () =>
        view.container.querySelectorAll('[data-gf-spec-placeholder="pending"]');
      expect(pending()).toHaveLength(1);
      expect(pending()[0]?.getAttribute("aria-hidden")).toBe("true");
      expect(pending()[0]?.previousElementSibling?.tagName).toBe("SECTION");
      expect(view.container.querySelector("section")?.textContent).toBe("A");

      await view.update({ catalog, spec: complete, streaming: true });
      expect(pending()).toHaveLength(1);

      await view.update({ catalog, spec: streamed({}) });
      expect(pending()).toHaveLength(0);
      expect(
        view.container.querySelectorAll('[data-gf-spec-placeholder="missing"]'),
      ).toHaveLength(3);
    },
  },
  {
    name: "keeps the previous tree when streaming replaces it with an oversized spec",
    async run({ mount }) {
      const spec = tree({
        main: { type: "Text", props: { text: "Still here" } },
      });
      const oversized: Spec = {
        root: "replacement",
        elements: {
          replacement: {
            type: "Stack",
            children: Array<string>(5001).fill("row"),
          },
          row: { type: "Text", props: { text: "New row" } },
        },
      };
      const view = mount({ catalog, spec, streaming: true });
      await view.update({ catalog, spec: oversized, streaming: true });
      expect(view.container.querySelector("p")?.textContent).toBe("Still here");

      await view.update({ catalog, spec: oversized });
      expect(view.container.querySelector("p")).toBeNull();
      expect(
        view.container.querySelector('[data-gf-spec-placeholder="too-large"]'),
      ).not.toBeNull();
    },
  },
  {
    name: "shows a pending placeholder until the root arrives",
    async run({ mount }) {
      const empty: Spec = { root: "", elements: {} };
      const view = mount({ catalog, spec: empty, streaming: true });
      expect(
        view.container.querySelectorAll('[data-gf-spec-placeholder="pending"]'),
      ).toHaveLength(1);
      await view.update({ catalog, spec: empty });
      expect(
        view.container.querySelector("[data-gf-spec-placeholder]"),
      ).toBeNull();
    },
  },
  ...[
    { children: [], copies: 5000, title: "[]" },
    { children: ["missing"], copies: 100, title: "[ 'missing' ]" },
    { children: ["main"], copies: 100, title: "[ 'main' ]" },
    {
      children: ["missing", "main"],
      copies: 100,
      title: "[ 'missing', 'main' ]",
    },
    { children: ["invalid"], copies: 100, title: "[ 'invalid' ]" },
  ].map(({ children, copies, title }) => ({
    name: `bounds repeat expansion for ${title} children`,
    async run({ mount }: ScenarioDriver) {
      const repeated = tree(
        {
          main: {
            type: "Stack",
            repeat: { path: "/items" },
            children: Array.from({ length: 50 }, () => children).flat(),
          },
          invalid: { props: {} } as never,
        },
        { items: Array(copies).fill(null) },
      );
      const view = mount({ spec: repeated });
      expect(view.container.querySelectorAll("section")).toHaveLength(0);
      expect(
        view.container.querySelectorAll(
          '[data-gf-spec-placeholder="too-large"]',
        ),
      ).toHaveLength(1);

      await view.update({ spec: repeated, streaming: true });
      expect(view.container.querySelectorAll("section")).toHaveLength(0);
      expect(
        view.container.querySelectorAll('[data-gf-spec-placeholder="pending"]'),
      ).toHaveLength(1);
    },
  })),
  {
    name: "keeps the last fitting tree while streaming and replaces oversized nested repeats with one placeholder",
    async run({ mount, commit }) {
      const nested = tree({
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
        leaf: { type: "Text", props: { text: "Safe" } },
      });
      const state = createStateStore({ items: [1] });
      const view = mount({ spec: nested, state, streaming: true });
      expect(view.container.querySelectorAll("p")).toHaveLength(1);

      await commit(() => state.set("/items", Array(200).fill(1)));
      expect(view.container.querySelectorAll("p")).toHaveLength(1);
      expect(
        view.container.querySelector('[data-gf-spec-placeholder="too-large"]'),
      ).toBeNull();

      await view.update({ spec: nested, state });
      expect(view.container.querySelectorAll("p")).toHaveLength(0);
      expect(
        view.container.querySelectorAll(
          '[data-gf-spec-placeholder="too-large"]',
        ),
      ).toHaveLength(1);
    },
  },
  {
    name: "runs the watches of more than 50 elements for one change",
    async run({ mount, commit }) {
      const onError = vi.fn();
      const store = createStateStore({ page: 0, seen: {} });
      const ids = Array.from({ length: 60 }, (_, index) => `item${index}`);
      mount({
        catalog,
        state: store,
        onError,
        spec: tree({
          main: { type: "Stack", children: ids },
          ...Object.fromEntries(
            ids.map((id) => [
              id,
              {
                type: "Stack",
                watch: {
                  "/page": {
                    action: "setState",
                    params: { path: `/seen/${id}`, value: { $state: "/page" } },
                  },
                },
              },
            ]),
          ),
        }),
      });
      await commit(() => store.set("/page", 1));
      expect(store.get("/seen")).toEqual(
        Object.fromEntries(ids.map((id) => [id, 1])),
      );
      expect(onError).not.toHaveBeenCalled();
    },
  },
  {
    name: "does not dispatch a watch for streamed model state writes",
    async run({ mount, commit }) {
      const refresh = vi.fn();
      const draw = (x: number): ScenarioProps => ({
        handlers: { refresh },
        spec: tree(
          {
            main: {
              type: "Stack",
              watch: { "/x": { action: "refresh" } },
              children: ["value", "write"],
            },
            value: { type: "Text", props: { text: { $template: "${/x}" } } },
            write: {
              type: "Button",
              props: { label: "Write" },
              on: {
                press: { action: "setState", params: { path: "/x", value: 3 } },
              },
            },
          },
          { x },
        ),
        streaming: true,
      });
      const view = mount(draw(0));
      const value = () => view.container.querySelector("p")?.textContent;
      expect(value()).toBe("0");
      await view.update(draw(1));
      expect(value()).toBe("1");
      await view.update(draw(2));
      expect(value()).toBe("2");
      expect(refresh).not.toHaveBeenCalled();

      await commit(() => view.container.querySelector("button")!.click());
      expect(value()).toBe("3");
      expect(refresh).toHaveBeenCalledExactlyOnceWith(
        {},
        expect.objectContaining({ trigger: "/x", kind: "watch" }),
      );
    },
  },
  ...[
    { watchPath: "/x/value", writePath: "/x", value: { value: 1 } },
    { watchPath: "/x", writePath: "/x/value", value: 1 },
    { watchPath: "", writePath: "/x/value", value: 1 },
  ].map(({ watchPath, writePath, value }) => ({
    name: `dispatches a ${watchPath} watch for a ${writePath} write`,
    async run({ mount, commit }: ScenarioDriver) {
      const store = createStateStore({ x: { value: 0 } });
      const refresh = vi.fn();
      mount({
        state: store,
        handlers: { refresh },
        spec: tree({
          main: {
            type: "Stack",
            watch: { [watchPath]: { action: "refresh" } },
          },
        }),
      });
      await commit(() => store.set(writePath, value));
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(refresh).toHaveBeenCalledWith(
        {},
        expect.objectContaining({ trigger: watchPath }),
      );
    },
  })),
  ...[
    { writePath: "/items/0", watchPath: "/items/1", items: ["a", "a", "b"] },
    { writePath: "/items/-", watchPath: "/items/2", items: ["a", "b", "a"] },
  ].map(({ writePath, watchPath, items }) => ({
    name: `dispatches changed array index watches after a ${writePath} insert`,
    async run({ mount, commit }: ScenarioDriver) {
      const store = createStateStore({ items: ["a", "b"] });
      const refresh = vi.fn();
      const unchanged = vi.fn();
      mount({
        state: store,
        handlers: { refresh, unchanged },
        spec: tree({
          main: {
            type: "Stack",
            watch: {
              [watchPath]: {
                action: "refresh",
                params: { value: { $state: watchPath } },
              },
              "/items/0": { action: "unchanged" },
            },
          },
        }),
      });
      expect(refresh).not.toHaveBeenCalled();
      await commit(() => store.set(writePath, "a"));
      expect(store.get("/items")).toEqual(items);
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(refresh).toHaveBeenCalledWith(
        { value: "a" },
        expect.objectContaining({ trigger: watchPath, kind: "watch" }),
      );
      expect(unchanged).not.toHaveBeenCalled();
    },
  })),
  {
    name: "keeps watch dispatch for stores outside createStateStore",
    async run({ mount, commit }) {
      const store = { ...createStateStore({ x: 0 }) };
      const refresh = vi.fn();
      mount({
        state: store,
        handlers: { refresh },
        spec: tree({
          main: { type: "Stack", watch: { "/x": { action: "refresh" } } },
        }),
      });
      await commit(() => store.seed({ x: 1 }));
      expect(refresh).toHaveBeenCalledTimes(1);
    },
  },
  {
    name: "does not dispatch a watch when the store is swapped for another createStateStore store",
    async run({ mount, commit }) {
      const refresh = vi.fn();
      const draw = (state: SpecStateStore): ScenarioProps => ({
        state,
        handlers: { refresh },
        spec: tree({
          main: { type: "Stack", watch: { "/x": { action: "refresh" } } },
        }),
      });
      const first = createStateStore({ x: 0 });
      const second = createStateStore({ x: 0 });
      second.set("/x", 1);
      const view = mount(draw(first));
      await view.update(draw(second));
      await view.update(draw(first));
      await view.update(draw(second));
      expect(refresh).not.toHaveBeenCalled();

      await commit(() => second.set("/x", 2));
      expect(refresh).toHaveBeenCalledTimes(1);
    },
  },
  {
    name: "formats props and action params with the host locale",
    async run({ mount, commit }) {
      const { container } = mount({
        locale: "de-DE",
        spec: tree(
          {
            main: { type: "Stack", children: ["amount", "save", "saved"] },
            amount: {
              type: "Text",
              props: { text: { $calc: "number(1234.5)" } },
            },
            save: {
              type: "Button",
              props: { label: "Save" },
              on: {
                press: {
                  action: "setState",
                  params: {
                    path: "/saved",
                    value: { $calc: "number(1234.5)" },
                  },
                },
              },
            },
            saved: { type: "Text", props: { text: { $state: "/saved" } } },
          },
          { saved: "" },
        ),
      });
      expect(container.textContent).toBe("1.234,5Save");
      await commit(() => container.querySelector("button")!.click());
      expect(container.textContent).toBe("1.234,5Save1.234,5");
    },
  },
  {
    name: "runs a watch for a write made while the last fitting tree is shown",
    async run({ mount, commit }) {
      const onAction = vi.fn();
      const state = createStateStore({ x: "a", items: [1] });
      const { container } = mount({
        state,
        onAction,
        streaming: true,
        spec: tree({
          main: { type: "Stack", children: ["label", "grid"] },
          label: {
            type: "Text",
            props: { text: { $state: "/x" } },
            watch: { "/x": { action: "refresh" } },
          },
          grid: {
            type: "Stack",
            repeat: { path: "/items" },
            children: ["row"],
          },
          row: {
            type: "Stack",
            repeat: { path: "/items" },
            children: ["leaf"],
          },
          leaf: { type: "Text", props: { text: "Cell" } },
        }),
      });
      const texts = () =>
        [...container.querySelectorAll("p")].map((node) => node.textContent);
      expect(texts()).toEqual(["a", "Cell"]);
      await commit(() => state.set("/items", Array(100).fill(1)));
      await commit(() => state.set("/x", "b"));
      expect(texts()).toEqual(["a", "Cell"]);
      expect(onAction).not.toHaveBeenCalled();

      await commit(() => state.set("/items", [1]));
      expect(texts()).toEqual(["b", "Cell"]);
      expect(onAction).toHaveBeenCalledExactlyOnceWith(
        "refresh",
        {},
        expect.objectContaining({
          elementId: "label",
          trigger: "/x",
          kind: "watch",
        }),
      );
    },
  },
  {
    name: "renders expressions, default and named slots, visibility, and event setState",
    async run({ mount, commit }) {
      const { container } = mount({
        catalog,
        spec: tree(
          {
            main: {
              type: "Stack",
              children: ["label", "inc"],
              slots: { footer: ["more"] },
            },
            label: {
              type: "Text",
              props: { text: { $template: "Count: ${/count}" } },
            },
            inc: {
              type: "Button",
              props: { label: "Add" },
              on: {
                press: {
                  action: "setState",
                  params: { path: "/count", value: 5 },
                },
              },
            },
            more: {
              type: "Text",
              visible: { $state: "/count", gt: 0 },
              props: { text: "Positive" },
            },
          },
          { count: 0 },
        ),
      });
      expect(container.textContent).toBe("Count: 0Add");
      await commit(() => container.querySelector("button")!.click());
      expect(container.textContent).toBe("Count: 5AddPositive");
      expect(container.querySelector("footer")?.textContent).toBe("Positive");
    },
  },
  {
    name: "writes repeated bindings under the empty-string state key",
    async run({ mount, commit }) {
      const store = createStateStore({ "": [{ value: false }] });
      const { container } = mount({
        catalog,
        state: store,
        spec: tree({
          main: { type: "Stack", repeat: { path: "/" }, children: ["item"] },
          item: {
            type: "Toggle",
            props: { checked: { $bindItem: "/value" } },
          },
        }),
      });
      await commit(() => container.querySelector("input")!.click());
      expect(store.get("//0/value")).toBe(true);
      expect(store.get("/0")).toBeUndefined();
    },
  },
  ...[
    { form: "plain", path: "", visible: {}, open: true },
    { form: "not", path: "/not", visible: { not: {} }, open: false },
    {
      form: "$cond",
      path: "/$cond",
      visible: { $cond: {}, $then: false, $else: true },
      open: false,
    },
  ].map(({ form, path, visible, open }) => ({
    name: `hides an unfinished visibility condition until streamed state enables it (form: ${form})`,
    async run({ mount }: ScenarioDriver) {
      const stream = createSpecStream({
        initial: tree(
          {
            main: { type: "Button", props: { label: "Continue" }, visible },
          },
          { open: !open },
        ),
      });
      const push = (patch: Record<string, unknown>) =>
        stream.push(`${JSON.stringify(patch)}\n`);
      const view = mount({ spec: stream.spec, streaming: true });
      const button = () => view.container.querySelector("button")?.textContent;
      expect(button()).toBeUndefined();

      push({
        op: "add",
        path: `/elements/main/visible${path}/$state`,
        value: "/open",
      });
      await view.update({ spec: stream.spec, streaming: true });
      expect(button()).toBeUndefined();

      push({ op: "replace", path: "/state/open", value: open });
      await view.update({ spec: stream.spec, streaming: true });
      expect(button()).toBe("Continue");

      push({ op: "replace", path: "/state/open", value: !open });
      await view.update({ spec: stream.spec });
      expect(button()).toBeUndefined();
    },
  })),
  {
    name: "renders placeholders and reports each element error once",
    async run({ mount, commit }) {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const onError = vi.fn();
      const { container } = mount({
        catalog,
        onError,
        spec: tree({
          main: {
            type: "Stack",
            children: ["unknown", "bad", "missing", "boom", "main"],
          },
          unknown: { type: "Chart" },
          bad: { type: "Text", props: { text: 4 } },
          boom: { type: "Boom" },
        }),
      });
      await commit(() => {});
      expect(placeholders(container)).toEqual([
        ["unknown-type", 'Unknown component "Chart"'],
        ["invalid-props", "Text: text expected string, got integer"],
        ["missing", 'Missing element "missing"'],
        ["error", "Boom failed: kaboom"],
        ["cycle", '"main" contains itself'],
      ]);
      expect(onError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ message: "kaboom" }),
        { elementId: "boom" },
      );
    },
  },
  {
    name: "renders a placeholder for an element whose props validation throws",
    async run({ mount, commit }) {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const onError = vi.fn();
      const throwing = defineCatalog({
        components: {
          ...catalog.components,
          Picture: {
            description: "Validated by a schema that throws",
            props: {
              type: "object",
              get properties(): never {
                throw new Error("schema broke");
              },
            },
          },
        },
      });
      const nested = mount({
        catalog: throwing,
        onError,
        spec: tree({
          main: { type: "Stack", children: ["strict", "text"] },
          strict: { type: "Picture" },
          text: { type: "Text", props: { text: "Shown" } },
        }),
      });
      await commit(() => {});
      expect(placeholders(nested.container)).toEqual([
        ["error", "Picture failed: schema broke"],
      ]);
      expect(nested.container.querySelector("section > p")?.textContent).toBe(
        "Shown",
      );
      expect(onError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ message: "schema broke" }),
        { elementId: "strict" },
      );

      const root = mount({
        catalog: throwing,
        spec: tree({ main: { type: "Picture" } }),
      });
      await commit(() => {});
      expect(placeholders(root.container)).toEqual([
        ["error", "Picture failed: schema broke"],
      ]);
    },
  },
  {
    name: "shows pending children and re-seeds while preserving user writes",
    async run({ mount, commit }) {
      const first = tree(
        {
          main: { type: "Stack", children: ["t", "toggle"] },
          toggle: { type: "Toggle", props: { checked: { $bindState: "/on" } } },
        },
        { on: false },
      );
      const view = mount({ catalog, spec: first, streaming: true });
      const checked = () => view.container.querySelector("input")?.checked;
      expect(
        view.container.querySelector('[data-gf-spec-placeholder="pending"]'),
      ).not.toBeNull();
      expect(checked()).toBe(false);
      await commit(() => view.container.querySelector("input")!.click());
      expect(checked()).toBe(true);

      await view.update({
        catalog,
        spec: tree(
          {
            ...first.elements,
            t: { type: "Text", props: { text: { $state: "/label" } } },
          },
          { on: false, label: "Streamed" },
        ),
      });
      expect(view.container.textContent).toBe("Streamed");
      expect(checked()).toBe(true);
    },
  },
  {
    name: "runs watch actions when a watched value changes",
    async run({ mount, commit }) {
      const refresh = vi.fn();
      const store = createStateStore({ range: "7d" });
      mount({
        catalog,
        state: store,
        handlers: { refresh },
        spec: tree({
          main: {
            type: "Stack",
            watch: {
              "/range": {
                action: "refresh",
                params: { range: { $state: "/range" } },
              },
            },
          },
        }),
      });
      expect(refresh).not.toHaveBeenCalled();
      await commit(() => store.set("/range", "30d"));
      expect(refresh).toHaveBeenCalledExactlyOnceWith(
        { range: "30d" },
        expect.objectContaining({ trigger: "/range" }),
      );
    },
  },
  {
    name: "dispatches a watched set batched with a seed and compares later sets with the seeded value",
    async run({ mount, commit }) {
      const store = createStateStore({ x: 0 });
      const refresh = vi.fn();
      mount({
        state: store,
        handlers: { refresh },
        streaming: true,
        spec: tree({
          main: { type: "Stack", watch: { "/x": { action: "refresh" } } },
        }),
      });
      await commit(() => store.seed({ x: 1 }));
      expect(store.get("/x")).toBe(1);
      expect(refresh).not.toHaveBeenCalled();

      await commit(() => {
        store.set("/x", 2);
        store.seed({ x: 3 });
      });
      expect(store.get("/x")).toBe(2);
      expect(refresh).toHaveBeenCalledTimes(1);

      await commit(() => store.seed({ x: 4 }));
      expect(refresh).toHaveBeenCalledTimes(1);
      await commit(() => store.set("/x", 5));
      expect(refresh).toHaveBeenCalledTimes(2);
    },
  },
  ...["/y", "/xy"].map((writePath) => ({
    name: `does not dispatch an unrelated ${writePath} set batched with a watched seed`,
    async run({ mount, commit }: ScenarioDriver) {
      const store = createStateStore({ x: 0, y: 0, xy: 0 });
      const refresh = vi.fn();
      mount({
        state: store,
        handlers: { refresh },
        spec: tree({
          main: { type: "Stack", watch: { "/x": { action: "refresh" } } },
        }),
      });
      await commit(() => {
        store.set(writePath, 1);
        store.seed({ x: 2, y: 0, xy: 0 });
      });
      expect(store.get("/x")).toBe(2);
      expect(refresh).not.toHaveBeenCalled();

      await commit(() => store.set("/x", 3));
      expect(refresh).toHaveBeenCalledTimes(1);
    },
  })),
];

for (const [framework, driver] of Object.entries(scenarioDrivers)) {
  describe(`${framework} SpecRenderer scenarios`, () => {
    for (const { name, run } of scenarios) it(name, () => run(driver));
  });
}
