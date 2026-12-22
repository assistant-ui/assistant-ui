---
"@assistant-ui/react-google-adk": patch
---

fix(react-google-adk): `createAdkApiRoute` rewinds the session before edit and regeneration runs, resubmits the original input on reload, and fails the replacement when the checkpoint cannot be rewound; the delete-and-recreate fallback for runners without `rewindAsync` now requires opting in with `allowDestructiveRewindFallback` (single-process session ownership) and refuses when a discarded invocation may have overwritten session-seeded state
