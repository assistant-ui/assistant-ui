---
"@assistant-ui/react-ink": patch
---

`TextInput` and `ComposerPrimitive.Input` no longer draw terminal control sequences found in their value, so a draft filled from a suggestion or from a message being edited cannot emit escape sequences to the terminal. Only the drawing changes; the value passed to `onChange` and `onSubmit` is untouched.
