# Images page

Every picture made or shared across a person's chats, newest first, under a page header (title, description, search and, with `onMake`, a New picture button): a grid grouped by day (by month once older than 30 days), a search over each picture's prompt and chat title, and a viewer that shows the picture large with its prompt, date and chat, a Download button, Open chat, and previous and next (also on the arrow keys).

## Props

`ImagesPage({ images, onOpenChat?, onMake? })` from `components/images-page/images-page.tsx`.

- `images`: `ChatImage[]`, each `{ id, src, alt, prompt?, createdAt, chatId?, chatTitle? }`. `createdAt` is an ISO date string or epoch milliseconds; `src` can be any URL the browser can show, including `data:` URLs.
- `onOpenChat(chatId)`: optional. When it is set, the viewer shows Open chat for pictures that carry a `chatId`.

- `onMake(prompt)`: optional. When it is set, the header shows New picture, which opens a dialog (`components/images-page/make-picture.tsx`) with a prompt field and the kinds of picture (poster, logo, portrait, product photo and more) as quick choices; a kind fills the field so it can be changed, and Make picture closes the dialog and calls `onMake` with the text. Without it the button is not shown, since the page alone cannot make pictures.

With no images it shows an empty state; with `onMake` its "Make a picture" action opens the same dialog.

The kinds of picture live in `lib/picture-kinds.ts` (`PICTURE_KINDS`, each `{ command, title, prompt }`), for anything else in the app that offers them, such as a / menu.

## State

None. The page only renders what it is given; the app collects the pictures from its chats.

## In full chat

Full chat gathers the pictures from its saved chats, maps them to `ChatImage`, and renders `<ImagesPage images={…} onOpenChat={(id) => …} onMake={(prompt) => …} />` inside its scroll container. `onMake` starts a new chat with "Make a picture: <prompt>", where the model's `generate_image` tool makes it with OpenAI's image model.

`app/images-page/page.tsx` shows the page on its own with sample pictures from `data.json`.
