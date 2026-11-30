# Settings

The general settings of a chat on the Settings panel element: the system prompt, the temperature, and switches for memory, follow-up suggestions and reply timing.

- `components/settings/general-settings.tsx`: `GeneralSettings()`, no props. It reads and writes full chat's settings store (`lib/settings.ts`, with `lib/models.ts` and `lib/store.ts`), so a change shows up wherever the chat reads it.
- `app/settings/page.tsx`: the page on its own.

Full chat shows it as its General page.
