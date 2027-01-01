# react-unist-statepatch

Draw any [unist](https://github.com/syntax-tree/unist) tree with React components keyed by node type, kept current by [statepatch](https://github.com/assistant-ui/assistant-ui/tree/main/packages/unist-util-statepatch#operations) frames. Each frame redraws only the nodes it changed.

> Highly experimental: any release may break the API.

## Install

```sh
npm install react-unist-statepatch
```

## Use

```tsx
import { TreeRenderer, TreeStore } from "react-unist-statepatch";

const store = new TreeStore(tree, { key: (node) => node["id"] });
socket.onmessage = (event) => store.apply(JSON.parse(event.data));

<TreeRenderer
  tree={store}
  components={{
    list: ({ children }) => <ul>{children}</ul>,
    item: ({ node, children }) => <li id={node.id}>{children}</li>,
  }}
/>;
```

A component gets its `node` and its `children` already drawn. A node with no component draws its children, or its `value` if it is a literal. `unist-util-statepatch` makes the frames on the other side, with `diffTrees`.

A component redraws when its node's own fields or its list of children change, not when something deeper does. List a component's name in `deep` when it reads further into `node`.

Children are keyed by position. A child inserted before others gives its place to the next one, so state a component keeps (an open disclosure) stays with the position, not the node.

### `TreeRenderer`

| Prop | |
| --- | --- |
| `tree` | A `TreeStore`, or a plain tree to draw as it is. |
| `components` | Components by the name `nameOf` gives a node. |
| `deep` | Names whose components read their whole subtree from `node`. |
| `nameOf` | The name a node's component is listed under. Its `type` by default. |
| `propsOf` | Props a node's component gets beside `node` and `children`. |
| `path` | The node to draw, as child indexes joined by dots. The root by default. |

### `TreeStore`

`new TreeStore(tree?, { key? })` holds a tree. `apply(ops)` applies a frame, `set(tree)` replaces the tree, `get()` and `nodeAt(indexes)` read it, and `subscribe(indexes, listener, deep?)` follows one node. Reads return frozen snapshots of the JSON tree. Applying a frame leaves its input untouched and shares unchanged nodes with the previous snapshot. A `mount` onto a tree it already holds is applied as the difference; `key` tells a list's nodes apart in that diff.

### `useTreeNode(store, path?)`

The node at `path`, redrawing when its own fields or its list of children change.

## hast

`react-unist-statepatch/hast` draws [hast](https://github.com/syntax-tree/hast):

```tsx
import { hastComponents, hastNameOf, hastPropsOf } from "react-unist-statepatch/hast";

<TreeRenderer
  tree={store}
  nameOf={hastNameOf}
  propsOf={hastPropsOf}
  components={{ ...hastComponents, h2: MyHeading }}
/>;
```

`hastComponents` draws the tags markdown produces; an element with any other tag (`script`, `iframe`) draws only its children. `hastPropsOf` leaves out event handlers, `style` and the props React itself reads. The `a` and `img` in `hastComponents` drop a URL that is neither relative nor `http(s):`, `irc(s):`, `mailto:` or `xmpp:`. A component of your own gets the URL as the tree has it.

## License

MIT
