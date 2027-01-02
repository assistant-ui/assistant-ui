# `safe-content-frame`

[![npm version](https://img.shields.io/npm/v/safe-content-frame)](https://www.npmjs.com/package/safe-content-frame)
[![npm downloads](https://img.shields.io/npm/dm/safe-content-frame)](https://www.npmjs.com/package/safe-content-frame)
[![bundle size](https://img.shields.io/bundlephobia/minzip/safe-content-frame)](https://bundlephobia.com/package/safe-content-frame)
[![GitHub stars](https://img.shields.io/github/stars/assistant-ui/assistant-ui)](https://github.com/assistant-ui/assistant-ui)

Render untrusted HTML, PDF, or arbitrary `Blob` content inside a sandboxed iframe whose origin is hashed per-content. The frame is hosted on `scf.web-sandbox.dev` (or `scf.auiusercontent.com`, in browsers that do not know the first as a public suffix yet), a separate eTLD+1 from your app, so model-generated scripts cannot reach `document.cookie`, `localStorage`, or the parent window even if `allow-scripts` is set.

`safe-content-frame` is framework-agnostic vanilla JS. There is no React or DOM-framework dependency.

## Installation

```bash
npm install safe-content-frame
```

## Usage

```ts
import { SafeContentFrame } from "safe-content-frame";

const frame = new SafeContentFrame("my-app");

const container = document.getElementById("preview")!;
const rendered = await frame.renderHtml(modelGeneratedHtml, container);

await rendered.fullyLoadedPromiseWithTimeout(5000);

rendered.sendMessage({ type: "theme", value: "dark" });

// later
rendered.dispose();
```

The first argument to `SafeContentFrame` is your product identifier; it scopes the hashed origin so different products on the same domain do not collide.

## Methods

| Method                                                        | Purpose                                          |
| ------------------------------------------------------------- | ------------------------------------------------ |
| `renderHtml(html, container, opts?)`                          | Render an HTML string.                           |
| `renderRaw(content, mimeType, container)`                     | Render any MIME type from a string or `Uint8Array`. |
| `renderPdf(content, container)`                               | Render a PDF document.                           |

Each renderer returns a `RenderedFrame`:

| Property/Method                      | Description                                                                |
| ------------------------------------ | -------------------------------------------------------------------------- |
| `iframe`                             | The created `<iframe>` element.                                            |
| `origin`                             | The hashed origin the frame was loaded from.                               |
| `sendMessage(data, transfer?)`       | `postMessage` to the frame, scoped to its origin.                          |
| `fullyLoadedPromiseWithTimeout(ms)`  | Resolves once the frame signals full load. Rejects with the shim's own message when the shim reports a startup failure, with an error naming the shim URL when no readiness acknowledgment arrives before the timeout, and with `Timeout` when the shim started but rendering is slow. |
| `dispose()`                          | Remove the iframe from the DOM.                                            |

## Options

| Option                 | Default                                      | Effect                                                                                              |
| ---------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `useShadowDom`         | `false`                                      | Mount the iframe inside a closed shadow root.                                                       |
| `enableBrowserCaching` | `false`                                      | Derive the salt from the content hash so repeated renders reuse the same origin and HTTP cache.     |
| `sandbox`              | `["allow-same-origin", "allow-scripts"]`     | Extra `iframe[sandbox]` permissions to grant. The two defaults are always added.                    |
| `salt`                 | random per render                            | Override the salt explicitly (useful for tests or stable-origin embeds).                            |
| `unsafeShimDomain`     | `scf.web-sandbox.dev` or `scf.auiusercontent.com` | By default the first in browsers that know its Public Suffix List entry, otherwise the second. Naming either skips that check. Load the shim from `<hash>-h184756.<domain>` on a domain you host. Isolation holds only if the domain is a public suffix on the [Public Suffix List](https://publicsuffix.org/); otherwise frames share a site with each other and with apps on the same registrable domain. Hosting needs wildcard DNS and TLS for `*.<domain>`, a compatible shim at `/<product>/shim.html`, and a redeploy when the shim version changes; see the [security docs](https://www.assistant-ui.com/generative-frame/docs/security#hosting-the-shim-yourself). |

A page whose Content Security Policy limits `frame-src` has to allow `https://*.scf.web-sandbox.dev https://*.scf.auiusercontent.com blob:`.

## Sub-paths

- `safe-content-frame`: the main `SafeContentFrame` class above.
- `safe-content-frame/shadow_dom`: shadow-DOM rendering variant for embedding inside a custom element.

See the [docs page](https://www.assistant-ui.com/safe-content-frame) for the threat model and a live demo.
