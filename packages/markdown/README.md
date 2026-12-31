# `@assistant-ui/markdown`

Parse markdown into a framework-neutral document tree, as a whole or while it streams.

> Highly experimental: any release may break the API.

## Install

```sh
npm install @assistant-ui/markdown
```

## Usage

```ts
import { parseMarkdown } from "@assistant-ui/markdown";

const root = parseMarkdown("# Release notes\n\n- [x] Tables\n- [ ] Math");
```

The tree follows CommonMark with the GitHub extensions for tables, strikethrough, task lists, and autolinks. Raw HTML stays in `htmlBlock` and `htmlInline` nodes for a renderer to handle.

## hast

```ts
import {
  createMarkdownHastSession,
  markdownToHast,
} from "@assistant-ui/markdown/hast";

const children = markdownToHast(text);

const session = createMarkdownHastSession();
const update = session.update(text, { final: done }); // { children, fresh }
```

`markdownToHast` gives the tree as [hast](https://github.com/syntax-tree/hast) elements, for a server or a static page: the shape `mdast-util-to-hast` gives, without the newline text nodes between blocks, and with raw HTML left out. Math is a `code` element with the `language-math` class, and `math-inline` in a line or `math-display` in a block, as `mdast-util-math` gives it. GFM footnotes (`[^1]` and `[^1]: note`) are parsed here only, in the shape `mdast-util-to-hast` gives them: a numbered `sup` link per reference, and a `section` of the referenced notes at the end. Their ids start with `idPrefix` (`user-content-` by default); give each text drawn on one page its own, or a second text's `[^1]` links to the first one's note.

`createMarkdownHastSession` does the same for a message that streams. Each `update` takes the full text so far and converts only the blocks the session parsed again, so a settled block keeps its hast objects, and a diff of two updates skips it. A text with reference or footnote definitions is parsed whole each time, which makes every block anew. `fresh` lists the blocks made by this update, for work done once per block, such as highlighting code. Pass `final` once the message is complete.

`allowUrl` adds a stricter policy to the parser's own URL check: a link or image it refuses stays its literal text, as below.

## URLs and HTML

A link destination or image source must be relative or use a scheme other than `javascript:`, `vbscript:`, `file:`, or `data:`, except a `data:image/` URL in GIF, PNG, JPEG, or WebP. A link or image that fails this check, including one defined by a reference, stays in the tree as its literal text. While a message streams, a link whose destination is unfinished carries no `url`.

Raw HTML is never sanitized or interpreted by the parser. A renderer shows `htmlBlock` and `htmlInline` values as text unless it opts in to rendering HTML, and an opt-in renderer owns sanitizing it.
