# @assistant-ui/solid

## 0.0.2

### Patch Changes

- [#11792](https://github.com/assistant-ui/assistant-ui/pull/11792) [`a7d27e2`](https://github.com/assistant-ui/assistant-ui/commit/a7d27e21055ea9235c3392366d56c6aef566cb0d) - use the shared data renderer lookup in Solid, Ink and React Native, keeping named renderers ahead of fallbacks. ([@okisdev](https://github.com/okisdev))

- [#11909](https://github.com/assistant-ui/assistant-ui/pull/11909) [`fd89b2a`](https://github.com/assistant-ui/assistant-ui/commit/fd89b2a44c0bb2633600332b758f8582576bafb3) - fix: preserve indentation in default text renderers with `white-space: pre-wrap` ([@nawazish2](https://github.com/nawazish2))

- [#11974](https://github.com/assistant-ui/assistant-ui/pull/11974) [`e7785e9`](https://github.com/assistant-ui/assistant-ui/commit/e7785e91e8ed2ded12a23e02969deb3d630c63d4) - fix: let the composer textarea follow the direction of the message by default ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`639dbfa`](https://github.com/assistant-ui/assistant-ui/commit/639dbfa2c205cae8f54193c6e3fd9e55b27a9544), [`88497f2`](https://github.com/assistant-ui/assistant-ui/commit/88497f238909bde97880181c69bced723498d0f4), [`8f47a2e`](https://github.com/assistant-ui/assistant-ui/commit/8f47a2e6c6bfcbda31b56d4d42864ff47be9a664), [`704dc0a`](https://github.com/assistant-ui/assistant-ui/commit/704dc0a7c85c9b373f5f49605e639a5f3d0cc584), [`70cf765`](https://github.com/assistant-ui/assistant-ui/commit/70cf7655e22dc9c4ac96a091a058c1cb02cf93ad), [`1a44e89`](https://github.com/assistant-ui/assistant-ui/commit/1a44e898326d48946d91d1ff5058a39f8807a5dd), [`5d0236c`](https://github.com/assistant-ui/assistant-ui/commit/5d0236ca038dd8c39627402c454fa4840fd52f81), [`528af0b`](https://github.com/assistant-ui/assistant-ui/commit/528af0bb1165269c7347b1b7dd37ebbf9be5d882), [`8660590`](https://github.com/assistant-ui/assistant-ui/commit/86605908e2cae7e2f6552904b3fe3dc7e4508d91), [`f4f2c97`](https://github.com/assistant-ui/assistant-ui/commit/f4f2c971b9ea5eba4a562c48050b9e23fe20dfbe)]:
  - @assistant-ui/core@0.3.48
  - @assistant-ui/tap@0.9.30
  - @assistant-ui/store@0.3.27

## 0.0.1

### Patch Changes

- [#11686](https://github.com/assistant-ui/assistant-ui/pull/11686) [`bb6e50b`](https://github.com/assistant-ui/assistant-ui/commit/bb6e50b23114d791dea217ccd537139ca8c7dc47) - first public release of the Solid and Svelte bindings for assistant-ui. `@assistant-ui/solid` has `AuiProvider`, `useAui`, `useAuiState`, `useAuiEvent`, and headless primitives for Solid 2. `@assistant-ui/svelte` has `provideAui`, the same three readers, and builders that spread onto native elements in Svelte 5. both run the AI SDK runtime through `@assistant-ui/ai-sdk`. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`3619d12`](https://github.com/assistant-ui/assistant-ui/commit/3619d1200338da0098fbd3f9c4e71c682a00478c)]:
  - @assistant-ui/core@0.3.47
