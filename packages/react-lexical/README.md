# `@assistant-ui/react-lexical`

[Lexical](https://lexical.dev) rich-text composer for `@assistant-ui/react`, with first-class support for `@`-mention directive chips. Drop `LexicalComposerInput` in place of the default plain-text composer to render mentions and slash commands as inline chips while keeping the underlying message format clean.

## Installation

```bash
npm install @assistant-ui/react @assistant-ui/react-lexical lexical @lexical/react @lexical/utils @lexical/history @lexical/plain-text
```

`lexical` and the `@lexical/*` packages this package imports are peer dependencies: your app owns the single Lexical copy that the composer and your own plugins share, so keep every Lexical package at one version.

## Usage

```tsx
import { ComposerPrimitive } from "@assistant-ui/react";
import { LexicalComposerInput } from "@assistant-ui/react-lexical";

export function Composer() {
  return (
    <ComposerPrimitive.Root>
      <LexicalComposerInput aria-label="Message" placeholder="Ask anything..." />
      <ComposerPrimitive.Send />
    </ComposerPrimitive.Root>
  );
}
```

Use `aria-label` or `aria-labelledby` to name the editable textbox (without either, the placeholder names it), and `aria-describedby` to reference hint or error text. Other HTML props and the forwarded ref apply to the outer wrapper.

For custom chip rendering, pass a `directiveChip` render prop. Directives (e.g. `@user`, `/command`) survive cursor navigation, selection, and copy/paste as a single unit.

Pass custom Lexical plugin components as `children` to hook into the editor via `useLexicalComposerContext`, for concerns like paste normalization or length limits.

To register extra Lexical nodes, themes, or extension plugins (for example `AutoLinkExtension` from `@lexical/link`, or a `defineExtension({ name, nodes, theme })` for a custom node), pass them through the `extensions` prop. Extensions are captured on mount only, so inline arrays never recreate the editor; remount with a React `key` to apply different extensions. `AutoLinkExtension` comes from `@lexical/link`, which is not bundled — install it separately at the same version as your other Lexical packages (`lexical`, `@lexical/react`), and configure it with matchers (for example `configExtension(AutoLinkExtension, { matchers: [autoLinkUrlMatcher, autoLinkEmailMatcher] })`); without matchers it creates no automatic links. While inline elements registered this way (such as links) are present, formatter changes skip their rebuild so those nodes are never discarded — which also means formatter changes don't convert existing directive text into chips until the inline element is gone.

## See also

- `@assistant-ui/react-hook-form` for binding the composer to a form whose fields the assistant can read and fill.

Full reference at [assistant-ui.com/docs](https://www.assistant-ui.com/docs).
