---
"@assistant-ui/react-lexical": patch
---

`LexicalComposerInput` accepts an `extensions` prop (`readonly AnyLexicalExtensionArgument[]`) that registers extra Lexical extensions — custom nodes, themes, and extension plugins such as `AutoLinkExtension` — with the composer editor. Extensions are captured on mount only, so inline arrays never recreate the editor; remount with a React `key` to apply different extensions. Runtime cursor offsets now recurse into inline elements registered this way, so a caret inside a link or other inline element keeps its runtime offset across syncs.
