---
"@assistant-ui/react-hook-form": patch
---

fix(react-hook-form): `set_form_field` picks one option in a checkbox group instead of ticking every box

A checkbox group, a multiple select and a `Controller` field that holds a list now receive a list, the way React Hook Form stores them when a person fills the form.
