# `@assistant-ui/markdown-renderers`

> This package is private and not published to npm. Its API can change, and the package can be removed, without notice.

`Markdown` components that draw the `@assistant-ui/markdown` tree.

## React

```tsx
import { Markdown } from "@assistant-ui/markdown-renderers/react";

<Markdown text={text} final={status !== "running"} />;
```

`Markdown` renders the tree as HTML elements with no wrapper. While a message streams, a block whose source is unchanged keeps its object, so only the blocks that changed render again; a text with link reference definitions is parsed whole each time. Pass `final` once the message is complete, so syntax left open at its end is no longer closed provisionally.

`components` replaces how a node type renders. Each component receives the `node` and, for a node with children, its rendered `children`; a table's component receives its rendered head and body.

```tsx
<Markdown
  text={text}
  components={{
    table: ({ children }) => (
      <div className="overflow-x-auto">
        <table>{children}</table>
      </div>
    ),
  }}
/>
```

Math renders as its TeX source in `code` elements with the `language-math` class and `math-inline` or `math-display`.

## Vue

```vue
<script setup lang="ts">
import { Markdown } from "@assistant-ui/markdown-renderers/vue";
</script>

<template>
  <Markdown :text="text" :final="status !== 'running'" />
</template>
```

`Markdown` renders the same HTML elements as the React renderer, with no wrapper, and keeps settled blocks from rendering again while a message streams. Pass `final` once the message is complete. `components` replaces how a node type renders; each Vue component receives the `node` prop and its rendered children in the default slot, including a table's rendered head and body.

## React Native

```tsx
import { Markdown } from "@assistant-ui/markdown-renderers/react-native";

<Markdown text={text} final={status !== "running"} />;
```

`Markdown` renders native `View`, `Text`, and `Image` elements with vertical spacing between blocks. It accepts the same `text`, `final`, and `components` props as the React renderer and keeps settled blocks from rendering again while streaming. Links open through `Linking.openURL`; code and math render as monospace source, and raw HTML renders as plain text. Override node components to customize styling, including text colors.

## Terminal

```tsx
import { Markdown } from "@assistant-ui/markdown-renderers/ink";

<Markdown text={text} final={status !== "running"} />;
```

The terminal renderer uses Ink's `Box` and `Text` components, with the same streaming behavior and `components` overrides as the React renderer. Blocks have a blank line between them; links show their destinations, tables align their columns, and math renders as colored TeX source. Inline overrides must render within `Text`.
