---
"@assistant-ui/ai-sdk": patch
"assistant-stream": patch
---

AI SDK adapter input handling:

- A tool call whose input is a string or an array carries it as JSON in `argsText` and under `args.value` instead of `{}`, so an approval shows the input the call runs with. A streaming call with no input yet starts with an empty `argsText`.
- `AISDKToolkit` and `generativeTools` validate a server-executed tool's arguments against its Standard Schema `parameters`, including callable ones (ArkType); rejected input is reported as invalid instead of running. JSON Schema `parameters` are not validated.
- A tool result carrying an `__aui_modelContent` key is only treated as model content when it is a list of text and file parts beside the result's own `value`; backend results always go through `toModelOutput`, and browser results are stored wrapped.
- Message metadata with non-list `unstable_annotations`, `unstable_data` or `steps` no longer crashes conversion; the field is left out.
