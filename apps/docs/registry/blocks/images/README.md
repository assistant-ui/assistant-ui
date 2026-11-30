# Images

A chat for making pictures. Describe one and OpenAI's image model makes it; write again in the same chat and it changes the newest picture, or attach your own pictures to start from them. The / menu, the prompt library and the empty chat offer kinds of picture (poster, logo, portrait, product photo and more), and the Images page under New chat shows everything you've made.

## Files

| Concern | Where it lives |
|---|---|
| The page | `app/images/page.tsx` |
| The app's stylesheet: Tailwind, the theme tokens, light and dark | `app/globals.css` |
| The route: makes a picture, or changes the newest one, with OpenAI's Images API | `app/api/chat/route.ts` |
| Models, sizes and qualities | `lib/models.ts`, `lib/settings.ts` |
| Kinds of picture for the / menu, prompt library and empty chat | `lib/image-prompts.ts` |
| Runtime, saved chats, the request it sends, layout, keyboard shortcuts | `components/chat/chat-app.tsx` |
| Sidebar: history, sort, search, the Images page, chats | `components/chat/sidebar.tsx`, `chat-list.tsx` |
| The message box, with the model, size and quality menu | `components/chat/composer.tsx` |
| A reply's pictures | `components/chat/reply.tsx` |
| Your images, read from the saved chats | `components/chat/images-page.tsx`, `lib/saved-chats.ts` |
| Palette, prompt library, share, search, history | `components/chat/panels.tsx` |

## Run it

Pictures come from the real model only. Copy `.env.example` to `.env.local` beside your app's `package.json`, set `OPENAI_API_KEY`, and set `BLOCKS_LIVE_API` to `true`. Without them, or with a key OpenAI refuses, a reply says why instead of showing a picture. A medium square picture costs about four cents.

Chats and their pictures are saved in the browser with IndexedDB and come back after a reload.
