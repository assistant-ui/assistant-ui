# @assistant-ui/docs-theme

## 0.0.11

### Patch Changes

- [#11947](https://github.com/assistant-ui/assistant-ui/pull/11947) [`fa1f78a`](https://github.com/assistant-ui/assistant-ui/commit/fa1f78ac4c5deb61f25fdb0d007d7477040be50b) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.10

### Patch Changes

- [#11657](https://github.com/assistant-ui/assistant-ui/pull/11657) [`336dcc5`](https://github.com/assistant-ui/assistant-ui/commit/336dcc54e7ccc3a7f19056b5a698877357dadc20) - wrap long inline code in docs prose so pages stay within the viewport on narrow screens ([@lhy-dcf](https://github.com/lhy-dcf))

## 0.0.9

### Patch Changes

- [#11532](https://github.com/assistant-ui/assistant-ui/pull/11532) [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.8

### Patch Changes

- [#11350](https://github.com/assistant-ui/assistant-ui/pull/11350) [`32cdfda`](https://github.com/assistant-ui/assistant-ui/commit/32cdfda2948af984e2a568c31f898099e40cb978) - fix: reserve the table-of-contents column from the first paint so the article does not shift when the TOC is parsed. `DocsPageShell` reserves the column whenever `toc` is set, so pass `toc` only when the page has headings to list. ([@okisdev](https://github.com/okisdev))

- [#11322](https://github.com/assistant-ui/assistant-ui/pull/11322) [`5a103d8`](https://github.com/assistant-ui/assistant-ui/commit/5a103d80eb09a8c84c8fc9895d1c78aad1b8faf5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.7

### Patch Changes

- [#11136](https://github.com/assistant-ui/assistant-ui/pull/11136) [`28e1d92`](https://github.com/assistant-ui/assistant-ui/commit/28e1d920de4dd18a5387a1aade60c4fec6698a64) - The docs theme stylesheet is split into brand, token, header, content, page control, responsive and shared layout partials that `theme.css` imports in the original order. ([@okisdev](https://github.com/okisdev))

- [#11062](https://github.com/assistant-ui/assistant-ui/pull/11062) [`3097362`](https://github.com/assistant-ui/assistant-ui/commit/3097362ab9d0d4d4dc39314d8464edc4bfef4d2b) - let a `not-prose` component restyle its inline `<code>` with plain utilities: the theme's code style there is now a default in the components layer, without `!important`. the Farming Labs Docs and Theme peers now start at 0.2.158, the first release whose prose inline code styles skip `not-prose`. ([@Yonom](https://github.com/Yonom))

- [#11053](https://github.com/assistant-ui/assistant-ui/pull/11053) [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#11199](https://github.com/assistant-ui/assistant-ui/pull/11199) [`8d723de`](https://github.com/assistant-ui/assistant-ui/commit/8d723defa469d079d663c59bff58bb5d703b8f82) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.6

### Patch Changes

- [#10789](https://github.com/assistant-ui/assistant-ui/pull/10789) [`dc9cad2`](https://github.com/assistant-ui/assistant-ui/commit/dc9cad2b4b10c80478a2c28b9ee3e3484d158ec1) - Pin the Farming Labs Docs and Theme peers back to 0.2.141, because 0.2.148's code highlighter cannot be bundled by Turbopack. ([@okisdev](https://github.com/okisdev))

## 0.0.5

### Patch Changes

- [#10314](https://github.com/assistant-ui/assistant-ui/pull/10314) [`e1e7ea3`](https://github.com/assistant-ui/assistant-ui/commit/e1e7ea39dc64247f5ba9bd913b5fd4fb8e201d63) - perf: the MDX headings and code blocks render as server components, and only their copy buttons are client components. On Next.js, a page with headings and code blocks loads 838 B gzipped of the theme's MDX client code instead of 2,750 B. `CodeGroup` stays a client component, since it switches tabs. ([@Kinfe123](https://github.com/Kinfe123))

- [#10314](https://github.com/assistant-ui/assistant-ui/pull/10314) [`e1e7ea3`](https://github.com/assistant-ui/assistant-ui/commit/e1e7ea39dc64247f5ba9bd913b5fd4fb8e201d63) - feat: `theme: assistantUi()` with `@assistant-ui/docs-theme/styles.css` now gives the assistant-ui docs look on every Farming Labs framework, without a custom layout. The theme renders the header across the top with search, `nav.links` and the theme toggle, a skip link, previous/next arrows and a page actions menu beside the title (Copy page, View as Markdown, Open in Claude or Codex, each with a one-line description), table of contents actions, a flat sidebar and no breadcrumb; site configuration overrides any of these defaults. The stylesheet applies to layouts marked `data-fd-theme="assistant-ui"` and to `createDocsLayout` (`.aui-docs`) layouts. Requires Farming Labs Docs and Theme 0.2.141. `createDocsLayout` keeps its own header and page controls, now built on Fumadocs' framework-neutral `Link` and `usePathname`, which adds `fumadocs-core` as a peer. `assistantUiDefaults` exports the theme's configuration defaults. `@assistant-ui/docs-theme/mdx` adds the assistant-ui MDX components (numbered code blocks, `CodeGroup`, `Callout` and blockquotes, `Tabs`, `Steps`, `Cards`, `Files`, linkable headings, tables, `Kbd`, `Code`, `ThemeImage`) and `assistantUiCodeBlock` for the Catppuccin code themes as an opt-in, styled by the same stylesheet. ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.4

### Patch Changes

- [#10407](https://github.com/assistant-ui/assistant-ui/pull/10407) [`f9e57a5`](https://github.com/assistant-ui/assistant-ui/commit/f9e57a56cd6d4dc1a6eed6788565016d7cffffaa) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.3

### Patch Changes

- [#10296](https://github.com/assistant-ui/assistant-ui/pull/10296) [`f451b59`](https://github.com/assistant-ui/assistant-ui/commit/f451b59786ffdf55578dc030009a1de455c82d97) - Expose responsive site header, sidebar state, table of contents and pager controls. Hidden mobile navigation is inert, closing site navigation restores focus, and pager links include destination labels. Allow main landmark props for skip-link targets. Heading observers run only when the table of contents is visible. ([@Kinfe123](https://github.com/Kinfe123))

- [#10296](https://github.com/assistant-ui/assistant-ui/pull/10296) [`f451b59`](https://github.com/assistant-ui/assistant-ui/commit/f451b59786ffdf55578dc030009a1de455c82d97) - Add composable documentation layout, page typography, footer navigation and site stylesheet matching assistant-ui’s docs. Existing Farming Labs integration exports remain available. ([@Kinfe123](https://github.com/Kinfe123))

- [#10296](https://github.com/assistant-ui/assistant-ui/pull/10296) [`f451b59`](https://github.com/assistant-ui/assistant-ui/commit/f451b59786ffdf55578dc030009a1de455c82d97) - Add animated documentation sidebar sections with nested active-page navigation, platform visibility and application-owned banner/footer slots. The active ancestor path is computed once per tree and pathname change. ([@Kinfe123](https://github.com/Kinfe123))

- [#10296](https://github.com/assistant-ui/assistant-ui/pull/10296) [`f451b59`](https://github.com/assistant-ui/assistant-ui/commit/f451b59786ffdf55578dc030009a1de455c82d97) - perf: use the focused Farming Labs configuration entry to avoid loading server modules when configuring the documentation theme. Align the theme with Farming Labs Docs and Theme 0.2.137, which also avoid raw Markdown parser startup for MDX tree helpers and defer the built-in command-search dialog until first use. Align Fumadocs UI with the framework at 16.17.8 to preserve shared contexts. ([@Kinfe123](https://github.com/Kinfe123))

- [#10307](https://github.com/assistant-ui/assistant-ui/pull/10307) [`dcb9a07`](https://github.com/assistant-ui/assistant-ui/commit/dcb9a076afc79feffee45c668e46ff0ae46a1d53) - Reduce the documentation sidebar's animation bundle while preserving section transitions and navigation behavior. ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.2

### Patch Changes

- [#10100](https://github.com/assistant-ui/assistant-ui/pull/10100) [`7d6cf6a`](https://github.com/assistant-ui/assistant-ui/commit/7d6cf6a923b5381cd5ee64847a2269f4b1b962a5) - Make the shared documentation theme available as a public npm package and document its registry installation with the supported Farming Labs peers. ([@Kinfe123](https://github.com/Kinfe123))

- [#10128](https://github.com/assistant-ui/assistant-ui/pull/10128) [`8e4a469`](https://github.com/assistant-ui/assistant-ui/commit/8e4a46935e30207121b192885fcdaef31c437b41) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
