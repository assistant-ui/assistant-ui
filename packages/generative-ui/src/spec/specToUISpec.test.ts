import { describe, expect, it } from "vitest";
import {
  createSpecStream,
  type Spec,
  type SpecElement,
} from "generative-frame/spec";
import { toSlackBlocks } from "../slack/toSlackBlocks";
import { toAdaptiveCard } from "../teams/toAdaptiveCard";
import { specToUISpec } from "./specToUISpec";

const order: Spec = {
  root: "card",
  elements: {
    card: {
      type: "Card",
      props: { title: { $template: "Order for ${/name}" } },
      children: ["size", "extras", "order"],
    },
    size: {
      type: "Select",
      props: {
        label: "Size",
        options: [
          { label: "Small", value: "S" },
          { label: "Medium", value: "M" },
        ],
        defaultValue: { $bindState: "/size" },
      },
    },
    extras: {
      type: "Text",
      props: { value: "Extras" },
      visible: { $state: "/extras", gt: 0 },
    },
    order: {
      type: "Button",
      props: { label: "Order" },
      on: {
        press: [
          { action: "setState", params: { path: "/sent", value: true } },
          {
            action: "order",
            params: {
              size: { $state: "/size" },
              name: { $state: "/name" },
              qty: { $calc: "${/qty} + 1" },
              picked: { $event: "" },
            },
          },
        ],
      },
    },
  },
  state: { name: "Ada", size: "M", qty: 1, extras: 0 },
};

describe("specToUISpec", () => {
  it("converts each streamed spec update for Slack and Teams without missing children", () => {
    const complete: Spec = {
      root: "card",
      elements: {
        card: {
          type: "Card",
          props: { title: "Progress" },
          children: ["first", "second"],
        },
        first: { type: "Text", props: { value: "First" } },
        second: { type: "Text", props: { value: "Second" } },
      },
      state: {},
    };
    const patches = [
      { op: "add", path: "/root", value: complete.root },
      { op: "add", path: "/elements/card", value: complete.elements.card },
      { op: "add", path: "/elements/first", value: complete.elements.first },
      { op: "add", path: "/elements/second", value: complete.elements.second },
    ];
    const stream = createSpecStream();
    const slackResults = [];
    const teamsResults = [];

    for (const [index, patch] of patches.entries()) {
      const update = stream.push(`${JSON.stringify(patch)}\n`);
      expect(update.errors).toEqual([]);
      const tree = specToUISpec(update.spec);
      expect(tree).toEqual(
        index === 0
          ? []
          : {
              $type: "Card",
              title: "Progress",
              ...(index >= 2
                ? {
                    children: [
                      { $type: "Text", value: "First" },
                      ...(index >= 3
                        ? [{ $type: "Text", value: "Second" }]
                        : []),
                    ],
                  }
                : {}),
            },
      );
      slackResults.push(toSlackBlocks(tree));
      teamsResults.push(toAdaptiveCard(tree));
    }

    expect(slackResults[0]?.blocks).toEqual([]);
    expect(teamsResults[0]?.card.body).toEqual([]);
    expect(JSON.stringify(slackResults[2]?.blocks)).toContain("First");
    expect(JSON.stringify(teamsResults[2]?.card)).toContain("First");
    expect(JSON.stringify(slackResults[2]?.blocks)).not.toContain("Second");
    expect(JSON.stringify(teamsResults[2]?.card)).not.toContain("Second");
    expect(stream.result().spec).toEqual(complete);
    expect(slackResults[3]?.blocks).toEqual(
      toSlackBlocks(specToUISpec(complete)).blocks,
    );
    expect(teamsResults[3]?.card).toEqual(
      toAdaptiveCard(specToUISpec(complete)).card,
    );
  });

  it("maps a spec onto the present tree for one state", () => {
    expect(specToUISpec(order)).toEqual({
      $type: "Card",
      title: "Order for Ada",
      children: [
        {
          $type: "Select",
          label: "Size",
          options: [
            { label: "Small", value: "S" },
            { label: "Medium", value: "M" },
          ],
          defaultValue: "M",
          name: "size",
        },
        {
          $type: "Button",
          label: "Order",
          $action: {
            type: "order",
            size: { $field: "size", fallback: "M" },
            name: "Ada",
            qty: 2,
          },
        },
      ],
    });
    expect(
      specToUISpec(order, { state: { ...order.state, size: "S", extras: 2 } }),
    ).toMatchObject({
      children: [
        { $type: "Select", defaultValue: "S" },
        { $type: "Text", value: "Extras" },
        { $type: "Button" },
      ],
    });
  });

  it("lets Slack and Teams actions read the control the user changed", () => {
    const tree = specToUISpec(order);
    const elements = toSlackBlocks(tree).blocks.flatMap((block) =>
      "elements" in block && Array.isArray(block.elements)
        ? (block.elements as Record<string, unknown>[])
        : [],
    );
    const button = elements.find((element) => element["type"] === "button");
    expect(button?.["action_id"]).toBe("order");
    expect(JSON.parse(String(button?.["value"]))).toEqual({
      size: { $field: "size", fallback: "M" },
      name: "Ada",
      qty: 2,
    });
    const body: unknown = toAdaptiveCard(tree).card.body;
    const items = (body as Record<string, unknown>[]).flatMap(
      (item) => (item["items"] as Record<string, unknown>[] | undefined) ?? [],
    );
    expect(
      items.find((item) => item["type"] === "Input.ChoiceSet"),
    ).toMatchObject({ id: "size" });
    const actions = items.flatMap(
      (item) =>
        (item["actions"] as Record<string, unknown>[] | undefined) ?? [],
    );
    expect(actions).toEqual([
      expect.objectContaining({
        type: "Action.Submit",
        data: {
          aui: {
            type: "order",
            payload: {
              size: { $field: "size", fallback: "M" },
              name: "Ada",
              qty: 2,
            },
          },
        },
      }),
    ]);
  });

  it("reads every bound control under a path a param reads whole", () => {
    const tree = specToUISpec({
      root: "card",
      elements: {
        card: {
          type: "Card",
          props: { title: "RSVP" },
          children: ["name", "list", "send"],
        },
        name: {
          type: "Input",
          props: { name: "guest", defaultValue: { $bindState: "/form/name" } },
        },
        list: {
          type: "Box",
          repeat: { path: "/dishes", key: "id" },
          children: ["dish"],
        },
        dish: {
          type: "Checkbox",
          props: {
            label: { $item: "/name" },
            defaultChecked: { $bindItem: "/done" },
          },
        },
        send: {
          type: "Button",
          props: { label: "Send" },
          on: {
            press: {
              action: "rsvp",
              params: {
                form: { $state: "/form" },
                dishes: { $state: "/dishes" },
              },
            },
          },
        },
      },
      state: {
        form: { name: "Ada", note: "No nuts" },
        dishes: [{ id: "soup", name: "Soup", done: true }],
      },
    });
    expect(tree).toMatchObject({
      children: [
        { $type: "Input", name: "guest" },
        { $type: "Box" },
        {
          $type: "Button",
          $action: {
            type: "rsvp",
            form: {
              name: { $field: "guest", fallback: "Ada" },
              note: "No nuts",
            },
            dishes: [
              {
                id: "soup",
                name: "Soup",
                done: { $field: "/dishes/0/done", fallback: true },
              },
            ],
          },
        },
      ],
    });
  });

  it.each([{}, { form: null }])(
    "reads a bound control the state does not hold yet (%j)",
    (state) => {
      const tree = specToUISpec({
        root: "card",
        elements: {
          card: {
            type: "Card",
            props: { title: "Sign up" },
            children: ["email", "go"],
          },
          email: {
            type: "Input",
            props: {
              name: "email",
              defaultValue: { $bindState: "/form/email" },
            },
          },
          go: {
            type: "Button",
            props: { label: "Go" },
            on: {
              press: {
                action: "signUp",
                params: { form: { $state: "/form" } },
              },
            },
          },
        },
        state,
      });
      expect(tree).toMatchObject({
        children: [
          { $type: "Input", name: "email" },
          {
            $type: "Button",
            $action: { type: "signUp", form: { email: { $field: "email" } } },
          },
        ],
      });
    },
  );

  it("keeps an object shaped like a field reference in the state or params from reading a control", () => {
    const tree = specToUISpec({
      root: "box",
      elements: {
        box: { type: "Box", children: ["note", "close"] },
        note: {
          type: "Input",
          props: { name: "note", defaultValue: { $bindState: "/note" } },
        },
        close: {
          type: "Button",
          props: { label: "Close" },
          on: {
            press: {
              action: "close",
              params: {
                ticket: { $state: "/ticket" },
                picked: { $cond: true, $then: { $state: "/ticket/order" } },
                literal: [{ $field: "note" }],
                note: { $state: "/note" },
              },
            },
          },
        },
      },
      state: {
        note: "",
        ticket: {
          order: { $field: "note" },
          link: { $field: "note", fallback: "kept" },
          plain: { _field: "note" },
        },
      },
    });
    const [, close] = (tree as unknown as { children: { $action?: unknown }[] })
      .children;
    expect(close!.$action).toEqual({
      type: "close",
      ticket: {
        order: {},
        link: { fallback: "kept" },
        plain: { _field: "note" },
      },
      picked: {},
      literal: [{}],
      note: { $field: "note", fallback: "" },
    });
  });

  it("does not rescan or copy the bound controls for each button that reads a list of repeated inputs", () => {
    const count = 400;
    const spec: Spec = {
      root: "root",
      elements: {
        root: { type: "Box", children: ["fields", "buttons"] },
        fields: {
          type: "Box",
          repeat: { path: "/items" },
          children: ["field"],
        },
        field: {
          type: "Input",
          props: { defaultValue: { $bindItem: "/text" } },
        },
        buttons: {
          type: "Box",
          repeat: { path: "/buttons" },
          children: ["button"],
        },
        button: {
          type: "Button",
          props: { label: "Send" },
          on: {
            press: {
              action: "send",
              params: { answers: { $state: "/items" } },
            },
          },
        },
      },
      state: {
        items: Array.from({ length: count }, () => ({ text: "" })),
        buttons: Array.from({ length: count }, () => 0),
      },
    };
    const start = performance.now();
    const tree = specToUISpec(spec);
    expect(performance.now() - start).toBeLessThan(1000);
    const answers: unknown[] = [];
    const visit = (node: unknown) => {
      const element = node as {
        $action?: { answers: unknown };
        children?: unknown;
      };
      if (element.$action) answers.push(element.$action.answers);
      if (Array.isArray(element.children)) element.children.forEach(visit);
    };
    visit(tree);
    expect(answers).toHaveLength(count);
    expect(answers[0]).toHaveLength(count);
    expect(answers[0]).toMatchObject({
      [count - 1]: {
        text: { $field: `/items/${count - 1}/text`, fallback: "" },
      },
    });
    expect(new Set(answers).size).toBe(1);
  });

  it("reads a repeated control through $field when a param reads its item", () => {
    const tree = specToUISpec({
      root: "list",
      elements: {
        list: {
          type: "Box",
          repeat: { path: "/dishes", key: "id" },
          children: ["done", "save"],
        },
        done: {
          type: "Checkbox",
          props: {
            label: { $item: "/name" },
            defaultChecked: { $bindItem: "done" },
          },
        },
        save: {
          type: "Button",
          props: { label: "Save" },
          on: {
            press: {
              action: "save",
              params: { dish: { $item: "" }, done: { $item: "/done" } },
            },
          },
        },
      },
      state: { dishes: [{ id: "soup", name: "Soup", done: true }] },
    });
    expect(tree).toMatchObject({
      children: [
        { $type: "Checkbox", name: "/dishes/0/done" },
        {
          $type: "Button",
          $action: {
            type: "save",
            dish: {
              id: "soup",
              name: "Soup",
              done: { $field: "/dishes/0/done", fallback: true },
            },
            done: { $field: "/dishes/0/done", fallback: true },
          },
        },
      ],
    });
  });

  it("names repeated controls that share a static name by their state paths", () => {
    const tree = specToUISpec({
      root: "list",
      elements: {
        list: {
          type: "Box",
          repeat: { path: "/dishes", key: "id" },
          children: ["done", "save"],
        },
        done: {
          type: "Checkbox",
          props: {
            name: "done",
            label: { $item: "/name" },
            defaultChecked: { $bindItem: "done" },
          },
        },
        save: {
          type: "Button",
          props: { label: "Save" },
          on: {
            press: { action: "save", params: { done: { $item: "/done" } } },
          },
        },
      },
      state: {
        dishes: [
          { id: "soup", name: "Soup", done: true },
          { id: "lamb", name: "Lamb", done: false },
        ],
      },
    });
    expect(tree).toMatchObject({
      children: [
        { $type: "Checkbox", name: "/dishes/0/done" },
        {
          $type: "Button",
          $action: { done: { $field: "/dishes/0/done", fallback: true } },
        },
        { $type: "Checkbox", name: "/dishes/1/done" },
        {
          $type: "Button",
          $action: { done: { $field: "/dishes/1/done", fallback: false } },
        },
      ],
    });
  });

  it("keeps every field name unique when a path matches another control's name", () => {
    const tree = specToUISpec({
      root: "card",
      elements: {
        card: {
          type: "Card",
          props: { title: "Dishes" },
          children: ["other", "list"],
        },
        other: {
          type: "Input",
          props: {
            name: "/dishes/0/done",
            defaultValue: { $bindState: "/note" },
          },
        },
        list: { type: "Box", repeat: { path: "/dishes" }, children: ["done"] },
        done: {
          type: "Checkbox",
          props: {
            name: "done",
            label: "Done",
            defaultChecked: { $bindItem: "done" },
          },
        },
      },
      state: { note: "", dishes: [{ done: true }, { done: false }] },
    });
    const names: string[] = [];
    const visit = (node: unknown) => {
      if (typeof node !== "object" || node === null) return;
      const element = node as { name?: unknown; children?: unknown };
      if (typeof element.name === "string") names.push(element.name);
      if (Array.isArray(element.children)) element.children.forEach(visit);
    };
    visit(tree);
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
  });

  it("names a control repeated per item by its state path and keys repeated nodes", () => {
    const tree = specToUISpec({
      root: "list",
      elements: {
        list: {
          type: "Box",
          repeat: { path: "/dishes", key: "id" },
          children: ["dish"],
        },
        dish: {
          type: "Checkbox",
          props: {
            label: { $item: "/name" },
            defaultChecked: { $bindItem: "/done" },
          },
        },
      },
      state: { dishes: [{ id: "soup", name: "Soup", done: true }] },
    });
    expect(tree).toEqual({
      $type: "Box",
      children: [
        {
          $type: "Checkbox",
          $key: "soup:dish",
          label: "Soup",
          defaultChecked: true,
          name: "/dishes/0/done",
        },
      ],
    });
  });

  it("does not bind a control to a state path of over 1,000 characters", () => {
    const count = 4990;
    const list = "r".repeat(17_000);
    const tree = specToUISpec({
      root: "list",
      elements: {
        list: { type: "Box", repeat: { path: `/${list}` }, children: ["qty"] },
        qty: {
          type: "Input",
          props: { label: "Quantity", defaultValue: { $bindItem: "/qty" } },
        },
      },
      state: { [list]: Array.from({ length: count }, (_, qty) => ({ qty })) },
    }) as unknown as { children: Record<string, unknown>[] };
    expect(tree.children).toHaveLength(count);
    expect(tree.children.some((node) => "name" in node)).toBe(false);
    expect(tree.children[count - 1]).toEqual({
      $type: "Input",
      $key: `${count - 1}:qty`,
      label: "Quantity",
      defaultValue: count - 1,
    });
  });

  it("reads an item under a state path of over 1,000 characters as it is at conversion", () => {
    const count = 4990;
    const list = "r".repeat(17_000);
    const tree = specToUISpec({
      root: "list",
      elements: {
        list: { type: "Box", repeat: { path: `/${list}` }, children: ["pick"] },
        pick: {
          type: "Button",
          props: { label: "Pick" },
          on: { press: { action: "pick", params: { qty: { $item: "/qty" } } } },
        },
      },
      state: { [list]: Array.from({ length: count }, (_, qty) => ({ qty })) },
    }) as unknown as { children: Record<string, unknown>[] };
    expect(tree.children).toHaveLength(count);
    expect(tree.children[count - 1]).toEqual({
      $type: "Button",
      $key: `${count - 1}:pick`,
      label: "Pick",
      $action: { type: "pick", qty: count - 1 },
    });
  });

  it("names a bound control by its default when its name is over 1,000 characters", () => {
    const count = 4990;
    const tree = specToUISpec({
      root: "list",
      elements: {
        list: { type: "Box", repeat: { path: "/items" }, children: ["qty"] },
        qty: {
          type: "Input",
          props: {
            name: { $template: "${/prefix}${$index}" },
            defaultValue: { $bindItem: "/qty" },
          },
        },
      },
      state: {
        prefix: "n".repeat(17_000),
        items: Array.from({ length: count }, (_, qty) => ({ qty })),
      },
    }) as unknown as { children: { name: string }[] };
    expect(tree.children).toHaveLength(count);
    expect(
      tree.children.every((node, index) => node.name === `/items/${index}/qty`),
    ).toBe(true);
  });

  it("wires Card footer events and leaves out setState, watch, and named slots", () => {
    expect(
      specToUISpec({
        root: "card",
        elements: {
          card: {
            type: "Card",
            props: {
              title: "Trip",
              confirm: { label: "Book" },
              cancel: { label: "Skip" },
            },
            slots: { footer: ["note"] },
            on: {
              confirm: { action: "book", params: { trip: "pnw" } },
              cancel: { action: "setState", params: { path: "/x", value: 1 } },
            },
            watch: { "/x": { action: "sendMessage", params: { text: "x" } } },
          },
          note: { type: "Text", props: { value: "Note" } },
        },
      }),
    ).toEqual({
      $type: "Card",
      title: "Trip",
      confirm: { label: "Book", $action: { type: "book", trip: "pnw" } },
      cancel: { label: "Skip" },
      $action: { type: "book", trip: "pnw" },
    });
  });

  it("returns an empty tree when the root does not resolve", () => {
    expect(specToUISpec({ root: "missing", elements: {} })).toEqual([]);
  });

  it.each([
    { $template: "${/name}${/name}" },
    { $state: "/list" },
    { $state: "/name" },
  ])("leaves out params that do not resolve to an object (%j)", (params) => {
    expect(
      specToUISpec({
        root: "save",
        elements: {
          save: {
            type: "Button",
            props: { label: "Save" },
            on: { press: { action: "save", params } },
          },
        },
        state: { name: "Ada", list: ["a", "b"] },
      }),
    ).toEqual({ $type: "Button", label: "Save", $action: { type: "save" } });
  });

  it.each<[string, SpecElement, Record<string, unknown>]>([
    [
      "its params",
      {
        type: "Button",
        props: { label: "Save" },
        on: { press: { action: "save", params: { $state: "/big" } } },
      },
      {},
    ],
    [
      "a param above a bound control",
      {
        type: "Button",
        props: { label: "Save" },
        on: {
          press: { action: "save", params: { data: { $state: "/big" } } },
        },
      },
      { defaultValue: { $bindState: "/big/k0" } },
    ],
    [
      "a Card footer",
      {
        type: "Card",
        props: { title: "Save", confirm: { $state: "/big" } },
        on: { confirm: { action: "save" } },
      },
      {},
    ],
  ])(
    "returns an empty tree when the occurrences of an element copy too much of the state through %s",
    (_, repeated, field) => {
      const spec = (rows: number): Spec => ({
        root: "root",
        elements: {
          root: { type: "Box", children: ["field", "list"] },
          field: { type: "Input", props: { label: "Field", ...field } },
          list: {
            type: "Box",
            repeat: { path: "/rows" },
            children: ["repeated"],
          },
          repeated,
        },
        state: {
          rows: Array(rows).fill(0),
          big: Object.fromEntries(
            Array.from({ length: 600 }, (_, index) => [`k${index}`, index]),
          ),
        },
      });
      expect(specToUISpec(spec(100))).toMatchObject({ $type: "Box" });
      expect(specToUISpec(spec(1000))).toEqual([]);
    },
  );
});
