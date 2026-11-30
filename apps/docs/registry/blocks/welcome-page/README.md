# Welcome

A short tour of what the assistant can do, drawn with the Onboarding element: three steps, each with an example to try, and a way to skip.

- `components/welcome/welcome.tsx`: `Welcome({ onStart? })`. Finishing or skipping the tour calls `onStart` and goes back to the first step. It owns no state beyond the step shown.
- `app/welcome/page.tsx`: the page on its own, where finishing simply starts the tour again.

Full chat shows it as its "Getting started" page and passes `onStart`, which opens a new chat.
