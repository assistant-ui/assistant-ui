---
"@assistant-ui/x-generative-compiler": patch
"@assistant-ui/metro": patch
"@assistant-ui/next": patch
---

fix: the client build of a `"use generative"` file keeps only what the client reaches. Backend, human, and provider tools lose `toModelOutput` and `experimental_onSchemaValidationError` there; a helper that only a TypeScript type, its own body, or other dropped helpers still mention is dropped with its imports; a top-level statement such as `db.on("error", ...)` goes with a binding that only stripped server code used; and the client source map no longer embeds the uncompiled file.
