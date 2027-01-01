# @assistant-ui/variants

## 0.0.9

### Patch Changes

- [#11990](https://github.com/assistant-ui/assistant-ui/pull/11990) [`52bcc23`](https://github.com/assistant-ui/assistant-ui/commit/52bcc23f3eeca9b4c1fa3fbd06317131b33127a1) - keep emoji intact when a clicked element's text or an agent's status text is shortened. ([@sameerkali](https://github.com/sameerkali))

## 0.0.8

### Patch Changes

- [#11741](https://github.com/assistant-ui/assistant-ui/pull/11741) [`097a462`](https://github.com/assistant-ui/assistant-ui/commit/097a4626b6fd74545f9eeb6d9e87e24a9441d2db) - keep MDX notes on live variants after links and preserve inline JSX when inserting notes ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11720](https://github.com/assistant-ui/assistant-ui/pull/11720) [`33af6a8`](https://github.com/assistant-ui/assistant-ui/commit/33af6a8b459650db18c721b9f2036b8733f9d764) - recognize groups after escaped backticks in MDX and keep notes out of inline code examples. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11722](https://github.com/assistant-ui/assistant-ui/pull/11722) [`750e4ec`](https://github.com/assistant-ui/assistant-ui/commit/750e4eccc0708b3ed9c10c14ad6f799c101db103) - keep MDX notes out of escaped tag and expression examples. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11749](https://github.com/assistant-ui/assistant-ui/pull/11749) [`04b9b16`](https://github.com/assistant-ui/assistant-ui/commit/04b9b16d83c56b94ebd8b2d92f3f838c0a9fbf3a) - keep live MDX groups visible when an import/export block contains tag-like text in a string or comment. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11707](https://github.com/assistant-ui/assistant-ui/pull/11707) [`7706e0c`](https://github.com/assistant-ui/assistant-ui/commit/7706e0c465d6c845ac8bce7935fdddf3c0c7e957) - keep sample tags inside MDX code fences out of variant scans and note edits. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11746](https://github.com/assistant-ui/assistant-ui/pull/11746) [`01d75b2`](https://github.com/assistant-ui/assistant-ui/commit/01d75b244c8259e9084a7b32ad3a181508af7ae3) - keep live MDX groups visible after a link whose title contains a backtick, a brace, or tag-like text. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11764](https://github.com/assistant-ui/assistant-ui/pull/11764) [`e37f756`](https://github.com/assistant-ui/assistant-ui/commit/e37f7568201c76ab246232b864c097d82dd456cc) - keep MDX notes on the rendered group when literal backticks or code examples in quotes and lists precede it. ([@okisdev](https://github.com/okisdev))

- [#11712](https://github.com/assistant-ui/assistant-ui/pull/11712) [`ad60aae`](https://github.com/assistant-ui/assistant-ui/commit/ad60aae7ab0a1715490ab74eed301b18c0c07d5b) - attribute notes to their enclosing variant or group and prevent conflicting note IDs from overwriting or deleting another marker. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11791](https://github.com/assistant-ui/assistant-ui/pull/11791) [`dff28d7`](https://github.com/assistant-ui/assistant-ui/commit/dff28d789eb5dde8e5873c73af59a5c8a27c2bc5) - reuse the source scan that locates a group when adding or deleting a note. ([@okisdev](https://github.com/okisdev))

- [#11928](https://github.com/assistant-ui/assistant-ui/pull/11928) [`6a00388`](https://github.com/assistant-ui/assistant-ui/commit/6a00388e4aff799cc6437932bec2ca18c3b96caa) - fix(variants): keep CRLF line endings when inserting a note into a CRLF file and when deleting one from it ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11747](https://github.com/assistant-ui/assistant-ui/pull/11747) [`f922170`](https://github.com/assistant-ui/assistant-ui/commit/f92217053bc86f7c2809a4ed2131b653000139c8) - keep live MDX groups visible after a link reference definition whose title contains a backtick or tag-like text. ([@jimmyallinai](https://github.com/jimmyallinai))

## 0.0.7

### Patch Changes

- [#11537](https://github.com/assistant-ui/assistant-ui/pull/11537) [`decb51b`](https://github.com/assistant-ui/assistant-ui/commit/decb51bb39347058d45a09f132ef2d67e15c3546) - fix: keep the published React and Next.js handler declarations usable with TypeScript 7.1 and update the bundled starter to the same compiler. ([@Yonom](https://github.com/Yonom))

## 0.0.6

### Patch Changes

- [#11248](https://github.com/assistant-ui/assistant-ui/pull/11248) [`9649a52`](https://github.com/assistant-ui/assistant-ui/commit/9649a524f1bebca5d0b69717764674c3924bfe1d) - Treat `box-shadow: currentcolor none` as an unpainted box in `measureNodes`, matching CSS Borders 4 longhand serialization. ([@okisdev](https://github.com/okisdev))

## 0.0.5

### Patch Changes

- [#10604](https://github.com/assistant-ui/assistant-ui/pull/10604) [`9c7de04`](https://github.com/assistant-ui/assistant-ui/commit/9c7de0413212819811d38af4a30944e9611859d1) - fix: the Next.js route handlers now check the client address like the Vite plugin, and refuse requests whose address is unknown unless `allowRemoteClients` is set. ([@Yonom](https://github.com/Yonom))

## 0.0.4

### Patch Changes

- [#10062](https://github.com/assistant-ui/assistant-ui/pull/10062) [`6d3af49`](https://github.com/assistant-ui/assistant-ui/commit/6d3af4965f10f6f1b89924826370ca0ad00d455f) - fix: refuse non-loopback vite clients unless `allowRemoteClients` is set. ([@okisdev](https://github.com/okisdev))

## 0.0.3

### Patch Changes

- [#9261](https://github.com/assistant-ui/assistant-ui/pull/9261) [`f135c35`](https://github.com/assistant-ui/assistant-ui/commit/f135c351f1f34e87cafcf20338e7f63e4182a010) - Ship the `/variants` agent skill at `skills/variants/SKILL.md`, so it always matches the installed version. ([@Yonom](https://github.com/Yonom))

## 0.0.2

### Patch Changes

- [#9255](https://github.com/assistant-ui/assistant-ui/pull/9255) [`782efe0`](https://github.com/assistant-ui/assistant-ui/commit/782efe09731594b0e40b6837f3ba95a49d3cf06e) - Keep outlines on regions that move, let the sidebar resize and animate open and closed, toggle the canvas from its button, show the shortcut with Mac symbols on Apple platforms, and tint the switcher warm. ([@Yonom](https://github.com/Yonom))

## 0.0.1

### Patch Changes

- [#9254](https://github.com/assistant-ui/assistant-ui/pull/9254) [`476c655`](https://github.com/assistant-ui/assistant-ui/commit/476c655fb49841d61f587c8c369e66bafe2894e9) - Publish `@assistant-ui/variants` to npm. ([@Yonom](https://github.com/Yonom))
