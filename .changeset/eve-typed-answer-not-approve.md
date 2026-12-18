---
"@assistant-ui/eve": patch
---

Text typed as the answer to an Eve question that accepts free-form input is now sent to Eve as text, even if the question also declares an option whose id is `approve`. Before, it went out as the `approve` option, so a tool that asks before acting would run after the user had typed a refusal. Submitting an empty typed answer to such a question is now rejected rather than sent as `approve`.
