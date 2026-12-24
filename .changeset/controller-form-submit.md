---
"@assistant-ui/react-hook-form": patch
---

`submit_form` finds the `<form>` when every field uses `Controller`, by the `name` of its inputs. a name that inputs of several forms share is skipped, and the remaining names have to agree on one form.
