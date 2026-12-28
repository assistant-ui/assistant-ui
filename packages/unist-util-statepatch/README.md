# unist-util-statepatch

[unist][] utility to stream a tree as [statepatch][statewire] operations: apply
them to a tree without changing it, and diff two trees into them.

## Contents

- [What is this?](#what-is-this)
- [When should I use this?](#when-should-i-use-this)
- [Install](#install)
- [Use](#use)
- [API](#api)
- [Operations](#operations)
- [Types](#types)
- [Related](#related)
- [License](#license)

## What is this?

A tree that is still being written, such as markdown a model streams or an
agent's trajectory while it runs, changes a little at a time: some text grows
at its end, a node gains a child, a field changes. This package describes
those changes as a short list of operations instead of the whole tree, so a
server can send only what changed and a client can keep its copy current.

The operations are statepatch, the format [statewire][] sends documents in.
Two of them do most of the work for growing trees: `add` at the end of a
string appends text, and `add` at the end of a list appends an item.

## When should I use this?

Use it when you build a tree on one side of a connection and draw it on the
other while it grows: an [mdast][] message as it streams in, a [hast][]
document a server renders, or any other unist tree.

`applyStatepatch` returns a new tree that shares every node the operations did
not touch, so React (or anything else that compares by identity) redraws only
the nodes that changed. Nothing is parsed again.

If you only need the finished tree, send the tree.

## Install

This package is [ESM only][esm]. In Node.js (version 20+):

```sh
npm install unist-util-statepatch
```

## Use

On the server, diff each snapshot against the one before:

```js
import { fromMarkdown } from "mdast-util-from-markdown";
import { diffTrees } from "unist-util-statepatch";

let tree = fromMarkdown("");
for await (const text of stream) {
  const next = fromMarkdown(text);
  send(diffTrees(tree, next));
  tree = next;
}
```

When a paragraph's last text grows from `"Hello"` to `"Hello, world"`, the
whole update is one operation:

```js
[{ op: "add", path: ["children", 0, "children", 0, "value", 5], value: ", world" }]
```

On the client, apply what arrives:

```js
import { applyStatepatch } from "unist-util-statepatch";

let tree = { type: "root", children: [] };
socket.onmessage = (event) => {
  tree = applyStatepatch(tree, JSON.parse(event.data));
  render(tree);
};
```

A producer that knows what it changed can write the operations directly
instead of diffing:

```js
import { appendText, insertChild, setField } from "unist-util-statepatch";

send([
  appendText(tree, [0, 0], ", world"), // the text at children[0].children[0]
  insertChild(tree, [], { type: "thematicBreak" }), // at the end of the root
  setField([1], "lang", "js"), // children[1].lang
]);
```

## API

This package exports the identifiers `applyStatepatch`, `diffTrees`,
`appendText`, `insertChild`, `setField`, `toStatepatchPath`,
`fromStatepatchPath`, `indexPath`, `keyPath` and `nodeAt`. There is no default
export.

### `applyStatepatch(tree, ops)`

Apply `ops` (`Array<StatepatchOp>`) to `tree` in order.

`tree` is not changed. The result shares every object and array the
operations did not reach with `tree`; the ones on the path to a change are
new. An operation whose path does not resolve throws, as it does in statewire.

###### Returns

The new tree.

### `diffTrees(from, to[, options])`

The operations that turn `from` into `to`, as few and as small as it finds:

- text that grows at its end is one `add` at the end of the string;
- a list that grows at its end (`children`, or a list in `data` such as
  `data.tokens`) gets one `add` per new item at its end;
- list items are matched by `type` and `data.key`, so a child inserted or
  removed in the middle is one `add` or `remove`, and its siblings stay;
  `options.key` (`(node) => unknown`) matches them by another key instead,
  such as an `id` field;
- other changes to a node are made field by field, unless replacing the node
  whole is smaller. A node that only grows at its ends is never replaced.

Objects and arrays that `from` and `to` share are skipped by identity, so
diffing snapshots that share their unchanged nodes (as a tree built with
structural sharing does) costs about the size of the change, not of the tree.

`applyStatepatch(from, diffTrees(from, to))` deeply equals `to`.

###### Returns

The operations (`Array<StatepatchOp>`), empty when the trees are equal.

### `appendText(tree, indexes, text)`

The `add` operation that appends `text` to the `value` of the [literal][] at
`indexes` (child indexes from the root) in `tree`, the tree before the append.
Throws when that node has no string `value`.

### `insertChild(tree, indexes, child[, index])`

The `add` operation that inserts `child` into the [parent][] at `indexes`,
before its child at `index`, or at its end when `index` is not given. Throws
when there is no parent there.

### `setField(indexes, field, value)`

The `replace` operation that sets `field` (a key, or a path inside the node
such as `["data", "meta"]`) of the node at `indexes` to `value`, or the
`remove` operation when `value` is `undefined`.

### `toStatepatchPath(indexes[, field])`

The statepatch path of the node at `indexes`, followed by `field` inside it:
`toStatepatchPath([2, 0], ["value"])` is
`["children", 2, "children", 0, "value"]`.

### `fromStatepatchPath(path)`

The inverse: `{indexes, field}`, the node a path points into and the rest of
the path inside that node.

### `indexPath(tree, keys)`

The child indexes of the node reached from the root by following `keys`, each
matched against a child's `data.key`, or `undefined` when one is missing.
Keys name nodes in a way that survives insertions before them.

### `keyPath(tree, indexes)`

The inverse: the `data.key`s of the nodes at `indexes`, or `undefined` when a
node is missing or has no key.

### `nodeAt(tree, indexes)`

The node at `indexes`, or `undefined`.

## Operations

| Operation | Does |
| --- | --- |
| `{op: "mount", value}` | The whole tree is `value`. On the wire, a mount also names its document. |
| `{op: "add", path, value}` | Inserts `value` into the list at `path`, before the index its last segment names; when that list is a string, inserts the text `value` at that code point index. An index equal to the length appends. When the last segment is an object key, sets that key, as `replace` does. |
| `{op: "replace", path, value}` | Sets the object key or list item at `path`; an empty path replaces the tree. |
| `{op: "remove", path}` | Deletes the object key, or removes the list item, at `path`. |

String indexes count code points, not UTF-16 units, so they mean the same in
JavaScript, Rust and any other statewire client.

## Types

This package is fully typed with [TypeScript][]. It exports the types
`StatepatchOp`, `MountOp` and `StatepatchPath`. Without `MountOp`,
`StatepatchOp` is the same type as statewire's `Statewire.Op`; this package
declares it itself, so it installs no part of statewire.

## Related

- [`statewire`][statewire]: sends documents as statepatch, with its own
  structurally shared client state
- [`unist-util-visit`](https://github.com/syntax-tree/unist-util-visit):
  walk a tree, with the ancestors whose indexes `toStatepatchPath` takes

## License

[MIT][license] © AgentbaseAI Inc.

[unist]: https://github.com/syntax-tree/unist
[mdast]: https://github.com/syntax-tree/mdast
[hast]: https://github.com/syntax-tree/hast
[literal]: https://github.com/syntax-tree/unist#literal
[parent]: https://github.com/syntax-tree/unist#parent
[statewire]: https://www.npmjs.com/package/statewire
[esm]: https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c
[typescript]: https://www.typescriptlang.org
[license]: https://github.com/assistant-ui/assistant-ui/blob/main/LICENSE
