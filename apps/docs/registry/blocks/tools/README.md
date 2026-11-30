# Tools

A chat app for the tools you make. The Tools page makes them, and the / menu, the prompt library and the empty chat offer them. It starts with two, `get_weather`, which replies with text, and `ask_budget`, which asks you in the chat; the Tools page offers more examples to add, and an Add menu to make your own of each kind.

## Making a tool

Open Tools, right under New chat in the sidebar, or New tool from the menu under your name. A tool has a name the model calls it by, a description that tells the model when to use it, the inputs the model fills in, and what it does:

| What it does | When the model calls it |
|---|---|
| Reply with text | Returns the reply you wrote, with `{input}` placeholders filled in. Runs in the browser. |
| Ask you in the chat | Shows the question in the chat with a field to answer; your answer goes back to the model. |
| Call a URL | Posts the inputs as JSON to the URL and hands the response to the model. It goes through `app/api/tool/route.ts`, which only runs with `BLOCKS_LIVE_API` set to `true`, so use it on your own machine. |

Tools are saved in the browser. The runtime registers the ones that are on as a toolkit (`Tools({ toolkit })` on the provider's `config`), so a real model gets them through `frontendTools()` in the chat route, and the scripted model calls one when you type `/its_name` or mention it.

## Files

| Concern | Where it lives |
|---|---|
| The page | `app/tools/page.tsx` |
| The app's stylesheet: Tailwind, the theme tokens, light and dark | `app/globals.css` |
| The chat route: the real model with your tools, or the scripted model | `app/api/chat/route.ts` |
| Calling a URL for a "Call a URL" tool | `app/api/tool/route.ts` |
| Tools you make: their definitions, storage and schemas | `lib/custom-tools.ts` |
| Your tools as a toolkit, and how each one runs and shows in a reply | `components/chat/custom-toolkit.tsx` |
| The Tools page (your tools, examples to add, search, the Add menu) and the tool editor | `components/chat/tools-page.tsx`, `pages.tsx` |
| What the / menu, prompt library, palette and empty chat offer | `lib/tool-prompts.ts` |
| Runtime, saved chats, layout, keyboard shortcuts | `components/chat/chat-app.tsx` |
| Sidebar: history, sort, search, the Tools page, chats | `components/chat/sidebar.tsx`, `chat-list.tsx` |
| Conversation, empty chat, conversation map, find in chat | `components/chat/thread.tsx` |
| Replies, your messages, the message box | `components/chat/reply.tsx`, `user-message.tsx`, `composer.tsx` |
| Palette, prompt library, share, search, history | `components/chat/panels.tsx` |
| How a tool call looks in a reply | `components/tools/fallback.tsx` |
| The scripted model | `lib/scripted/` |
| Which provider runs a model: its own key, or the AI Gateway | `lib/providers.ts` |

## Run it

It runs without a key: the route then answers from a scripted model that calls your tools when you type `/its_name` or mention one. Type `/` to see them. For a real model, copy `.env.example` to `.env.local` beside your app's `package.json`, set `BLOCKS_LIVE_API` to `true`, and set any of its keys.

Chats are saved in the browser with IndexedDB and come back after a reload.
