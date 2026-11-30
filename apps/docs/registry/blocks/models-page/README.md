# Models

Pick the model a chat uses (Model picker) and how hard it thinks (Reasoning effort), and turn on any model from every active one [Modelpedia](https://modelpedia.dev) lists, with search, a provider filter and "Only on".

- `components/models/model-settings.tsx`: `ModelSettings({ lastReasoning? })`. `lastReasoning` is the reasoning tokens the latest reply spent, shown on the effort control; it is 0 without a chat.
- `lib/catalog.ts`: Modelpedia's models, loaded once from the models route when the page opens.
- `app/models/page.tsx`: the page on its own.

The models in use live in full chat's settings store (`lib/settings.ts`). The models route (`app/api/models/route.ts`, `lib/modelpedia.ts`), the pick-one list (`components/chat/select.tsx`) and the button styles (`components/chat/ui.ts`) also belong to full chat and are installed with this block.

Full chat shows it as its Model page and passes `lastReasoning` from the open chat.
