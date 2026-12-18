---
"@assistant-ui/generative-ui": patch
"@assistant-ui/react-a2a": patch
---

fix(generative-ui): bound the work an A2UI surface can cost, and keep unsubmitted input out of what it reads

- Applying a list of A2UI operations copies each container once per list; the 10,000 empty-slot ceiling covers a surface's writes and a conversion's field references together.
- Conversion limits how much content a surface can expand to, charges child references that produce no node, keys its cache by component record, and skips data paths over 1,000 characters.
- `$field` references are written once per bound object, up to a step budget; an object shaped like a `$field` reference in the data model or spec state no longer reads an input.
- Value functions refuse oversized arguments, and number formats are built once per conversion.
- Comparing deeply nested data no longer overflows the stack.
- A live `Image` reads the data the agent sent, not the user's unsubmitted edits.
