# Usage

What this visit cost (Cost meter, by model and for the latest reply) and how full the open chat's context window is (Context breakdown).

- `components/usage/usage.tsx`: `Usage({ mainThreadId?, chars?, tools?, files?, sample? })`. `mainThreadId` is the open chat, whose latest reply is the run cost; `chars`, `tools` and `files` are the characters of text, tool calls and attached files in it. `sample` is a list of replies shown while none has been recorded this visit.
- `lib/usage.ts`: the usage store. `recordUsage(messageId, usage)` adds a reply's tokens, `useUsage()` reads them all, `useSessionCost()` gives the visit's cost, and `costOf` and `dollars` price them with the models in full chat's settings.
- `app/usage/page.tsx` and `app/usage/data.json`: the page on its own, with sample replies and chat numbers.

Full chat records every reply with `recordUsage`, shows the visit's cost in its account menu, and shows this as its Usage page with the numbers counted from the open chat.
