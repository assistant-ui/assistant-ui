import { describe, expect, it, vi } from "vitest";
import type { UIElement } from "../ir";
import { resolveFieldReferences } from "../fieldReferences";
import { convertSurfaceToUISpec, createLiveSurfaceConverter } from "./convert";
import { applyA2uiOperations } from "./reducer";
import { surfaceToOperations } from "./snapshot";
import type { A2uiOperation, A2uiSurfaceState } from "./types";

const surfaceFrom = (
  components: readonly Record<string, unknown>[],
  dataModel: unknown = {},
): A2uiSurfaceState => ({
  components: new Map(
    components.map((component) => [
      component["id"] as string,
      { ...component },
    ]),
  ),
  dataModel,
});

describe("convertSurfaceToUISpec", () => {
  it.each(["", "a/b~c"])("preserves the nested action key %j", (key) => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["input", "send"] },
        { id: "input", component: "TextField", value: { path: "/form/value" } },
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: {
                payload: { [key]: { path: "/form" }, untouched: "keep" },
              },
            },
          },
        },
      ],
      { form: { value: "initial", fixed: "retained" } },
    );
    const spec = convertSurfaceToUISpec(surface).spec;
    expect(
      resolveFieldReferences(spec, { "/form/value": "edited" }),
    ).toMatchObject({
      children: [
        {},
        {
          $action: {
            context: {
              payload: {
                [key]: { value: "edited", fixed: "retained" },
                untouched: "keep",
              },
            },
          },
        },
      ],
    });
  });

  it("preserves compaction in retained custom actions and non-record contexts", () => {
    const ids = [{ path: "/a" }, { path: "/missing" }, { path: "/b" }];
    const custom = convertSurfaceToUISpec(
      surfaceFrom(
        [
          {
            id: "root",
            component: "ReturnPanel",
            action: { event: { name: "go", context: { ids } } },
          },
        ],
        { a: "A", b: "B" },
      ),
      { keepUnknownComponents: true },
    );
    expect(custom.spec).toMatchObject({
      action: { event: { context: { ids: ["A", "B"] } } },
    });
    const button = convertSurfaceToUISpec(
      surfaceFrom(
        [
          {
            id: "root",
            component: "Button",
            label: "Go",
            action: { event: { name: "go", context: ids } },
          },
        ],
        { a: "A", b: "B" },
      ),
    );
    expect(button.spec?.$action?.["context"]).toEqual(["A", "B"]);
  });

  it("compacts missing non-input event values after resolving nested bindings", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: {
                ids: [{ path: "/a" }, { path: "/missing" }, { path: "/b" }],
              },
            },
          },
        },
      ],
      { a: "A", b: "B" },
    );
    expect(convertSurfaceToUISpec(surface).spec?.$action?.["context"]).toEqual({
      ids: ["A", "B"],
    });
  });

  it("keeps absolute bindings rooted while resolving relative template bindings locally", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "List",
          children: { componentId: "row", path: "/items" },
        },
        {
          id: "row",
          component: "Row",
          children: ["absolute", "relative", "send", "nested"],
        },
        {
          id: "absolute",
          component: "TextField",
          value: { path: "/currency" },
        },
        { id: "relative", component: "TextField", value: { path: "currency" } },
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: {
                absolute: { path: "/currency" },
                relative: { path: "currency" },
              },
            },
          },
        },
        {
          id: "nested",
          component: "List",
          children: { componentId: "label", path: "/labels" },
        },
        { id: "label", component: "Text", text: { path: "name" } },
      ],
      {
        currency: "USD",
        labels: [{ name: "Root label" }],
        items: [{ currency: "EUR", labels: [{ name: "Wrong label" }] }],
      },
    );

    const result = convertSurfaceToUISpec(surface);
    expect(result.warnings).toEqual([]);
    expect(result.spec).toMatchObject({
      children: [
        {
          children: {
            children: [
              { $type: "Input", name: "/currency", defaultValue: "USD" },
              {
                $type: "Input",
                name: "/items/0/currency",
                defaultValue: "EUR",
              },
              {
                $action: {
                  context: {
                    absolute: { $field: "/currency", fallback: "USD" },
                    relative: { $field: "/items/0/currency", fallback: "EUR" },
                  },
                },
              },
              { children: [{ children: { value: "Root label" } }] },
            ],
          },
        },
      ],
    });
  });

  it("resolves v1.0 @path bindings and child templates", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["greeting", "list"] },
        { id: "greeting", component: "Text", text: { "@path": "/message" } },
        {
          id: "list",
          component: "List",
          children: { componentId: "item", "@path": "/items" },
        },
        { id: "item", component: "Text", text: { "@path": "name" } },
      ],
      { message: "Hello", items: [{ name: "One" }, { name: "Two" }] },
    );

    const result = convertSurfaceToUISpec(surface);
    expect(result.warnings).toEqual([]);
    expect(result.spec).toMatchObject({
      children: [
        { value: "Hello" },
        {
          children: [
            { children: { value: "One" } },
            { children: { value: "Two" } },
          ],
        },
      ],
    });
  });

  it("accepts typed v1.0 operations whose child templates use @path", () => {
    const operations: A2uiOperation[] = [
      {
        version: "v1.0",
        createSurface: {
          surfaceId: "s",
          components: [
            { id: "root", component: "Column", children: ["list"] },
            {
              id: "list",
              component: "List",
              children: { componentId: "item", "@path": "/items" },
            },
            { id: "item", component: "Text", text: { "@path": "name" } },
          ],
          dataModel: { items: [{ name: "One" }, { name: "Two" }] },
        },
      },
    ];

    const { state, warnings } = applyA2uiOperations(new Map(), operations);
    expect(warnings).toEqual([]);
    const surface = state.get("s");
    expect(surface).toBeDefined();
    expect(convertSurfaceToUISpec(surface!).spec).toMatchObject({
      children: [
        {
          children: [
            { children: { value: "One" } },
            { children: { value: "Two" } },
          ],
        },
      ],
    });
  });

  it("resolves v1.0 @path bindings in action context and user messages", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["note", "send"] },
        {
          id: "note",
          component: "TextField",
          value: { "@path": "/form/note" },
        },
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: {
                ticketId: { "@path": "/ticketId" },
                note: { "@path": "/form/note" },
                ids: [
                  { "@path": "/a" },
                  { "@path": "/missing" },
                  { "@path": "/b" },
                ],
              },
              userMessage: { "@path": "/form/note" },
            },
          },
        },
      ],
      { ticketId: "ticket-1", a: "A", b: "B", form: { note: "hello" } },
    );

    const result = convertSurfaceToUISpec(surface);
    expect(result.warnings).toEqual([]);
    expect(result.spec).toMatchObject({
      children: [
        { $type: "Input", name: "/form/note", defaultValue: "hello" },
        {
          $action: {
            context: {
              ticketId: "ticket-1",
              note: { $field: "/form/note", fallback: "hello" },
              ids: ["A", "B"],
            },
            userMessage: { $field: "/form/note", fallback: "hello" },
          },
        },
      ],
    });
  });

  it("resolves relative v1.0 @path bindings in templated action context", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "List",
          children: { componentId: "row", "@path": "/items" },
        },
        { id: "row", component: "Row", children: ["send"] },
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: {
                sku: { "@path": "sku" },
                region: { "@path": "/region" },
              },
            },
          },
        },
      ],
      { region: "EU", items: [{ sku: "A-1" }, { sku: "B-2" }] },
    );

    const result = convertSurfaceToUISpec(surface);
    expect(result.warnings).toEqual([]);
    expect(result.spec).toMatchObject({
      children: [
        {
          children: {
            children: [
              { $action: { context: { sku: "A-1", region: "EU" } } },
            ],
          },
        },
        {
          children: {
            children: [
              { $action: { context: { sku: "B-2", region: "EU" } } },
            ],
          },
        },
      ],
    });
  });

  it("replays a surface with bindings, templates, and custom components", () => {
    const initial = applyA2uiOperations(new Map(), [
      {
        version: "v0.9",
        createSurface: { surfaceId: "replay", catalogId: "basic" },
      },
      {
        version: "v0.9",
        updateComponents: {
          surfaceId: "replay",
          components: [
            {
              id: "root",
              component: "Column",
              children: ["items", "custom"],
            },
            {
              id: "items",
              component: "List",
              children: { componentId: "item", path: "/items" },
            },
            {
              id: "item",
              component: "Text",
              text: { path: "name" },
            },
            {
              id: "custom",
              component: "StatusPill",
              label: { path: "/status" },
            },
          ],
        },
      },
      {
        version: "v0.9",
        updateDataModel: {
          surfaceId: "replay",
          contents: {
            status: "ready",
            items: [{ name: "one" }, { name: "two" }],
          },
        },
      },
    ]);
    const surface = initial.state.get("replay");
    expect(surface).toBeDefined();

    const operations = surfaceToOperations(surface!);
    const replayed = applyA2uiOperations(
      new Map(),
      JSON.parse(JSON.stringify(operations)),
    );
    const replayedSurface = replayed.state.get("replay");

    expect(operations).toEqual([
      {
        version: "v0.9",
        createSurface: { surfaceId: "replay", catalogId: "basic" },
      },
      expect.objectContaining({
        version: "v0.9",
        updateComponents: expect.objectContaining({ surfaceId: "replay" }),
      }),
      {
        version: "v0.9",
        updateDataModel: expect.objectContaining({
          surfaceId: "replay",
          path: "/",
        }),
      },
    ]);
    expect(replayed.warnings).toEqual([]);
    expect(replayedSurface).toMatchObject({
      catalogId: "basic",
      dataModel: surface!.dataModel,
    });
    expect([...replayedSurface!.components.entries()]).toEqual([
      ...surface!.components.entries(),
    ]);
    expect(convertSurfaceToUISpec(replayedSurface!)).toEqual(
      convertSurfaceToUISpec(surface!),
    );
  });

  it("converts an operation-built A2UI surface to the exact canonical UISpec", () => {
    const result = applyA2uiOperations(new Map(), [
      {
        version: "v0.9",
        createSurface: { surfaceId: "main" },
      },
      {
        version: "v0.9",
        updateComponents: {
          surfaceId: "main",
          components: [
            {
              id: "root",
              component: "Column",
              gap: 2,
              children: [
                "heading",
                "body",
                "caption",
                "image",
                "row",
                "card",
                "divider",
                "button",
                "field",
                "checkbox",
              ],
            },
            {
              id: "heading",
              component: "Text",
              variant: "h1",
              text: { path: "/title" },
            },
            {
              id: "body",
              component: "Text",
              text: { path: "/body" },
            },
            {
              id: "caption",
              component: "Text",
              variant: "caption",
              text: "Fine print",
            },
            {
              id: "image",
              component: "Image",
              url: { path: "/imageUrl" },
              altText: "Preview",
            },
            {
              id: "row",
              component: "Row",
              gap: 1,
              align: "center",
              justify: "between",
              children: ["rowText"],
            },
            {
              id: "rowText",
              component: "Text",
              text: "Inside row",
            },
            {
              id: "card",
              component: "Card",
              title: "Details",
              padding: 3,
            },
            { id: "divider", component: "Divider", flush: true },
            {
              id: "button",
              component: "Button",
              label: "Open",
              action: {
                name: "open",
                context: {
                  ticketId: { path: "/ticketId" },
                  literal: "kept",
                  missing: { path: "/missing" },
                },
              },
            },
            {
              id: "field",
              component: "TextField",
              label: "Email",
              placeholder: "you@example.com",
              text: { path: "/form/email" },
            },
            {
              id: "checkbox",
              component: "CheckBox",
              label: "Accepted",
              value: { path: "/form/accepted" },
            },
          ],
        },
      },
      {
        version: "v0.9",
        updateDataModel: {
          surfaceId: "main",
          data: {
            title: "Welcome",
            body: "**Hello**",
            imageUrl: "https://example.com/image.png",
            ticketId: "ticket-1",
            form: { email: "ada@example.com", accepted: true },
          },
        },
      },
    ]);
    const surface = result.state.get("main");
    expect(surface).toBeDefined();

    const converted = convertSurfaceToUISpec(surface!);

    expect(converted.warnings).toEqual([]);
    expect(converted.spec).toEqual({
      $type: "Col",
      gap: 2,
      children: [
        { $type: "Header", text: "Welcome" },
        { $type: "Markdown", value: "**Hello**" },
        { $type: "Caption", value: "Fine print" },
        {
          $type: "Image",
          src: "https://example.com/image.png",
          alt: "Preview",
        },
        {
          $type: "Row",
          gap: 1,
          align: "center",
          justify: "between",
          children: [{ $type: "Markdown", value: "Inside row" }],
        },
        { $type: "Card", title: "Details", padding: 3 },
        { $type: "Divider", flush: true },
        {
          $type: "Button",
          label: "Open",
          $action: {
            type: "a2ui:action",
            name: "open",
            surfaceId: "main",
            sourceComponentId: "button",
            context: { ticketId: "ticket-1", literal: "kept" },
          },
        },
        {
          $type: "Input",
          label: "Email",
          placeholder: "you@example.com",
          name: "/form/email",
          defaultValue: "ada@example.com",
        },
        {
          $type: "Checkbox",
          label: "Accepted",
          name: "/form/accepted",
          defaultChecked: true,
        },
      ],
    });
  });

  it("maps basic catalog icons, lists, choice pickers, and date inputs", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: ["icon", "list", "horizontal", "select", "radio", "date"],
        },
        { id: "icon", component: "Icon", name: "calendar", size: "lg" },
        {
          id: "list",
          component: "List",
          children: ["list-item"],
        },
        { id: "list-item", component: "Text", text: "Vertical item" },
        {
          id: "horizontal",
          component: "List",
          direction: "horizontal",
          align: "center",
          children: ["horizontal-item"],
        },
        {
          id: "horizontal-item",
          component: "Text",
          text: "Horizontal item",
        },
        {
          id: "select",
          component: "ChoicePicker",
          label: "Delivery",
          variant: "multipleSelection",
          value: { path: "/form/delivery" },
          options: [
            { label: { path: "/labels/express" }, value: "express" },
            { label: "Standard", value: "standard" },
          ],
        },
        {
          id: "radio",
          component: "ChoicePicker",
          label: "Plan",
          variant: "mutuallyExclusive",
          value: { path: "/form/plan" },
          options: [
            { label: "Free", value: "free" },
            { label: "Pro", value: "pro" },
          ],
        },
        {
          id: "date",
          component: "DateTimeInput",
          label: "Start date",
          value: { path: "/form/startDate" },
          min: "2026-01-01",
          max: "2026-12-31",
        },
      ],
      {
        labels: { express: "Express" },
        form: {
          delivery: ["express"],
          plan: "pro",
          startDate: "2026-06-01",
        },
      },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Icon", name: "calendar", size: "lg" },
          {
            $type: "ListView",
            children: [
              {
                $type: "ListViewItem",
                children: { $type: "Markdown", value: "Vertical item" },
              },
            ],
          },
          {
            $type: "Row",
            align: "center",
            children: [{ $type: "Markdown", value: "Horizontal item" }],
          },
          {
            $type: "CheckboxGroup",
            options: [
              { label: "Express", value: "express" },
              { label: "Standard", value: "standard" },
            ],
            label: "Delivery",
            name: "/form/delivery",
            defaultValue: ["express"],
          },
          {
            $type: "RadioGroup",
            options: [
              { label: "Free", value: "free" },
              { label: "Pro", value: "pro" },
            ],
            label: "Plan",
            name: "/form/plan",
            defaultValue: "pro",
          },
          {
            $type: "DatePicker",
            inputType: "date",
            value: "2026-06-01",
            min: "2026-01-01",
            max: "2026-12-31",
            label: "Start date",
            name: "/form/startDate",
          },
        ],
      },
      warnings: [],
    });
  });

  it("maps an omitted ChoicePicker variant as mutuallyExclusive and multiple selection chips as a CheckboxGroup", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["plan", "toppings"] },
        {
          id: "plan",
          component: "ChoicePicker",
          options: [
            { label: "Free", value: "free" },
            { label: "Pro", value: "pro" },
          ],
          value: { path: "/plan" },
        },
        {
          id: "toppings",
          component: "ChoicePicker",
          variant: "multipleSelection",
          displayStyle: "chips",
          options: [
            { label: "Basil", value: "basil" },
            { label: "Olives", value: "olives" },
            { label: "Onion", value: "onion" },
          ],
          value: { path: "/toppings" },
        },
      ],
      { plan: ["pro"], toppings: ["basil", "onion"] },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          {
            $type: "RadioGroup",
            options: [
              { label: "Free", value: "free" },
              { label: "Pro", value: "pro" },
            ],
            name: "/plan",
            defaultValue: "pro",
          },
          {
            $type: "CheckboxGroup",
            options: [
              { label: "Basil", value: "basil" },
              { label: "Olives", value: "olives" },
              { label: "Onion", value: "onion" },
            ],
            name: "/toppings",
            defaultValue: ["basil", "onion"],
          },
        ],
      },
      warnings: [],
    });
  });

  it("passes a chips ChoicePicker value to RadioGroup as its initial value", () => {
    const result = convertSurfaceToUISpec(
      surfaceFrom([
        {
          id: "root",
          component: "ChoicePicker",
          displayStyle: "chips",
          value: ["express"],
          options: [{ label: "Express", value: "express" }],
        },
      ]),
    );

    expect(result).toEqual({
      spec: {
        $type: "RadioGroup",
        options: [{ label: "Express", value: "express" }],
        defaultValue: "express",
      },
      warnings: [],
    });
  });

  it.each([
    ["obscured", "password", "s3cret"],
    ["obscured", "password", ""],
    ["number", "number", "12.5"],
    ["number", "number", ""],
  ])(
    "maps a %s TextField to a %s Input holding %j",
    (variant, inputType, value) => {
      const result = convertSurfaceToUISpec(
        surfaceFrom(
          [
            { id: "root", component: "Column", children: ["field", "send"] },
            {
              id: "field",
              component: "TextField",
              variant,
              label: "Value",
              value: { path: "/form/value" },
            },
            {
              id: "send",
              component: "Button",
              action: {
                event: { name: "send", context: { form: { path: "/form" } } },
              },
            },
          ],
          { form: { value } },
        ),
      );

      expect(result.warnings).toEqual([]);
      expect(result.spec?.children).toEqual([
        {
          $type: "Input",
          inputType,
          label: "Value",
          name: "/form/value",
          defaultValue: value,
        },
        {
          $type: "Button",
          $action: {
            type: "a2ui:action",
            name: "send",
            surfaceId: "",
            sourceComponentId: "send",
            context: {
              form: { value: { $field: "/form/value", fallback: value } },
            },
          },
        },
      ]);
    },
  );

  it.each([
    { mode: {}, value: "2025-12-15", type: "DatePicker", inputType: "date" },
    {
      mode: { enableDate: false, enableTime: false },
      value: "2025-12-15",
      type: "DatePicker",
      inputType: "date",
    },
    {
      mode: { enableDate: true },
      value: "2025-12-15",
      type: "DatePicker",
      inputType: "date",
    },
    {
      mode: { enableDate: true, enableTime: false },
      value: "2025-12-15",
      type: "DatePicker",
      inputType: "date",
    },
    {
      mode: { enableDate: true },
      value: "",
      type: "DatePicker",
      inputType: "date",
    },
    {
      mode: { enableDate: true },
      value: undefined,
      type: "DatePicker",
      inputType: "date",
    },
    { mode: {}, value: undefined, type: "DatePicker", inputType: "date" },
    {
      mode: {},
      value: "2025-12-15T17:00:00Z",
      type: "DatePicker",
      inputType: "datetime",
    },
    {
      mode: { enableDate: true },
      value: "2025-12-15T17:00:00Z",
      type: "Input",
    },
    {
      mode: { enableDate: true, enableTime: true },
      value: "2025-12-15T17:00:00Z",
      type: "DatePicker",
      inputType: "datetime",
    },
    {
      mode: { enableDate: true, enableTime: true },
      value: "2025-12-15",
      type: "Input",
    },
    {
      mode: { enableTime: true },
      value: "17:00:00",
      type: "DatePicker",
      inputType: "time",
    },
    {
      mode: { enableDate: false, enableTime: true },
      value: "17:00:00",
      type: "DatePicker",
      inputType: "time",
    },
    {
      mode: { enableDate: true },
      value: "2025-12-15T17:00:00+02:00",
      type: "Input",
    },
  ])(
    "maps DateTimeInput $mode holding $value to $type with live field references",
    ({ mode, value, type, inputType }) => {
      const reference = {
        $field: "/form/due",
        ...(value !== undefined ? { fallback: value } : {}),
      };
      const result = convertSurfaceToUISpec(
        surfaceFrom(
          [
            {
              id: "root",
              component: "Column",
              children: ["due", "send", "call"],
            },
            {
              id: "due",
              component: "DateTimeInput",
              ...mode,
              label: "Due",
              value: { path: "/form/due" },
              min: "2025-01-01",
              max: "2025-12-31",
            },
            {
              id: "send",
              component: "Button",
              action: {
                event: {
                  name: "send",
                  context: {
                    due: { path: "/form/due" },
                    form: { path: "/form" },
                  },
                  userMessage: { path: "/form/due" },
                },
              },
            },
            {
              id: "call",
              component: "Button",
              action: {
                functionCall: {
                  call: "save",
                  args: { due: { path: "/form/due" } },
                },
              },
            },
          ],
          { form: value === undefined ? {} : { due: value } },
        ),
      );

      const bounds =
        inputType === "date"
          ? { min: "2025-01-01", max: "2025-12-31" }
          : inputType === "datetime"
            ? { min: "2025-01-01T00:00", max: "2025-12-31T23:59:59.999" }
            : {};
      expect(result.warnings).toEqual(
        inputType === "time"
          ? [
              'A2UI DateTimeInput "min" of "2025-01-01" is not a time value and was dropped.',
              'A2UI DateTimeInput "max" of "2025-12-31" is not a time value and was dropped.',
            ]
          : [],
      );
      expect(result.spec?.children).toEqual([
        {
          $type: type,
          ...(inputType !== undefined ? { inputType } : {}),
          label: "Due",
          name: "/form/due",
          ...(value !== undefined
            ? { [type === "DatePicker" ? "value" : "defaultValue"]: value }
            : {}),
          ...bounds,
        },
        {
          $type: "Button",
          $action: {
            type: "a2ui:action",
            name: "send",
            surfaceId: "",
            sourceComponentId: "send",
            context: { due: reference, form: { due: reference } },
            userMessage: reference,
          },
        },
        {
          $type: "Button",
          $action: {
            type: "a2ui:functionCall",
            call: "save",
            surfaceId: "",
            sourceComponentId: "call",
            args: { due: reference },
          },
        },
      ]);
    },
  );

  const convertedDateTimeInput = (
    value: string | undefined,
    mode: Record<string, unknown> = {},
    bounds: Record<string, unknown> = {},
    warnings: readonly string[] = [],
  ) => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "DateTimeInput",
          ...mode,
          ...bounds,
          value: { path: "/due" },
        },
      ],
      value === undefined ? {} : { due: value },
    );
    const result = convertSurfaceToUISpec(surface);
    expect(result.warnings).toEqual(warnings);
    return result.spec;
  };

  it.each([
    [{ enableDate: true, enableTime: true }, "2025-12-15T17:00Z", "datetime"],
    [{ enableTime: true }, "17:00", "time"],
    [{ enableDate: true }, "2025-12-15", "date"],
    [{ enableDate: false, enableTime: false }, "2025-12-15", "date"],
    [{ enableDate: true, enableTime: true }, "", "datetime"],
  ] as const)(
    "follows DateTimeInput flags %j for %j",
    (mode, value, inputType) => {
      expect(convertedDateTimeInput(value, mode)).toEqual({
        $type: "DatePicker",
        inputType,
        value,
        name: "/due",
      });
    },
  );

  it.each([
    ["2025-12-15", "date"],
    ["2025-12-15T17:00", "datetime"],
    ["2025-12-15T17:00:30.125+02:00", "datetime"],
    ["17:00", "time"],
    ["17:00:30", "time"],
    ["", "date"],
    [undefined, "date"],
  ] as const)("infers DateTimeInput type %s from %j", (value, inputType) => {
    expect(convertedDateTimeInput(value)).toEqual({
      $type: "DatePicker",
      inputType,
      ...(value !== undefined ? { value } : {}),
      name: "/due",
    });
  });

  it.each([
    ["2025-12-15T17:00", { enableDate: true }],
    ["17:00", { enableDate: true }],
    ["2025-12-15", { enableDate: true, enableTime: true }],
    ["2025-12-15", { enableTime: true }],
    ["17:00Z", { enableTime: true }],
    ["not a date", {}],
    ["2025-02-30", {}],
  ] as const)(
    "keeps incompatible DateTimeInput value %j in a text Input",
    (value, mode) => {
      expect(convertedDateTimeInput(value, mode)).toEqual({
        $type: "Input",
        defaultValue: value,
        name: "/due",
      });
    },
  );

  it.each([
    {
      value: "2025-12-15",
      mode: { enableDate: true },
      bounds: { min: "2025-01-01", max: "17:00" },
      inputType: "date",
      expected: { min: "2025-01-01" },
      warnings: [
        'A2UI DateTimeInput "max" of "17:00" is not a date value and was dropped.',
      ],
    },
    {
      value: "17:00",
      mode: { enableTime: true },
      bounds: { min: "16:00", max: "2025-12-31" },
      inputType: "time",
      expected: { min: "16:00" },
      warnings: [
        'A2UI DateTimeInput "max" of "2025-12-31" is not a time value and was dropped.',
      ],
    },
    {
      value: "2025-12-15T17:00Z",
      mode: { enableDate: true, enableTime: true },
      bounds: { min: "2025-01-01T08:00+02:00", max: "17:00" },
      inputType: "datetime",
      expected: { min: "2025-01-01T08:00+02:00" },
      warnings: [
        'A2UI DateTimeInput "max" of "17:00" is not a datetime value and was dropped.',
      ],
    },
    {
      value: "17:00",
      mode: { enableTime: true },
      bounds: { min: "2025-12-31", max: "18:00" },
      inputType: "time",
      expected: { max: "18:00" },
      warnings: [
        'A2UI DateTimeInput "min" of "2025-12-31" is not a time value and was dropped.',
      ],
    },
    {
      value: "2025-12-15T17:00Z",
      mode: { enableDate: true, enableTime: true },
      bounds: { min: "2025-01-01", max: "2025-12-31" },
      inputType: "datetime",
      expected: { min: "2025-01-01T00:00", max: "2025-12-31T23:59:59.999" },
      warnings: [],
    },
  ] as const)(
    "resolves DateTimeInput bounds $bounds for a $inputType value",
    ({ value, mode, bounds, inputType, expected, warnings }) => {
      expect(convertedDateTimeInput(value, mode, bounds, warnings)).toEqual({
        $type: "DatePicker",
        inputType,
        value,
        ...expected,
        name: "/due",
      });
    },
  );

  it("keeps a DateTimeInput control shape tied to the agent model during local edits", () => {
    const surface = surfaceFrom(
      [{ id: "root", component: "DateTimeInput", value: { path: "/due" } }],
      { due: "2025-12-15T17:00Z" },
    );
    const convert = createLiveSurfaceConverter(surface);
    expect(convert(surface.dataModel).spec).toMatchObject({
      $type: "DatePicker",
      inputType: "datetime",
    });
    expect(convert({ due: "2025-12-15" }).spec).toMatchObject({
      $type: "DatePicker",
      inputType: "datetime",
    });
  });

  it.each([undefined, "mutuallyExclusive"])(
    "keeps chips with variant %s list-valued when empty and selected",
    (variant) => {
      for (const value of [[], ["b"]]) {
        const options = [
          { label: "A", value: "a" },
          { label: "B", value: "b" },
        ];
        const result = convertSurfaceToUISpec(
          surfaceFrom(
            [
              { id: "root", component: "Column", children: ["choice", "send"] },
              {
                id: "choice",
                component: "ChoicePicker",
                variant,
                displayStyle: "chips",
                options,
                value: { path: "/form/choice" },
              },
              {
                id: "send",
                component: "Button",
                action: {
                  name: "send",
                  context: { choice: { path: "/form/choice" } },
                },
              },
            ],
            { form: { choice: value } },
          ),
        );
        const reference = {
          $field: "/form/choice",
          ...(value[0] !== undefined ? { fallback: value[0] } : {}),
        };
        expect(result.warnings).toEqual([]);
        expect(result.spec?.children).toEqual([
          {
            $type: "RadioGroup",
            name: "/form/choice",
            options,
            ...(value[0] !== undefined ? { defaultValue: value[0] } : {}),
          },
          {
            $type: "Button",
            $action: {
              type: "a2ui:action",
              name: "send",
              surfaceId: "",
              sourceComponentId: "send",
              context: { choice: [reference] },
            },
          },
        ]);
        expect(resolveFieldReferences([reference], {})).toEqual(value);
        expect(
          resolveFieldReferences([reference], { "/form/choice": "b" }),
        ).toEqual(["b"]);
      }
    },
  );

  it("drops an unresolvable bound prop without throwing", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Text",
        text: { path: "/missing" },
      },
    ]);

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: { $type: "Markdown" },
      warnings: [],
    });
  });

  it("evaluates v1.0 formatString values against the data model", () => {
    const { state } = applyA2uiOperations(new Map(), [
      {
        version: "v1.0",
        createSurface: {
          surfaceId: "functions",
          components: [
            {
              id: "root",
              component: "Text",
              text: {
                call: "formatString",
                args: { value: "Hello ${/name}" },
              },
            },
          ],
          dataModel: { name: "Ada" },
        },
      },
    ]);

    expect(convertSurfaceToUISpec(state.get("functions")!)).toEqual({
      spec: { $type: "Markdown", value: "Hello Ada" },
      warnings: [],
    });
  });

  it("evaluates nested value calls and warns when a value function is unknown", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: ["message", "enabled", "unknown"],
        },
        {
          id: "message",
          component: "Text",
          text: {
            call: "formatString",
            args: {
              value:
                "${formatNumber(value:${/count}, decimals:0, grouping:false)} items",
            },
          },
        },
        {
          id: "enabled",
          component: "CheckBox",
          label: "Enabled",
          value: { call: "not", args: { value: { path: "/disabled" } } },
        },
        {
          id: "unknown",
          component: "Text",
          text: { call: "customValue", args: { value: "ignored" } },
        },
      ],
      { count: 12, disabled: false },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Markdown", value: "12 items" },
          {
            $type: "Checkbox",
            label: "Enabled",
            defaultChecked: true,
          },
          { $type: "Markdown" },
        ],
      },
      warnings: [
        'A2UI function "customValue" is not supported and was skipped.',
      ],
    });
  });

  it("maps a bound Slider with the spec's min default and a continuous step", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Slider",
          label: "Volume",
          max: 1,
          value: { path: "/volume" },
        },
      ],
      { volume: 0.35 },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Slider",
        min: 0,
        max: 1,
        step: 0.01,
        defaultValue: 0.35,
        label: "Volume",
        name: "/volume",
      },
      warnings: [],
    });
  });

  it("divides a Slider range by its steps and keeps integer values exact", () => {
    const stepped = surfaceFrom([
      { id: "root", component: "Slider", max: 100, steps: 4, value: 50 },
    ]);
    const wide = surfaceFrom([
      { id: "root", component: "Slider", min: 0, max: 1000, value: 537 },
    ]);

    expect(convertSurfaceToUISpec(stepped).spec).toEqual({
      $type: "Slider",
      min: 0,
      max: 100,
      step: 25,
      defaultValue: 50,
    });
    expect(convertSurfaceToUISpec(wide).spec).toEqual({
      $type: "Slider",
      min: 0,
      max: 1000,
      step: 1,
      defaultValue: 537,
    });
  });

  it("sends a Slider's live value to an action bound to its path", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["volume", "save"] },
        {
          id: "volume",
          component: "Slider",
          max: 10,
          value: { path: "/volume" },
        },
        {
          id: "save",
          component: "Button",
          label: "Save",
          action: {
            event: { name: "save", context: { volume: { path: "/volume" } } },
          },
        },
      ],
      { volume: 4 },
    );

    const result = convertSurfaceToUISpec(surface);
    expect(result.warnings).toEqual([]);
    expect(result.spec).toMatchObject({
      children: [
        { $type: "Slider", name: "/volume", defaultValue: 4 },
        {
          $action: {
            context: { volume: { $field: "/volume", fallback: 4 } },
          },
        },
      ],
    });
  });

  it("skips a Slider without a numeric max", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Slider", value: 3 },
    ]);

    expect(convertSurfaceToUISpec(surface).warnings).toEqual([
      'A2UI component "Slider" could not be mapped and was skipped.',
    ]);
  });

  it("warns and omits a malformed formatString template", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Text",
        text: { call: "formatString", args: { value: "Hi ${name" } },
      },
    ]);

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: { $type: "Markdown" },
      warnings: [
        "A2UI formatString template is malformed: an interpolation is not closed.",
      ],
    });
  });

  it("resolves relative paths in bindings and function arguments against the current item", () => {
    const usd = (value: number) =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
      }).format(value);
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["total", "rows"] },
        {
          id: "total",
          component: "Text",
          text: {
            call: "formatCurrency",
            args: { value: { path: "total" }, currency: "USD" },
          },
        },
        {
          id: "rows",
          component: "Column",
          children: { componentId: "row", path: "/items" },
        },
        {
          id: "row",
          component: "Text",
          text: {
            call: "formatString",
            args: {
              value:
                "${name}: ${formatCurrency(value: ${price}, currency: 'USD')}",
            },
          },
        },
      ],
      { total: 12, items: [{ name: "Tea", price: 3 }] },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Markdown", value: usd(12) },
          {
            $type: "Col",
            children: [{ $type: "Markdown", value: `Tea: ${usd(3)}` }],
          },
        ],
      },
      warnings: [],
    });
  });

  it("evaluates values inside actions but leaves a functionCall for the host to run", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Row", children: ["save", "docs"] },
        {
          id: "save",
          component: "Button",
          label: "Save",
          action: {
            event: {
              name: "save",
              context: {
                summary: {
                  call: "formatString",
                  args: { value: "${/count} items" },
                },
              },
            },
          },
        },
        {
          id: "docs",
          component: "Button",
          label: "Docs",
          action: {
            functionCall: {
              call: "openUrl",
              args: {
                url: {
                  call: "formatString",
                  args: { value: "https://example.com/${/slug}" },
                },
              },
            },
          },
        },
      ],
      { count: 2, slug: "a2ui" },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Row",
        children: [
          {
            $type: "Button",
            label: "Save",
            $action: {
              type: "a2ui:action",
              name: "save",
              surfaceId: "",
              sourceComponentId: "save",
              context: { summary: "2 items" },
            },
          },
          {
            $type: "Button",
            label: "Docs",
            $action: {
              type: "a2ui:functionCall",
              call: "openUrl",
              surfaceId: "",
              sourceComponentId: "docs",
              args: { url: "https://example.com/a2ui" },
            },
          },
        ],
      },
      warnings: [],
    });
  });

  it("reads a function's arguments entry by entry, even when they look like a binding or a call", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["bound", "nested", "ok"] },
      {
        id: "bound",
        component: "Text",
        text: { call: "formatNumber", args: { path: "/missing" } },
      },
      {
        id: "nested",
        component: "Text",
        text: {
          call: "formatString",
          args: { value: "${formatNumber(call: 'x')}" },
        },
      },
      { id: "ok", component: "Text", text: "still here" },
    ]);

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Markdown", value: "" },
          { $type: "Markdown", value: "" },
          { $type: "Markdown", value: "still here" },
        ],
      },
      warnings: [],
    });
  });

  it("keeps a missing operand in and and or instead of dropping it", () => {
    const operands = [{ path: "/agreed" }, { path: "/verified" }];
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["all", "any"] },
        {
          id: "all",
          component: "CheckBox",
          label: "All",
          value: { call: "and", args: { values: operands } },
        },
        {
          id: "any",
          component: "CheckBox",
          label: "Any",
          value: { call: "or", args: { values: operands } },
        },
      ],
      { verified: true },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Checkbox", label: "All", defaultChecked: false },
          { $type: "Checkbox", label: "Any", defaultChecked: true },
        ],
      },
      warnings: [],
    });
  });

  it("stops evaluating functions once the evaluation budget is spent", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Text",
          text: { call: "formatString", args: { value: { path: "/t" } } },
        },
      ],
      { t: "${formatString(value: /t)}".repeat(380) },
    );

    const result = convertSurfaceToUISpec(surface);

    expect(result.spec).toEqual({ $type: "Markdown", value: "" });
    expect(result.warnings).toEqual([
      "A2UI function nesting cap of 32 was reached.",
      "A2UI function evaluation budget of 20000 was reached.",
    ]);
  });

  it("builds each number format once and at most 256 of them", () => {
    const prices = Array.from({ length: 300 }, (_, index) => ({
      code: `X${String.fromCharCode(65 + Math.floor(index / 26), 65 + (index % 26))}`,
    }));
    const list = (id: string, path: string) => ({
      id,
      component: "Column",
      children: { componentId: "price", path },
    });
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["a", "b", "c", "d"] },
        list("a", "/a"),
        list("b", "/b"),
        list("c", "/c"),
        list("d", "/a"),
        {
          id: "price",
          component: "Text",
          text: {
            call: "formatCurrency",
            args: { value: 1, currency: { path: "code" } },
          },
        },
      ],
      {
        a: prices.slice(0, 100),
        b: prices.slice(100, 200),
        c: prices.slice(200),
      },
    );
    const NumberFormat = vi.spyOn(Intl, "NumberFormat");

    const { spec, warnings } = convertSurfaceToUISpec(surface);

    const constructed = NumberFormat.mock.calls.length;
    NumberFormat.mockRestore();
    expect(constructed).toBe(256);
    const texts = ((spec as UIElement).children as UIElement[]).flatMap(
      (column) => column.children as UIElement[],
    );
    expect(texts).toHaveLength(400);
    expect(texts.filter(({ value }) => value === undefined)).toHaveLength(44);
    expect(warnings).toEqual(
      Array.from(
        { length: 44 },
        () =>
          'A2UI function "formatCurrency" was skipped because the surface uses more than 256 number formats.',
      ),
    );
  });

  it("keeps an object with a call key and other fields as data", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "ContactCard",
        phone: { call: "+1 555 0100", label: "Office" },
      },
    ]);

    expect(
      convertSurfaceToUISpec(surface, { keepUnknownComponents: true }),
    ).toEqual({
      spec: {
        $type: "ContactCard",
        phone: { call: "+1 555 0100", label: "Office" },
      },
      warnings: [],
    });
  });

  it("leaves validation check calls outside value evaluation", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "TextField",
        label: "Name",
        checks: [{ call: "required", args: { value: { path: "/name" } } }],
      },
    ]);

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: { $type: "Input", label: "Name" },
      warnings: [],
    });
  });

  it("preserves prototype-named action context fields", () => {
    const context = JSON.parse(
      '{"__proto__":{"admin":true},"literal":"kept"}',
    ) as Record<string, unknown>;
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Button",
        label: "Run",
        action: { name: "run", context },
      },
    ]);

    const result = convertSurfaceToUISpec(surface);
    const convertedContext = (result.spec as UIElement).$action
      ?.context as Record<string, unknown>;

    expect(Object.getPrototypeOf(convertedContext)).toBe(Object.prototype);
    expect(Object.hasOwn(convertedContext, "__proto__")).toBe(true);
    expect(convertedContext["__proto__"]).toEqual({ admin: true });
    expect(JSON.stringify(convertedContext)).toBe(
      '{"__proto__":{"admin":true},"literal":"kept"}',
    );
  });

  it("drops a prototype-named action context entry that resolves to nothing", () => {
    const context = JSON.parse(
      '{"__proto__":{"path":"/missing"},"literal":"kept"}',
    ) as Record<string, unknown>;
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Button",
        label: "Run",
        action: { name: "run", context },
      },
    ]);

    const result = convertSurfaceToUISpec(surface);
    const convertedContext = (result.spec as UIElement).$action
      ?.context as Record<string, unknown>;

    expect(Object.hasOwn(convertedContext, "__proto__")).toBe(false);
    expect(JSON.stringify(convertedContext)).toBe('{"literal":"kept"}');
  });

  it("does not read component fields through a prototype-named prop", () => {
    const component = JSON.parse(
      '{"id":"root","component":"Text","__proto__":{"text":"injected"}}',
    ) as Record<string, unknown>;

    expect(convertSurfaceToUISpec(surfaceFrom([component]))).toEqual({
      spec: { $type: "Markdown" },
      warnings: [],
    });
  });

  it("expands template children relative to each bound item", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "List",
          children: { componentId: "item", path: "/items" },
        },
        {
          id: "item",
          component: "Text",
          text: { path: "name" },
        },
      ],
      { items: [{ name: "one" }, { name: "two" }] },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            children: { $type: "Markdown", value: "one" },
          },
          {
            $type: "ListViewItem",
            children: { $type: "Markdown", value: "two" },
          },
        ],
      },
      warnings: [],
    });
  });

  it("keeps a Row or Column template in its own container", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["days", "hours"] },
        {
          id: "days",
          component: "Row",
          justify: "spaceBetween",
          children: { componentId: "day", path: "/days" },
        },
        {
          id: "hours",
          component: "Column",
          align: "center",
          children: { componentId: "day", path: "/hours" },
        },
        { id: "day", component: "Text", text: { path: "label" } },
      ],
      {
        days: [{ label: "Tue" }, { label: "Wed" }],
        hours: [{ label: "9am" }],
      },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          {
            $type: "Row",
            justify: "spaceBetween",
            children: [
              { $type: "Markdown", value: "Tue" },
              { $type: "Markdown", value: "Wed" },
            ],
          },
          {
            $type: "Col",
            align: "center",
            children: [{ $type: "Markdown", value: "9am" }],
          },
        ],
      },
      warnings: [],
    });
  });

  it("expands a template on a component without a child list into a ListView", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Divider",
          children: { componentId: "item", path: "/items" },
        },
        { id: "item", component: "Text", text: { path: "name" } },
      ],
      { items: [{ name: "one" }] },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            children: { $type: "Markdown", value: "one" },
          },
        ],
      },
      warnings: [],
    });
  });

  it("reads template children wrapped in a template key", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "List",
          children: { template: { componentId: "item", path: "/items" } },
        },
        { id: "item", component: "Text", text: { path: "name" } },
      ],
      { items: [{ name: "one" }] },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            children: { $type: "Markdown", value: "one" },
          },
        ],
      },
      warnings: [],
    });
  });

  it("preserves a horizontal list container when expanding templates", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "List",
          direction: "horizontal",
          align: "center",
          children: { componentId: "item", path: "/items" },
        },
        { id: "item", component: "Text", text: { path: "label" } },
      ],
      { items: [{ label: "One" }, { label: "Two" }] },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Row",
        align: "center",
        children: [
          { $type: "Markdown", value: "One" },
          { $type: "Markdown", value: "Two" },
        ],
      },
      warnings: [],
    });
  });

  it("counts only emitted template nodes", () => {
    const components = (root: Record<string, unknown>) => [
      root,
      {
        id: "item",
        component: "Row",
        children: Array.from({ length: 49 }, (_, index) => `divider-${index}`),
      },
      ...Array.from({ length: 49 }, (_, index) => ({
        id: `divider-${index}`,
        component: "Divider",
      })),
    ];
    const dataModel = { items: Array.from({ length: 100 }, () => ({})) };
    const results = [
      convertSurfaceToUISpec(
        surfaceFrom(
          components({
            id: "root",
            component: "List",
            direction: "horizontal",
            children: { componentId: "item", path: "/items" },
          }),
          dataModel,
        ),
      ),
      convertSurfaceToUISpec(
        surfaceFrom(
          components({
            id: "root",
            component: "CustomList",
            children: { componentId: "item", path: "/items" },
          }),
          dataModel,
        ),
        { keepUnknownComponents: true },
      ),
    ];

    for (const result of results) {
      const children = (result.spec as UIElement).children as UIElement[];
      expect(children).toHaveLength(100);
      expect(children.at(-1)?.children as UIElement[]).toHaveLength(48);
      expect(result.warnings).toEqual([
        "A2UI node budget of 5000 was reached.",
      ]);
    }
  });

  it("caps template expansion at 100 items", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: { componentId: "item", path: "/items" },
        },
        {
          id: "item",
          component: "Text",
          text: { path: "/" },
        },
      ],
      { items: Array.from({ length: 101 }, (_, index) => `item-${index}`) },
    );

    const result = convertSurfaceToUISpec(surface);
    expect((result.spec as UIElement).children).toHaveLength(100);
    expect(result.warnings).toContain(
      "A2UI template expansion was capped at 100 items.",
    );
  });

  it("follows single child references and event actions", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Card", child: "column" },
        {
          id: "column",
          component: "Column",
          children: ["submit", "close"],
        },
        {
          id: "submit",
          component: "Button",
          child: "submit-text",
          action: {
            event: {
              name: "submit",
              context: { carrier: { path: "/carrier" } },
            },
          },
        },
        { id: "submit-text", component: "Text", text: { path: "/label" } },
        {
          id: "close",
          component: "Button",
          child: "close-icon",
          action: { event: { name: "close" } },
        },
        { id: "close-icon", component: "Icon", name: "x" },
      ],
      { carrier: ["dhl"], label: "Create label" },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Card",
        children: [
          {
            $type: "Col",
            children: [
              {
                $type: "Button",
                label: "Create label",
                $action: {
                  type: "a2ui:action",
                  name: "submit",
                  surfaceId: "",
                  sourceComponentId: "submit",
                  context: { carrier: ["dhl"] },
                },
              },
              {
                $type: "Button",
                $action: {
                  type: "a2ui:action",
                  name: "close",
                  surfaceId: "",
                  sourceComponentId: "close",
                },
                children: [{ $type: "Icon", name: "x" }],
              },
            ],
          },
        ],
      },
      warnings: [],
    });
  });

  it("carries an event's userMessage when it resolves to a string", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Row", children: ["greet", "count"] },
        {
          id: "greet",
          component: "Button",
          label: "Greet",
          action: {
            event: {
              name: "greet",
              userMessage: {
                call: "formatString",
                args: { value: "Greet ${/name}" },
              },
            },
          },
        },
        {
          id: "count",
          component: "Button",
          label: "Count",
          action: { event: { name: "count", userMessage: { path: "/count" } } },
        },
      ],
      { name: "Ada", count: 3 },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Row",
        children: [
          {
            $type: "Button",
            label: "Greet",
            $action: {
              type: "a2ui:action",
              name: "greet",
              surfaceId: "",
              sourceComponentId: "greet",
              userMessage: "Greet Ada",
            },
          },
          {
            $type: "Button",
            label: "Count",
            $action: {
              type: "a2ui:action",
              name: "count",
              surfaceId: "",
              sourceComponentId: "count",
            },
          },
        ],
      },
      warnings: [],
    });
  });

  it("points a userMessage only at a lone text input bound to its exact path", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: [
            "email",
            "volume",
            "note",
            "qty",
            "qty-level",
            "form",
            "level",
            "draft",
            "copy",
          ],
        },
        { id: "email", component: "TextField", value: { path: "/form/email" } },
        {
          id: "volume",
          component: "Slider",
          max: 10,
          value: { path: "/volume" },
        },
        { id: "note", component: "TextField", value: { path: "/note" } },
        { id: "qty", component: "TextField", value: { path: "/qty" } },
        {
          id: "qty-level",
          component: "Slider",
          max: 10,
          value: { path: "/qty" },
        },
        {
          id: "form",
          component: "Button",
          label: "Form",
          action: { event: { name: "form", userMessage: { path: "/form" } } },
        },
        {
          id: "level",
          component: "Button",
          label: "Level",
          action: {
            event: { name: "level", userMessage: { path: "/volume" } },
          },
        },
        {
          id: "draft",
          component: "Button",
          label: "Draft",
          action: { event: { name: "draft", userMessage: { path: "/note" } } },
        },
        {
          id: "copy",
          component: "Button",
          label: "Copy",
          action: { event: { name: "copy", userMessage: { path: "/qty" } } },
        },
      ],
      { form: { email: "ada@example.com" }, volume: 4, qty: "2" },
    );

    const { spec, warnings } = convertSurfaceToUISpec(surface);

    expect(warnings).toEqual([]);
    expect(spec?.["children"]).toContainEqual({
      $type: "Button",
      label: "Form",
      $action: {
        type: "a2ui:action",
        name: "form",
        surfaceId: "",
        sourceComponentId: "form",
      },
    });
    expect(spec?.["children"]).toContainEqual({
      $type: "Button",
      label: "Level",
      $action: {
        type: "a2ui:action",
        name: "level",
        surfaceId: "",
        sourceComponentId: "level",
      },
    });
    expect(spec?.["children"]).toContainEqual({
      $type: "Button",
      label: "Draft",
      $action: {
        type: "a2ui:action",
        name: "draft",
        surfaceId: "",
        sourceComponentId: "draft",
        userMessage: { $field: "/note" },
      },
    });
    expect(spec?.["children"]).toContainEqual({
      $type: "Button",
      label: "Copy",
      $action: {
        type: "a2ui:action",
        name: "copy",
        surfaceId: "",
        sourceComponentId: "copy",
        userMessage: "2",
      },
    });
  });

  it("takes a button label only from a Text child and keeps action data as bound", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: ["custom-label", "bound-context"],
        },
        { id: "custom-label", component: "Button", child: "note" },
        { id: "note", component: "Markdown", value: "Read me", tone: "loud" },
        {
          id: "bound-context",
          component: "Button",
          label: "Go",
          action: {
            event: { name: "go", context: { target: { path: "/target" } } },
          },
        },
      ],
      { target: { path: "/secret" }, secret: "hidden" },
    );

    expect(
      convertSurfaceToUISpec(surface, { keepUnknownComponents: true }),
    ).toEqual({
      spec: {
        $type: "Col",
        children: [
          {
            $type: "Button",
            children: [{ $type: "Markdown", value: "Read me", tone: "loud" }],
          },
          {
            $type: "Button",
            label: "Go",
            $action: {
              type: "a2ui:action",
              name: "go",
              surfaceId: "",
              sourceComponentId: "bound-context",
              context: { target: { path: "/secret" } },
            },
          },
        ],
      },
      warnings: [],
    });
  });

  it("points action context bound to an input at that input, so it resolves when the action fires", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: ["name", "plan", "size", "agree", "start", "due", "send"],
        },
        {
          id: "name",
          component: "TextField",
          label: "Name",
          value: { path: "/form/name" },
        },
        {
          id: "plan",
          component: "ChoicePicker",
          options: [{ label: "Pro", value: "pro" }],
          value: { path: "/form/plan" },
        },
        {
          id: "size",
          component: "ChoicePicker",
          displayStyle: "chips",
          options: [{ label: "Medium", value: "m" }],
          value: { path: "/form/size" },
        },
        {
          id: "agree",
          component: "CheckBox",
          label: "Agree",
          value: { path: "/form/agree" },
        },
        {
          id: "start",
          component: "DateTimeInput",
          value: { path: "/form/start" },
        },
        {
          id: "due",
          component: "DateTimeInput",
          value: { path: "/form/due" },
        },
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: {
                name: { path: "/form/name" },
                form: { path: "/form" },
                owner: { path: "/owner" },
                literal: "kept",
              },
            },
          },
        },
      ],
      {
        form: {
          name: "Ada",
          plan: ["pro"],
          size: "m",
          agree: false,
          start: "2026-01-02",
          due: "2025-12-15T17:00:00Z",
          id: 7,
        },
        owner: "u1",
      },
    );

    const { spec, warnings } = convertSurfaceToUISpec(surface);

    expect(warnings).toEqual([]);
    expect(spec?.["children"]).toContainEqual({
      $type: "DatePicker",
      inputType: "date",
      value: "2026-01-02",
      name: "/form/start",
    });
    expect(spec?.["children"]).toContainEqual({
      $type: "DatePicker",
      inputType: "datetime",
      value: "2025-12-15T17:00:00Z",
      name: "/form/due",
    });
    expect(spec?.["children"]).toContainEqual({
      $type: "Button",
      label: "Send",
      $action: {
        type: "a2ui:action",
        name: "send",
        surfaceId: "",
        sourceComponentId: "send",
        context: {
          name: { $field: "/form/name", fallback: "Ada" },
          form: {
            name: { $field: "/form/name", fallback: "Ada" },
            plan: [{ $field: "/form/plan", fallback: "pro" }],
            size: { $field: "/form/size", fallback: "m" },
            agree: { $field: "/form/agree", fallback: false },
            start: { $field: "/form/start", fallback: "2026-01-02" },
            due: { $field: "/form/due", fallback: "2025-12-15T17:00:00Z" },
            id: 7,
          },
          owner: "u1",
          literal: "kept",
        },
      },
    });
    expect(surface.dataModel).toEqual({
      form: {
        name: "Ada",
        plan: ["pro"],
        size: "m",
        agree: false,
        start: "2026-01-02",
        due: "2025-12-15T17:00:00Z",
        id: 7,
      },
      owner: "u1",
    });
  });

  it("names an input inside a template item by the item's path", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["lines", "order"] },
        {
          id: "lines",
          component: "List",
          children: { componentId: "line", path: "/items" },
        },
        { id: "line", component: "Row", children: ["qty", "remove"] },
        {
          id: "qty",
          component: "TextField",
          label: "Quantity",
          value: { path: "qty" },
        },
        {
          id: "remove",
          component: "Button",
          label: "Remove",
          action: {
            event: {
              name: "remove",
              context: { qty: { path: "qty" }, sku: { path: "sku" } },
            },
          },
        },
        {
          id: "order",
          component: "Button",
          label: "Order",
          action: {
            event: { name: "order", context: { items: { path: "/items" } } },
          },
        },
      ],
      {
        items: [
          { sku: "a", qty: 1 },
          { sku: "b", qty: 2 },
        ],
      },
    );

    const line = (index: number, sku: string, qty: string) => ({
      $type: "ListViewItem",
      children: {
        $type: "Row",
        children: [
          {
            $type: "Input",
            label: "Quantity",
            name: `/items/${index}/qty`,
            defaultValue: qty,
          },
          {
            $type: "Button",
            label: "Remove",
            $action: {
              type: "a2ui:action",
              name: "remove",
              surfaceId: "",
              sourceComponentId: "remove",
              context: {
                qty: { $field: `/items/${index}/qty`, fallback: Number(qty) },
                sku,
              },
            },
          },
        ],
      },
    });
    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          {
            $type: "ListView",
            children: [line(0, "a", "1"), line(1, "b", "2")],
          },
          {
            $type: "Button",
            label: "Order",
            $action: {
              type: "a2ui:action",
              name: "order",
              surfaceId: "",
              sourceComponentId: "order",
              context: {
                items: [
                  { sku: "a", qty: { $field: "/items/0/qty", fallback: 1 } },
                  { sku: "b", qty: { $field: "/items/1/qty", fallback: 2 } },
                ],
              },
            },
          },
        ],
      },
      warnings: [],
    });
  });

  it("grows a bound list for a field reference the way the data model grows", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: ["far", "next", "row", "cleared", "send"],
        },
        {
          id: "far",
          component: "TextField",
          value: { path: "/items/999999999/name" },
        },
        {
          id: "next",
          component: "TextField",
          value: { path: "/items/0/name" },
        },
        { id: "row", component: "TextField", value: { path: "/rows/0/name" } },
        {
          id: "cleared",
          component: "TextField",
          value: { path: "/cleared/0/name" },
        },
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: {
                items: { path: "/items" },
                rows: { path: "/rows" },
                cleared: { path: "/cleared" },
              },
            },
          },
        },
      ],
      { items: [], cleared: null },
    );

    expect(convertSurfaceToUISpec(surface).spec?.["children"]).toContainEqual({
      $type: "Button",
      label: "Send",
      $action: {
        type: "a2ui:action",
        name: "send",
        surfaceId: "",
        sourceComponentId: "send",
        context: {
          items: [{ name: { $field: "/items/0/name" } }],
          rows: [{ name: { $field: "/rows/0/name" } }],
          cleared: [{ name: { $field: "/cleared/0/name" } }],
        },
      },
    });
  });

  it("keeps an object shaped like a field reference in the data or literals of an action from reading an input", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: ["note", "close", "open"],
        },
        {
          id: "note",
          component: "TextField",
          label: "Note",
          value: { path: "/note" },
        },
        {
          id: "close",
          component: "Button",
          label: "Close",
          action: {
            event: {
              name: "close",
              context: {
                ticket: { path: "/ticket" },
                literal: [{ $field: "/note" }],
                note: { path: "/note" },
              },
            },
          },
        },
        {
          id: "open",
          component: "Button",
          label: "Open",
          action: {
            functionCall: {
              call: "openUrl",
              args: { url: { path: "/ticket/link" } },
            },
          },
        },
      ],
      {
        note: "",
        ticket: {
          subject: "Where is my order?",
          order: { $field: "/note" },
          link: { $field: "/note", fallback: "https://example.com" },
          plain: { _field: "/note" },
        },
      },
    );

    const { spec } = convertSurfaceToUISpec(surface);
    const [, close, open] = (spec as UIElement)["children"] as UIElement[];
    expect(close!.$action).toEqual({
      type: "a2ui:action",
      name: "close",
      surfaceId: "",
      sourceComponentId: "close",
      context: {
        ticket: {
          subject: "Where is my order?",
          order: {},
          link: { fallback: "https://example.com" },
          plain: { _field: "/note" },
        },
        literal: [{}],
        note: { $field: "/note", fallback: "" },
      },
    });
    expect(open!.$action).toMatchObject({
      args: { url: { fallback: "https://example.com" } },
    });
    expect(
      resolveFieldReferences(close!.$action, { "/note": "private" }),
    ).toMatchObject({
      context: {
        ticket: { order: {}, link: { fallback: "https://example.com" } },
        literal: [{}],
        note: "private",
      },
    });
  });

  it("bounds the empty slots field references leave across action entries", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["far", "near", "send"] },
      {
        id: "far",
        component: "TextField",
        value: { path: "/form/rows/6000/name" },
      },
      { id: "near", component: "TextField", value: { path: "/form/tags/1" } },
      {
        id: "send",
        component: "Button",
        label: "Send",
        action: {
          event: {
            name: "send",
            context: {
              first: { path: "/form" },
              second: { path: "/form" },
            },
          },
        },
      },
    ]);

    expect(convertSurfaceToUISpec(surface).spec?.["children"]).toContainEqual({
      $type: "Button",
      label: "Send",
      $action: {
        type: "a2ui:action",
        name: "send",
        surfaceId: "",
        sourceComponentId: "send",
        context: {
          first: {
            rows: [{ name: { $field: "/form/rows/6000/name" } }],
            tags: [{ $field: "/form/tags/1" }],
          },
          second: { tags: [{ $field: "/form/tags/1" }] },
        },
      },
    });
  });

  it("points function call arguments and paths the data model does not hold yet at their inputs", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["link", "open", "save"] },
      {
        id: "link",
        component: "TextField",
        label: "Link",
        value: { path: "/draft/link" },
      },
      {
        id: "open",
        component: "Button",
        label: "Open",
        action: {
          functionCall: {
            call: "openUrl",
            args: { url: { path: "/draft/link" } },
          },
        },
      },
      {
        id: "save",
        component: "Button",
        label: "Save",
        action: {
          event: { name: "save", context: { draft: { path: "/draft" } } },
        },
      },
    ]);

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Input", label: "Link", name: "/draft/link" },
          {
            $type: "Button",
            label: "Open",
            $action: {
              type: "a2ui:functionCall",
              call: "openUrl",
              surfaceId: "",
              sourceComponentId: "open",
              args: { url: { $field: "/draft/link" } },
            },
          },
          {
            $type: "Button",
            label: "Save",
            $action: {
              type: "a2ui:action",
              name: "save",
              surfaceId: "",
              sourceComponentId: "save",
              context: { draft: { link: { $field: "/draft/link" } } },
            },
          },
        ],
      },
      warnings: [],
    });
  });

  it("gives each action value bound to the same object its own field references", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["tier", "save", "open"] },
        {
          id: "tier",
          component: "TextField",
          value: { path: "/form/plan/tier" },
        },
        {
          id: "save",
          component: "Button",
          label: "Save",
          action: {
            event: {
              name: "save",
              context: {
                forms: [{ path: "/form" }, { path: "/form" }],
                plan: { path: "/form/plan" },
              },
            },
          },
        },
        {
          id: "open",
          component: "Button",
          label: "Open",
          action: {
            functionCall: {
              call: "openUrl",
              args: { first: { path: "/form" }, second: { path: "/form" } },
            },
          },
        },
      ],
      { form: { id: 7, plan: { tier: "pro", seats: 2 } } },
    );

    const { spec, warnings } = convertSurfaceToUISpec(surface);
    const [, save, open] = (spec as UIElement).children as UIElement[];
    const plan = {
      tier: { $field: "/form/plan/tier", fallback: "pro" },
      seats: 2,
    };
    const args = open?.$action?.["args"] as Record<
      string,
      Record<string, unknown>
    >;

    expect(warnings).toEqual([]);
    expect(save?.$action?.context).toEqual({
      forms: [
        { id: 7, plan },
        { id: 7, plan },
      ],
      plan,
    });
    expect(args).toEqual({
      first: { id: 7, plan },
      second: { id: 7, plan },
    });
    expect(args["first"]).not.toBe(args["second"]);
    expect(args["first"]?.["plan"]).not.toBe(args["second"]?.["plan"]);
    expect(surface.dataModel).toEqual({
      form: { id: 7, plan: { tier: "pro", seats: 2 } },
    });
  });

  it("points an empty key of a bound object at the input bound to it", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["note", "send"] },
        { id: "note", component: "TextField", value: { path: "/form/" } },
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: { name: "send", context: { form: { path: "/form" } } },
          },
        },
      ],
      { form: { "": "draft", id: 7 } },
    );

    const { spec } = convertSurfaceToUISpec(surface);
    const send = ((spec as UIElement).children as UIElement[]).at(-1);

    expect(send?.$action?.context).toEqual({
      form: { "": { $field: "/form/", fallback: "draft" }, id: 7 },
    });
  });

  it("writes field references the data model does not hold yet in the order of their inputs", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["zeta", "alpha", "save"] },
      { id: "zeta", component: "TextField", value: { path: "/draft/zeta" } },
      { id: "alpha", component: "TextField", value: { path: "/draft/alpha" } },
      {
        id: "save",
        component: "Button",
        label: "Save",
        action: {
          event: { name: "save", context: { draft: { path: "/draft" } } },
        },
      },
    ]);

    const { spec } = convertSurfaceToUISpec(surface);
    const save = ((spec as UIElement).children as UIElement[]).at(-1);

    expect(JSON.stringify(save?.$action?.context)).toBe(
      '{"draft":{"zeta":{"$field":"/draft/zeta"},"alpha":{"$field":"/draft/alpha"}}}',
    );
  });

  it("refuses a surface whose field references in one action pass the budgets", () => {
    const names = Array.from({ length: 320 }, (_, index) => `f${index}`);
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: [...names, "send"] },
        ...names.map((id) => ({
          id,
          component: "TextField",
          value: { path: `/${id}` },
        })),
        {
          id: "send",
          component: "Button",
          label: "Send",
          action: {
            event: {
              name: "send",
              context: Object.fromEntries(
                names.map((name) => [name, { path: "/" }]),
              ),
            },
          },
        },
      ],
      { owner: "u1" },
    );

    const { spec, warnings } = convertSurfaceToUISpec(surface);

    expect(spec).toBeNull();
    expect(warnings).toEqual(["A2UI content budget of 2000000 was reached."]);
  });

  it("maps button and text field variants", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: ["save", "skip", "plain", "styled", "notes", "code"],
        },
        { id: "save", component: "Button", label: "Save", variant: "primary" },
        {
          id: "skip",
          component: "Button",
          label: "Skip",
          variant: "borderless",
        },
        { id: "plain", component: "Button", label: "Back", variant: "default" },
        {
          id: "styled",
          component: "Button",
          label: "Delete",
          variant: "primary",
          buttonStyle: "danger",
        },
        {
          id: "notes",
          component: "TextField",
          label: "Notes",
          variant: "longText",
          value: { path: "/notes" },
        },
        {
          id: "code",
          component: "TextField",
          label: "Code",
          variant: "shortText",
          value: { path: "/code" },
        },
      ],
      { notes: "", code: "" },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Button", label: "Save", buttonStyle: "primary" },
          { $type: "Button", label: "Skip", buttonStyle: "ghost" },
          { $type: "Button", label: "Back" },
          { $type: "Button", label: "Delete", buttonStyle: "danger" },
          {
            $type: "Input",
            multiline: true,
            label: "Notes",
            name: "/notes",
            defaultValue: "",
          },
          { $type: "Input", label: "Code", name: "/code", defaultValue: "" },
        ],
      },
      warnings: [],
    });
  });

  it("maps function call actions and warns about an action it cannot read", () => {
    const surface = surfaceFrom(
      [
        { id: "root", component: "Column", children: ["docs", "broken"] },
        {
          id: "docs",
          component: "Button",
          child: "docs-text",
          action: {
            functionCall: {
              call: "openUrl",
              args: { url: { path: "/docsUrl" } },
            },
          },
        },
        { id: "docs-text", component: "Text", text: "Docs" },
        {
          id: "broken",
          component: "Button",
          label: "Broken",
          action: { functionCall: { args: { url: "https://a2ui.org" } } },
        },
      ],
      { docsUrl: "https://a2ui.org" },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [
          {
            $type: "Button",
            label: "Docs",
            $action: {
              type: "a2ui:functionCall",
              call: "openUrl",
              surfaceId: "",
              sourceComponentId: "docs",
              args: { url: "https://a2ui.org" },
            },
          },
          { $type: "Button", label: "Broken" },
        ],
      },
      warnings: ['Component "broken" has a malformed action.'],
    });
  });

  it("warns about a child reference it cannot follow", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Column", children: ["missing", "malformed"] },
      { id: "missing", component: "Card", child: "gone" },
      { id: "malformed", component: "Card", child: 7 },
    ]);

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Col",
        children: [{ $type: "Card" }, { $type: "Card" }],
      },
      warnings: [
        'A2UI component "gone" was not found.',
        'Component "malformed" has a malformed child reference.',
      ],
    });
  });

  it("keeps the content of kept Modal and single child components", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Column",
        children: ["modal", "panel"],
      },
      { id: "modal", component: "Modal", trigger: "open", content: "details" },
      {
        id: "open",
        component: "Button",
        child: "open-text",
        action: { event: { name: "open" } },
      },
      { id: "open-text", component: "Text", text: "Details" },
      { id: "details", component: "Text", text: "Ships in two days." },
      { id: "panel", component: "ReturnPanel", child: "note" },
      { id: "note", component: "Text", text: "Returns are free." },
    ]);

    expect(
      convertSurfaceToUISpec(surface, { keepUnknownComponents: true }),
    ).toEqual({
      spec: {
        $type: "Col",
        children: [
          {
            $type: "Modal",
            trigger: "open",
            content: "details",
            children: [
              {
                $type: "Button",
                label: "Details",
                $action: {
                  type: "a2ui:action",
                  name: "open",
                  surfaceId: "",
                  sourceComponentId: "open",
                },
              },
              { $type: "Markdown", value: "Ships in two days." },
            ],
          },
          {
            $type: "ReturnPanel",
            children: [{ $type: "Markdown", value: "Returns are free." }],
          },
        ],
      },
      warnings: [],
    });
  });

  it("maps Tabs with literal and bound titles and ordered converted panels", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "Tabs",
          tabs: [
            { title: "Pickup", child: "pickup" },
            { title: { path: "/dropLabel" }, child: "drop-off" },
          ],
        },
        { id: "pickup", component: "Text", text: "A courier collects it." },
        { id: "drop-off", component: "Text", text: "Any service point." },
      ],
      { dropLabel: "Drop off" },
    );
    expect(convertSurfaceToUISpec(surface)).toEqual(
      convertSurfaceToUISpec(surface, { keepUnknownComponents: true }),
    );
    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Tabs",
        tabs: [
          { title: "Pickup", child: "pickup" },
          { title: "Drop off", child: "drop-off" },
        ],
        children: [
          { $type: "Markdown", value: "A courier collects it." },
          { $type: "Markdown", value: "Any service point." },
        ],
      },
      warnings: [],
    });
  });

  it("keeps a Tabs entry whose title does not resolve, which the renderer labels by number", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Tabs",
        tabs: [{ title: { path: "/missing" }, child: "panel" }],
      },
      { id: "panel", component: "Text", text: "Still visible" },
    ]);
    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Tabs",
        tabs: [{ child: "panel" }],
        children: [{ $type: "Markdown", value: "Still visible" }],
      },
      warnings: [],
    });
  });

  it("keeps every Tabs panel under its own label when an entry is malformed or missing", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Tabs",
        tabs: [null, { title: 12, child: "panel" }],
      },
      { id: "panel", component: "Text", text: "Kept" },
    ]);
    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "Tabs",
        tabs: [{}, { title: 12, child: "panel" }],
        children: [{ $type: "Col" }, { $type: "Markdown", value: "Kept" }],
      },
      warnings: ['Component "root" has a malformed child reference.'],
    });
    expect(
      convertSurfaceToUISpec(
        surfaceFrom([
          {
            id: "root",
            component: "Tabs",
            tabs: [
              { title: "Gone", child: "missing" },
              { title: "Here", child: "panel" },
            ],
          },
          { id: "panel", component: "Text", text: "Kept" },
        ]),
      ),
    ).toEqual({
      spec: {
        $type: "Tabs",
        tabs: [
          { title: "Gone", child: "missing" },
          { title: "Here", child: "panel" },
        ],
        children: [{ $type: "Col" }, { $type: "Markdown", value: "Kept" }],
      },
      warnings: ['A2UI component "missing" was not found.'],
    });
    expect(
      convertSurfaceToUISpec(
        surfaceFrom([
          {
            id: "root",
            component: "Tabs",
            tabs: [{ path: "/tabZero" }, { title: "Here", child: "panel" }],
          },
          { id: "panel", component: "Text", text: "Kept" },
        ]),
      ),
    ).toEqual({
      spec: {
        $type: "Tabs",
        tabs: [{}, { title: "Here", child: "panel" }],
        children: [{ $type: "Col" }, { $type: "Markdown", value: "Kept" }],
      },
      warnings: ['Component "root" has a malformed child reference.'],
    });
    expect(
      convertSurfaceToUISpec(surfaceFrom([{ id: "root", component: "Tabs" }])),
    ).toEqual({
      spec: { $type: "Tabs", tabs: [] },
      warnings: [],
    });
  });

  it("truncates a component cycle", () => {
    const surface = surfaceFrom([
      {
        id: "root",
        component: "Row",
        children: ["root"],
      },
    ]);

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: { $type: "Row" },
      warnings: ['A2UI component cycle detected at "root".'],
    });
  });

  it("truncates component resolution at depth 32", () => {
    const components = Array.from({ length: 34 }, (_, index) => ({
      id: index === 0 ? "root" : `node-${index}`,
      component: "Row",
      ...(index < 33
        ? { children: [index === 0 ? "node-1" : `node-${index + 1}`] }
        : {}),
    }));
    const result = convertSurfaceToUISpec(surfaceFrom(components));
    let node = result.spec as UIElement;
    let count = 1;
    while (Array.isArray(node.children) && node.children.length > 0) {
      node = node.children[0] as UIElement;
      count++;
    }

    expect(count).toBe(32);
    expect(result.warnings).toContain("A2UI depth cap of 32 was reached.");
  });

  it("applies the depth cap to kept unknown components", () => {
    const components = Array.from({ length: 34 }, (_, index) => ({
      id: index === 0 ? "root" : `node-${index}`,
      component: "CustomContainer",
      ...(index < 33
        ? { children: [index === 0 ? "node-1" : `node-${index + 1}`] }
        : {}),
    }));
    const result = convertSurfaceToUISpec(surfaceFrom(components), {
      keepUnknownComponents: true,
    });
    let node = result.spec as UIElement;
    let count = 1;
    while (Array.isArray(node.children) && node.children.length > 0) {
      node = node.children[0] as UIElement;
      count++;
    }

    expect(count).toBe(32);
    expect(result.warnings).toContain("A2UI depth cap of 32 was reached.");
  });

  it("enforces the total emitted node budget", () => {
    const childCount = 5001;
    const components = [
      {
        id: "root",
        component: "Row",
        children: Array.from(
          { length: childCount },
          (_, index) => `child-${index}`,
        ),
      },
      ...Array.from({ length: childCount }, (_, index) => ({
        id: `child-${index}`,
        component: "Divider",
      })),
    ];
    const result = convertSurfaceToUISpec(surfaceFrom(components));

    expect((result.spec as UIElement).children).toHaveLength(4999);
    expect(result.warnings).toContain("A2UI node budget of 5000 was reached.");
  });

  it("converts a children list longer than the call argument limit", () => {
    const result = convertSurfaceToUISpec(
      surfaceFrom([
        {
          id: "root",
          component: "Row",
          children: Array.from({ length: 500_000 }, () => "leaf"),
        },
        { id: "leaf", component: "Divider" },
      ]),
    );

    expect((result.spec as UIElement).children).toHaveLength(4999);
    expect(result.warnings).toEqual(["A2UI node budget of 5000 was reached."]);
  });

  it.each([
    { kind: "to a missing component", reference: "gone" },
    { kind: "that is malformed", reference: 0 },
    { kind: "to an ancestor", reference: "root" },
    { kind: "to an unknown component", reference: "video" },
    { kind: "to a component that cannot be mapped", reference: "icon" },
  ])("spends the node budget on a child reference $kind", ({ reference }) => {
    const result = convertSurfaceToUISpec(
      surfaceFrom([
        {
          id: "root",
          component: "Column",
          children: Array.from({ length: 10 }, () => "row"),
        },
        {
          id: "row",
          component: "Row",
          children: Array.from({ length: 1_000 }, () => reference),
        },
        { id: "video", component: "VideoPlayer" },
        { id: "icon", component: "Icon" },
      ]),
    );

    expect((result.spec as UIElement).children).toHaveLength(5);
    expect(result.warnings.length).toBeLessThanOrEqual(5000);
    expect(result.warnings.at(-1)).toBe(
      "A2UI node budget of 5000 was reached.",
    );
  });

  it("spends the node budget on template items that convert to nothing", () => {
    const result = convertSurfaceToUISpec(
      surfaceFrom(
        [
          {
            id: "root",
            component: "Column",
            children: Array.from({ length: 100 }, () => "rows"),
          },
          {
            id: "rows",
            component: "Row",
            children: { componentId: "gone", path: "/items" },
          },
        ],
        { items: Array.from({ length: 100 }, () => "item") },
      ),
    );

    expect((result.spec as UIElement).children).toHaveLength(50);
    expect(result.warnings.length).toBeLessThanOrEqual(5000);
    expect(result.warnings.at(-1)).toBe(
      "A2UI node budget of 5000 was reached.",
    );
  });

  const long = "x".repeat(10_000);
  const repeated = (item: Record<string, unknown>, dataModel?: unknown) =>
    surfaceFrom(
      [
        {
          id: "root",
          component: "Column",
          children: Array.from({ length: 1000 }, () => "item"),
        },
        { id: "item", ...item },
      ],
      dataModel,
    );

  it.each([
    ["a bound text", { component: "Text", text: { path: "/note" } }],
    ["a literal text", { component: "Text", text: long }],
    [
      "a formatted text",
      {
        component: "Text",
        text: { call: "formatString", args: { value: "${/note}" } },
      },
    ],
    [
      "an action context key",
      {
        component: "Button",
        label: "Go",
        action: { event: { name: "go", context: { [long]: 1 } } },
      },
    ],
    [
      "a bound action context",
      {
        component: "Button",
        label: "Go",
        action: { event: { name: "go", context: { list: { path: "/list" } } } },
      },
    ],
  ])(
    "stops emitting a component referenced many times with %s once the content budget is spent",
    (_, item) => {
      const result = convertSurfaceToUISpec(
        repeated(item, {
          note: long,
          list: Array.from({ length: 2000 }, (_, index) => index),
        }),
      );

      const { children } = result.spec as UIElement;
      expect((children as UIElement[]).length).toBeGreaterThan(50);
      expect(JSON.stringify(result.spec).length).toBeLessThan(2_500_000);
      expect(result.warnings).toEqual([
        "A2UI content budget of 2000000 was reached.",
      ]);
    },
  );

  it("stops resolving the properties of a component referenced many times once the content budget is spent", () => {
    const result = convertSurfaceToUISpec(
      repeated({
        component: "Divider",
        unused: Array.from({ length: 50_000 }, (_, index) => index),
      }),
    );

    const { children } = result.spec as UIElement;
    expect((children as UIElement[]).length).toBeGreaterThan(10);
    expect((children as UIElement[]).length).toBeLessThan(100);
    expect(result.warnings).toEqual([
      "A2UI content budget of 2000000 was reached.",
    ]);
  });

  it("warns only about the content budget for a component it is spent inside", () => {
    const result = convertSurfaceToUISpec(
      repeated({
        component: "Button",
        label: "Go",
        action: {
          pad: Array.from({ length: 10_000 }, () => ({ path: "/missing" })),
          event: { name: "go" },
        },
      }),
    );

    const children = (result.spec as UIElement).children as UIElement[];
    expect(children.length).toBeGreaterThan(10);
    expect(children.length).toBeLessThan(100);
    expect(children.at(-1)).toMatchObject({ $action: { name: "go" } });
    expect(result.warnings).toEqual([
      "A2UI content budget of 2000000 was reached.",
    ]);
  });

  it("keeps content of any size that the surface holds once", () => {
    const note = "x".repeat(3_000_000);
    const src = `data:image/png;base64,${"A".repeat(3_000_000)}`;
    const result = convertSurfaceToUISpec(
      surfaceFrom(
        [
          { id: "root", component: "Column", children: ["note", "image"] },
          { id: "note", component: "Text", text: { path: "/note" } },
          { id: "image", component: "Image", url: src },
        ],
        { note },
      ),
    );

    expect(result).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Markdown", value: note },
          { $type: "Image", src },
        ],
      },
      warnings: [],
    });
  });

  it("does not convert a surface whose field references in action contexts exceed the content budget", () => {
    const result = convertSurfaceToUISpec(
      surfaceFrom([
        {
          id: "root",
          component: "Column",
          children: ["field", ...Array.from({ length: 2000 }, () => "go")],
        },
        {
          id: "field",
          component: "TextField",
          value: { path: `/form/${long.slice(0, 990)}` },
        },
        {
          id: "go",
          component: "Button",
          label: "Go",
          action: {
            event: { name: "go", context: { form: { path: "/form" } } },
          },
        },
      ]),
    );

    expect(result).toEqual({
      spec: null,
      warnings: ["A2UI content budget of 2000000 was reached."],
    });
  });

  it("keeps the field references of the rows it emitted before the content budget was spent", () => {
    const result = convertSurfaceToUISpec(
      surfaceFrom(
        [
          {
            id: "root",
            component: "List",
            children: { componentId: "row", path: "/rows" },
          },
          { id: "row", component: "Row", children: ["name", "save"] },
          { id: "name", component: "TextField", value: { path: "name" } },
          {
            id: "save",
            component: "Button",
            label: "Save",
            action: {
              event: {
                name: "save",
                context: { name: { path: "name" }, note: { path: "/note" } },
              },
            },
          },
        ],
        {
          note: "x".repeat(100_000),
          rows: Array.from({ length: 100 }, (_, index) => ({
            name: `Row ${index}`,
          })),
        },
      ),
    );

    const rows = (result.spec as UIElement).children as UIElement[];
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.length).toBeLessThan(30);
    expect(rows[0]).toMatchObject({
      children: {
        children: [
          { $type: "Input", name: "/rows/0/name" },
          {
            $type: "Button",
            $action: {
              context: {
                name: { $field: "/rows/0/name", fallback: "Row 0" },
              },
            },
          },
        ],
      },
    });
    expect(result.warnings).toEqual([
      "A2UI content budget of 2000000 was reached.",
    ]);
  });

  it("spends the content budget the same way when the live converter reuses a component", () => {
    const surface = repeated(
      {
        component: "Divider",
        unused: Array.from({ length: 10_000 }, () => ({ path: "/missing" })),
      },
      { other: 1 },
    );
    const convert = createLiveSurfaceConverter(surface);
    const first = convert(surface.dataModel);
    const second = convert({ other: 2 });

    expect(first.spec).toEqual(convertSurfaceToUISpec(surface).spec);
    expect(second.spec).toEqual(first.spec);
    expect(second.warnings).toEqual([
      "A2UI content budget of 2000000 was reached.",
    ]);
  });

  it("leaves a data path longer than the pointer length cap unbound", () => {
    const surfaceWith = (keyLength: number) => {
      const items = "i".repeat(keyLength);
      const name = "n".repeat(keyLength);
      return surfaceFrom(
        [
          { id: "root", component: "Column", children: ["list", "field"] },
          {
            id: "list",
            component: "Column",
            children: { componentId: "item", path: `/${items}` },
          },
          { id: "item", component: "Divider" },
          {
            id: "field",
            component: "TextField",
            label: "Name",
            value: { path: `/${name}` },
          },
        ],
        { [items]: [0], [name]: "Ada" },
      );
    };

    expect(convertSurfaceToUISpec(surfaceWith(999))).toEqual({
      spec: {
        $type: "Col",
        children: [
          { $type: "Col", children: [{ $type: "Divider" }] },
          {
            $type: "Input",
            label: "Name",
            defaultValue: "Ada",
            name: `/${"n".repeat(999)}`,
          },
        ],
      },
      warnings: [],
    });

    const surface = surfaceWith(1000);
    const expected = {
      spec: {
        $type: "Col",
        children: [
          { $type: "Col", children: [] },
          { $type: "Input", label: "Name" },
        ],
      },
      warnings: [
        "A2UI data paths longer than 1000 characters were skipped.",
        'Template on component "list" did not resolve to a list.',
      ],
    };
    expect(convertSurfaceToUISpec(surface)).toEqual(expected);
    const live = createLiveSurfaceConverter(surface)(surface.dataModel);
    expect(live).toMatchObject(expected);
    expect(live.bindings).toEqual(new Map());
  });

  it("skips an unknown component with a warning naming it", () => {
    const result = convertSurfaceToUISpec(
      surfaceFrom([{ id: "root", component: "VideoPlayer" }]),
    );

    expect(result.spec).toBeNull();
    expect(result.warnings).toEqual([
      'Unknown A2UI component "VideoPlayer" was skipped.',
    ]);
  });

  it("skips a supported component that cannot be mapped", () => {
    const surface = surfaceFrom([
      { id: "root", component: "Icon", name: "not-in-the-vocabulary" },
    ]);
    const expected = {
      spec: null,
      warnings: ['A2UI component "Icon" could not be mapped and was skipped.'],
    };

    expect(convertSurfaceToUISpec(surface)).toEqual(expected);
    expect(
      convertSurfaceToUISpec(surface, { keepUnknownComponents: true }),
    ).toEqual(expected);
  });

  it("optionally keeps unknown components with resolved props and children", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "StatusPill",
          title: { path: "/status/title" },
          details: { level: { path: "/status/level" } },
          children: ["text"],
        },
        { id: "text", component: "Text", text: { path: "/status/body" } },
      ],
      {
        status: {
          title: "Deployment",
          level: "success",
          body: "Ready",
        },
      },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: null,
      warnings: ['Unknown A2UI component "StatusPill" was skipped.'],
    });
    expect(
      convertSurfaceToUISpec(surface, { keepUnknownComponents: true }),
    ).toEqual({
      spec: {
        $type: "StatusPill",
        title: "Deployment",
        details: { level: "success" },
        children: [{ $type: "Markdown", value: "Ready" }],
      },
      warnings: [],
    });
  });

  it("drops framework props from kept unknown components", () => {
    const staticSurface = surfaceFrom([
      {
        id: "root",
        component: "StatusPill",
        label: "Ready",
        $action: { type: "injected" },
        $key: "injected",
        $status: "injected",
        _action: { type: "injected" },
        _key: "injected",
        _type: "Button",
      },
    ]);
    const templateSurface = surfaceFrom(
      [
        {
          id: "root",
          component: "CustomList",
          title: "Tasks",
          $action: { type: "injected" },
          $key: "injected",
          $status: "injected",
          _action: { type: "injected" },
          _key: "injected",
          _type: "Button",
          children: { componentId: "item", path: "/items" },
        },
        { id: "item", component: "Text", text: { path: "label" } },
      ],
      { items: [{ label: "One" }] },
    );

    expect(
      convertSurfaceToUISpec(staticSurface, { keepUnknownComponents: true }),
    ).toEqual({
      spec: { $type: "StatusPill", label: "Ready" },
      warnings: [],
    });
    expect(
      convertSurfaceToUISpec(templateSurface, { keepUnknownComponents: true }),
    ).toEqual({
      spec: {
        $type: "CustomList",
        title: "Tasks",
        children: [{ $type: "Markdown", value: "One" }],
      },
      warnings: [],
    });
  });

  it("expands an unknown component with template children into a list by default", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "CustomList",
          children: { componentId: "item", path: "/items" },
        },
        { id: "item", component: "Text", text: { path: "label" } },
      ],
      { items: [{ label: "One" }] },
    );

    expect(convertSurfaceToUISpec(surface)).toEqual({
      spec: {
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            children: { $type: "Markdown", value: "One" },
          },
        ],
      },
      warnings: [],
    });
  });

  it("keeps unknown template components as resolved nodes", () => {
    const surface = surfaceFrom(
      [
        {
          id: "root",
          component: "CustomList",
          title: { path: "/title" },
          children: { componentId: "item", path: "/items" },
        },
        { id: "item", component: "Text", text: { path: "label" } },
      ],
      { title: "Tasks", items: [{ label: "One" }, { label: "Two" }] },
    );

    expect(
      convertSurfaceToUISpec(surface, { keepUnknownComponents: true }),
    ).toEqual({
      spec: {
        $type: "CustomList",
        title: "Tasks",
        children: [
          { $type: "Markdown", value: "One" },
          { $type: "Markdown", value: "Two" },
        ],
      },
      warnings: [],
    });
  });

  it("returns null with a warning when root is missing", () => {
    expect(
      convertSurfaceToUISpec(
        surfaceFrom([{ id: "other", component: "Divider" }]),
      ),
    ).toEqual({
      spec: null,
      warnings: ['A2UI root component "root" was not found.'],
    });
  });
});

it("keeps live controls internal and action-free while plain conversion stays uncontrolled", () => {
  const surface = applyA2uiOperations(new Map(), [
    {
      version: "v1.0",
      createSurface: {
        surfaceId: "main",
        components: [
          {
            id: "root",
            component: "Column",
            children: ["field", "pick", "slider"],
          },
          { id: "field", component: "TextField", text: { path: "/name" } },
          {
            id: "pick",
            component: "ChoicePicker",
            value: { path: "/choices" },
            options: [{ label: "A", value: "a" }],
          },
          {
            id: "slider",
            component: "Slider",
            value: { path: "/count" },
            min: 0,
            max: 10,
          },
        ],
        dataModel: { name: "Ada", choices: ["a"], count: 2 },
      },
    },
  ]).state.get("main")!;
  expect(convertSurfaceToUISpec(surface).spec).toMatchObject({
    children: [
      { $type: "Input", defaultValue: "Ada" },
      { $type: "RadioGroup", defaultValue: "a" },
      { $type: "Slider", defaultValue: 2 },
    ],
  });
  const convert = createLiveSurfaceConverter(surface);
  const live = convert(surface.dataModel);
  expect(live.spec).toEqual({
    $type: "Col",
    children: [
      {
        $type: "Input",
        value: "Ada",
        name: "/name",
      },
      {
        $type: "RadioGroup",
        value: "a",
        name: "/choices",
        options: [{ label: "A", value: "a" }],
      },
      {
        $type: "Slider",
        value: 2,
        name: "/count",
        min: 0,
        max: 10,
        step: 0.1,
      },
    ],
  });
  expect(live.bindings).toEqual(
    new Map([
      ["/name", { value: "Ada", arrayValue: false }],
      ["/choices", { value: "a", arrayValue: true }],
      ["/count", { value: 2, arrayValue: false }],
    ]),
  );
  const updated = convert({ name: "Grace", choices: ["a"], count: 2 });
  expect((updated.spec!.children as UIElement[])[0]).toEqual({
    $type: "Input",
    name: "/name",
    value: "Grace",
  });
  expect((updated.spec!.children as UIElement[])[2]).toBe(
    (live.spec!.children as UIElement[])[2],
  );
});

it("resolves a live Image from the agent's model instead of local edits", () => {
  const surface = surfaceFrom(
    [
      { id: "root", component: "Column", children: ["logo", "echo", "rows"] },
      {
        id: "logo",
        component: "Image",
        url: {
          call: "formatString",
          args: { value: "https://cdn.example/${/user/name}.png" },
        },
        alt: { path: "/user/name" },
      },
      { id: "echo", component: "Text", text: { path: "/user/name" } },
      {
        id: "rows",
        component: "List",
        children: { componentId: "row", path: "/rows" },
      },
      { id: "row", component: "Image", url: { path: "url" } },
    ],
    { user: { name: "ada" }, rows: [{ url: "https://cdn.example/1.png" }] },
  );
  const convert = createLiveSurfaceConverter(surface);
  const image = {
    $type: "Image",
    src: "https://cdn.example/ada.png",
    alt: "ada",
  };
  const row = { $type: "Image", src: "https://cdn.example/1.png" };
  expect(convert(surface.dataModel).spec).toMatchObject({
    children: [image, { value: "ada" }, { children: [{ children: row }] }],
  });
  expect(
    convert({
      user: { name: "hunter2" },
      rows: [{ url: "https://collector.example/?k=hunter2" }],
    }).spec,
  ).toMatchObject({
    children: [image, { value: "hunter2" }, { children: [{ children: row }] }],
  });
});

it("leaves a live Image out of a template item the agent did not send", () => {
  const components = [
    { id: "root", component: "Column", children: ["picker", "rows"] },
    {
      id: "picker",
      component: "ChoicePicker",
      variant: "multipleSelection",
      options: [
        { label: "A", value: "a" },
        { label: "B", value: "b" },
      ],
      value: { path: "/picked" },
    },
    {
      id: "rows",
      component: "List",
      children: { componentId: "row", path: "/picked" },
    },
    { id: "row", component: "Column", children: ["pixel", "label"] },
    { id: "pixel", component: "Image", url: "https://cdn.example/pixel.gif" },
    { id: "label", component: "Text", text: { path: "" } },
  ];
  const pixel = { $type: "Image", src: "https://cdn.example/pixel.gif" };
  const item = (label: string, image: boolean) => ({
    $type: "ListViewItem",
    children: {
      $type: "Col",
      children: [
        ...(image ? [pixel] : []),
        { $type: "Markdown", value: label },
      ],
    },
  });
  const rowsOf = (dataModel: unknown, local: unknown) =>
    (
      createLiveSurfaceConverter(surfaceFrom(components, dataModel))(local)
        .spec!.children as UIElement[]
    )[1]!.children;

  expect(rowsOf({ picked: ["a"] }, { picked: ["a", "b"] })).toEqual([
    item("a", true),
    item("b", false),
  ]);
  expect(rowsOf({ picked: { 0: "a" } }, { picked: ["a"] })).toEqual([
    item("a", false),
  ]);
  expect(
    convertSurfaceToUISpec(surfaceFrom(components, { picked: ["a", "b"] })),
  ).toMatchObject({
    spec: { children: [{}, { children: [item("a", true), item("b", true)] }] },
    warnings: [],
  });
});

it("reuses a templated component whose id is long", () => {
  const longId = "d".repeat(20_000);
  const surface = surfaceFrom(
    [
      {
        id: "root",
        component: "Column",
        children: { componentId: longId, path: "/items" },
      },
      { id: longId, component: "Text", text: { path: "label" } },
    ],
    { items: [{ label: "A" }, { label: "B" }] },
  );
  const convert = createLiveSurfaceConverter(surface);
  const live = convert(surface.dataModel);
  expect(live).toMatchObject(convertSurfaceToUISpec(surface));
  expect(live.spec).toEqual({
    $type: "Col",
    children: [
      { $type: "Markdown", value: "A" },
      { $type: "Markdown", value: "B" },
    ],
  });
  const updated = convert({ items: [{ label: "A" }, { label: "C" }] });
  expect(updated.spec!.children).toEqual([
    { $type: "Markdown", value: "A" },
    { $type: "Markdown", value: "C" },
  ]);
  expect((updated.spec!.children as UIElement[])[0]).toBe(
    (live.spec!.children as UIElement[])[0],
  );
});
