# unist-util-statepatch

## 0.1.2

### Patch Changes

- [#11914](https://github.com/assistant-ui/assistant-ui/pull/11914) [`cee2d86`](https://github.com/assistant-ui/assistant-ui/commit/cee2d8656e77cb5a6c0bfe5a417fa8d177c9dcc2) - feat: `applyStatepatch` takes `add` on an object key and sets it, as `replace` does, so it reads what statewire 0.38.3 sends for a new key. ([@Yonom](https://github.com/Yonom))

## 0.1.1

### Patch Changes

- [#11573](https://github.com/assistant-ui/assistant-ui/pull/11573) [`18a7934`](https://github.com/assistant-ui/assistant-ui/commit/18a793489a12886f622a3fd47abc83891b3efa20) - fix: `applyStatepatch` rejects a fractional or `NaN` list index in a `replace` or `remove` path instead of truncating it, so a malformed operation can no longer remove the wrong item or write a `"0.5"` property onto the list. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11553](https://github.com/assistant-ui/assistant-ui/pull/11553) [`fe05461`](https://github.com/assistant-ui/assistant-ui/commit/fe05461a2eabe7a5c664c2d23d40048407b22b92) - fix: diff and apply object keys named like `Object.prototype` members (`toString`, `constructor`, `__proto__`) as ordinary keys, so removing one is sent and adding `__proto__` no longer sets the prototype. ([@partik03](https://github.com/partik03))

## 0.1.0

### Minor Changes

- [#11484](https://github.com/assistant-ui/assistant-ui/pull/11484) [`5453462`](https://github.com/assistant-ui/assistant-ui/commit/545346208450cf7359a1cf15c9906f5b5fe10dac) - <!-- caret-break: intended --> ([@Yonom](https://github.com/Yonom))
  
  First release: `applyStatepatch` applies statepatch operations to a unist tree with structural sharing, and `diffTrees` diffs two trees into them, sending growing text and lists as appends; `appendText`, `insertChild` and `setField` write operations by hand.
