# Chat

A general chat built from Elements: a sidebar of chats, replies that think in steps and stream in word by word, actions on each reply, versions to page through after regenerating or editing, and a message box with files, a model picker and dictation.

## Files

| Concern | Where it lives |
|---|---|
| The page | `app/chat/page.tsx` |
| The person in the sidebar, the models, and the suggestions with their scripted replies | `app/chat/data.json` |
| The chat route and its instructions | `app/api/chat/route.ts` |
| Runtime, header, sidebar toggle, chat names | `components/chat.tsx` |
| The sidebar of chats, with new, rename and delete | `components/chat-sidebar.tsx` |
| The person at the foot of the sidebar, and clearing all chats | `components/nav-user.tsx` |
| The menu under a reply and the account menu, in the Composer element's panel | `components/menu.tsx` |
| The round icon button | `components/chat-ui.ts` |
| The conversation and the empty state | `components/chat-thread.tsx` |
| Your messages and the replies | `components/chat-message.tsx` |
| The message box | `components/chat-composer.tsx` |
| The model the next message goes to | `lib/model-choice.ts` |
| When each chat last had a message | `lib/chat-times.ts` |
| The scripted model the route answers with when it has no key | `lib/scripted-model.ts` |

## Elements

| Element | Where it is used |
|---|---|
| Thread list | The sidebar of chats |
| Empty state | The greeting and suggestions in a new chat |
| Edit message | Your message, which opens for editing when pressed |
| Message branches | Paging between versions after a regenerate or an edit |
| Thinking indicator | Waiting for the first word |
| Reasoning panel | The model's thinking, as steps that fold away |
| Streaming text | The words of each reply, fading in as they arrive |
| Message actions | Copy, rate, regenerate, and More (read aloud, delete) |
| Error state | A reply that failed, with Retry |
| Stopped run | A reply you stopped, with Continue and Discard |
| Composer | The message box: files, the model picker, dictation, send and stop |

## Run it

It runs without a key: the route then answers from a scripted model that thinks in steps and replies from `app/chat/data.json`, with a different answer each time you regenerate. For a real model, copy `.env.example` to `.env.local` beside your app's `package.json`, set `OPENAI_API_KEY`, and set `BLOCKS_LIVE_API` to `true`. A key OpenAI refuses, for a bad key or no credits, also gets the scripted model.

Chats live in memory and are gone when the page reloads. Ratings go to a feedback adapter in `components/chat.tsx` that drops them; send them to your analytics there.
