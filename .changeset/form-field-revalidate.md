---
"@assistant-ui/react-hook-form": patch
---

`set_form_field` now marks the field dirty and validates it when typing into it would, following the form's `mode` and `reValidateMode`. After a failed submit, a filled field clears its error under the default `reValidateMode: "onChange"`; before the first submit, the default `mode: "onSubmit"` still shows no errors. requires `react-hook-form` 7.17.1 or later.
