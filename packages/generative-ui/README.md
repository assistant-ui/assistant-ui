# @assistant-ui/generative-ui

Framework-neutral generative UI for assistant-ui. The root entry holds the React-free UI tree types and normalizer, `@assistant-ui/generative-ui/react` renders the tree with React, the `slack`, `teams`, and `a2ui` subpaths convert it for other surfaces, `@assistant-ui/generative-ui/spec` renders a library in generative-frame's spec mode (with React Native components under the `react-native` export condition), `@assistant-ui/generative-ui/spec/tree` converts a spec into the tree for the Slack and Teams subpaths, and `@assistant-ui/generative-ui/vue` does the same with Vue components.

## Installation

```bash
npm install @assistant-ui/generative-ui @assistant-ui/react zod
```

Every framework and library is an optional peer that only some subpaths need: `@assistant-ui/generative-ui/react` needs `react`, `@assistant-ui/react`, and `zod`; `@assistant-ui/generative-ui/spec` needs `react`, `zod`, and `generative-frame`, plus `react-native` on React Native; `@assistant-ui/generative-ui/spec/tree` needs only `generative-frame`; and `@assistant-ui/generative-ui/vue` needs `vue`, `zod`, and `generative-frame`. The root entry and the `slack`, `teams`, and `a2ui` subpaths need none of them.

## Usage

Declare the components the model is allowed to render in a library, then expose
them through the `present` tool. The model emits a `{ _type, ...props }` tree
(`_type` names the component, so a real `type` prop never collides); the tool
renders it against the library.

```tsx
"use client";

import { JSONGenerativeUI } from "@assistant-ui/generative-ui/react";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Tools,
} from "@assistant-ui/react";
import { useChatRuntime } from "@assistant-ui/ai-sdk";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { z } from "zod";

const generativeUI = new JSONGenerativeUI({
  library: {
    Card: {
      description: "A card container with a title.",
      properties: z.object({ title: z.string() }),
      render: ({ title, children }) => (
        <section className="card">
          <h3>{title}</h3>
          {children}
        </section>
      ),
    },
    Text: {
      description: "A run of text.",
      properties: z.object({ tone: z.enum(["muted", "normal"]).optional() }),
      render: ({ tone, children }) => <p data-tone={tone}>{children}</p>,
    },
  },
});

const toolkit = {
  present: generativeUI.present(),
};

function App() {
  const runtime = useChatRuntime({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });
  const config = AuiConfig({ tools: Tools({ toolkit }) });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      {/* your thread UI */}
    </AssistantRuntimeProvider>
  );
}
```

This example uses the AI SDK runtime, so also install `@assistant-ui/ai-sdk` and `ai`.

The client does not upload the `present` schema, so the model only sees the tool if your route [serves the schema](https://www.assistant-ui.com/docs/tools/generative-ui#serve-the-schema). Without a backend of your own, author the toolkit with `"use generative"` (below) and compile it with [`backendless`](https://www.assistant-ui.com/docs/tools/defining-tools#running-without-your-own-backend).

A node's `children` prop is rendered recursively, so components can be nested:

```json
{
  "_type": "Card",
  "title": "Hello",
  "children": [{ "_type": "Text", "tone": "muted", "children": "Nested text" }]
}
```

## Streaming props

By default a component renders only once its props have fully arrived, so
`render` always sees complete props. Opt into rendering from partial props with
`streamProperties`. When you do, `render` receives an injected `$status` prop
that discriminates the props: while `"streaming"` they are `Partial`, and once
`"done"` they are complete.

```tsx
const generativeUI = new JSONGenerativeUI({
  library: {
    Weather: {
      description: "A live weather card.",
      properties: z.object({ city: z.string(), temp: z.number() }),
      streamProperties: true,
      render: (props) => {
        if (props.$status === "done") {
          return <Card>{`${props.city}: ${props.temp}°`}</Card>; // complete props
        }
        return <Card>{props.city ?? "Loading…"}</Card>; // partial props
      },
    },
  },
});
```

`render` is a function of `props`, not a React component — but it runs on its
own fiber, so you can call hooks inside it as usual.

## `"use generative"` authoring

The examples above wire the library up by hand on the client. With the
`"use generative"` compiler (`@assistant-ui/next` or `@assistant-ui/vite`) you
can instead colocate a component's `properties` schema with its `render` and
expose the library as tools, and the build splits each half to the right target:
the schema goes to the server (so the model sees the tool), the `render` stays on
the client.

```tsx
"use generative";

import { z } from "zod";
import { Weather } from "@/components/weather";
import { defineToolkit } from "@assistant-ui/react";
import {
  JSONGenerativeUI,
  defineGenerativeComponents,
} from "@assistant-ui/generative-ui/react";

const generative = new JSONGenerativeUI({
  library: defineGenerativeComponents({
    Weather: {
      description: "Show a weather card.",
      properties: z.object({ city: z.string() }),
      render: (props) => <Weather {...props} />,
    },
  }),
});

export default defineToolkit({
  // `present` displays a component; `prompt_user` is a human-in-the-loop prompt.
  present: generative.present(),
  prompt_user: generative.promptUser(),
});
```

The model calls `present` with a node like `{ "_type": "Weather", "city": "SF" }`.
Pass `present({ display: "standalone" })` to render the component on its own
surface instead of inline. See the
[`"use generative"` docs](https://www.assistant-ui.com/docs) for the build setup.

## Slack, Teams, and A2UI

The same tree is plain JSON, so it is not tied to the browser. Three React-free subpaths convert it for Slack Block Kit, Microsoft Teams Adaptive Cards, and inbound [A2UI](https://a2ui.org/) surfaces. They run in server actions, queue workers, and webhook handlers. Conversion is over the built-in vocabulary; a `$type` outside it is dropped with a warning. A spec from generative-frame's spec mode converts with `specToUISpec` from `@assistant-ui/generative-ui/spec/tree` first. What each target does with a component, and how unsupported content degrades, is documented on [Generative UI on Slack](https://www.assistant-ui.com/docs/tools/generative-ui-slack), [Generative UI on Microsoft Teams](https://www.assistant-ui.com/docs/tools/generative-ui-teams), and [A2UI over AG-UI](https://www.assistant-ui.com/docs/tools/a2ui).

### `@assistant-ui/generative-ui/slack`

Converts a tree to Slack Block Kit JSON (`toSlackBlocks`), decodes `block_actions` webhooks back into `$action` payloads (`decodeBlockAction`), and maps Block Kit back into vocabulary nodes (`fromSlackBlocks`).

```ts
import { toSlackBlocks } from "@assistant-ui/generative-ui/slack";

const { blocks, warnings } = toSlackBlocks({
  $type: "Card",
  title: "Order #48213",
  children: [{ $type: "Text", value: "Shipped, arriving Thursday." }],
});
```

### `@assistant-ui/generative-ui/teams`

Converts a tree to a Microsoft Teams Adaptive Card (`toAdaptiveCard`) or bot-framework attachments with root-carousel support (`toTeamsAttachments`), and decodes an incoming `activity.value` (`decodeSubmitData`).

```ts
import { toAdaptiveCard } from "@assistant-ui/generative-ui/teams";

const { card, warnings } = toAdaptiveCard({
  $type: "Card",
  title: "Order #48213",
  children: [{ $type: "Text", value: "Shipped, arriving Thursday." }],
});
```

### `@assistant-ui/generative-ui/a2ui`

The inbound direction: applies A2UI surface operations (`applyA2uiOperations`) and converts a surface into a vocabulary tree (`convertSurfaceToUISpec`) that renders through the same `present` path.

```ts
import {
  applyA2uiOperations,
  convertSurfaceToUISpec,
} from "@assistant-ui/generative-ui/a2ui";

const { state } = applyA2uiOperations(new Map(), operations);
for (const surface of state.values()) {
  const { spec, warnings } = convertSurfaceToUISpec(surface);
}
```

## Spec mode

In [generative-frame's spec mode](https://www.assistant-ui.com/generative-frame/docs/spec-mode), the model builds the UI as a flat spec, streamed as JSON Patch lines, with state, bindings, and validation. `toSpecCatalog` from `@assistant-ui/generative-ui/spec` turns a library, the built-in vocabulary by default, into the catalog and components spec mode renders. Install `generative-frame` alongside it.

```tsx
import { createWidgetToolkit } from "generative-frame/assistant-ui";
import { createSpecToolkit } from "generative-frame/spec/assistant-ui";
import { toSpecCatalog } from "@assistant-ui/generative-ui/spec";

const { catalog, components } = toSpecCatalog();
const widgets = createWidgetToolkit({
  spec: createSpecToolkit(catalog, { components }),
});
```

[Spec mode](https://www.assistant-ui.com/docs/tools/generative-ui#spec-mode) lists the events each component emits, how a bound value writes back, and how your own components declare their events and slots.

`toSpecCatalog` from `@assistant-ui/generative-ui/vue` builds the same catalog with Vue components for `SpecRenderer` from `generative-frame/spec/vue`. They render the same `data-aui` markup as the React vocabulary, so the same stylesheet applies:

```ts
import { h } from "vue";
import type { Spec } from "generative-frame/spec";
import { SpecRenderer } from "generative-frame/spec/vue";
import { toSpecCatalog } from "@assistant-ui/generative-ui/vue";

const { catalog, components } = toSpecCatalog();
const render = (spec: Spec) => h(SpecRenderer, { spec, catalog, components });
```

## License

MIT
