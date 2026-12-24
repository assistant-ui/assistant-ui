---
"@assistant-ui/react-ink": patch
---

remove the character before the cursor on Backspace in `TextInput` and `ComposerPrimitive.Input` with Ink 6. Ink 6 reports Backspace and Delete as the same key, so Delete does the same there.
