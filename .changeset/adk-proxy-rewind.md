---
"@assistant-ui/react-google-adk": patch
---

fix(react-google-adk): `createAdkApiRoute` rewinds the session before edit and regeneration runs, resubmits the original input on reload, and fails the replacement when the checkpoint cannot be rewound
