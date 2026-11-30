# Full chat

A complete chat app built from every Elements-style element: saved chats with search, a composer with commands, mentions, files, models and voice, replies that think, stream, branch and can be read aloud, and tools that answer with charts, tables, maps, plans, approvals, code and search results.

## Files

| Concern | Where it lives |
|---|---|
| The page | `app/full-chat/page.tsx` |
| The app's stylesheet: Tailwind, the theme tokens, light and dark | `app/globals.css` |
| The chat route: the real model with its tools, or the scripted model | `app/api/chat/route.ts` |
| The help launcher's route | `app/api/help/route.ts` |
| The tones the media player plays, as WAV files | `app/api/tone/route.ts`, `lib/tone.ts` |
| Every active chat model from Modelpedia, cached for a day | `app/api/models/route.ts`, `lib/modelpedia.ts`, `lib/catalog.ts` |
| Which provider runs a model: its own key, or the AI Gateway | `lib/providers.ts` |
| Runtime, saved chats, layout, keyboard shortcuts | `components/chat/chat-app.tsx` |
| Sidebar: chats, background jobs, and the Marketplace | `components/chat/sidebar.tsx` |
| The chat list: Pinned, Recents and Archived sections that fold, a sort menu, a spinner while a chat replies and a dot when it finished, needs you, or failed while you were elsewhere, and each chat's menu (pin, rename, archive, delete); the confirm dialog | `components/chat/chat-list.tsx`, `lib/chat-list.ts`, `lib/activity.ts`, `components/chat/confirm-dialog.tsx` |
| The person at the foot of the sidebar: getting started, prompts, commands, help and every setting | `components/chat/nav-user.tsx` |
| Header (with back, forward and new chat while the sidebar is hidden), connection state | `components/chat/header.tsx` |
| Conversation, welcome, conversation map, find in chat | `components/chat/thread.tsx` |
| Replies: thinking, text, quotes, actions, feedback, timing, trace, follow-ups | `components/chat/reply.tsx` |
| Your messages: edit, files, quotes | `components/chat/user-message.tsx` |
| The message box, the phone composer, queue, draft, allowance | `components/chat/composer.tsx` |
| Getting started, settings, model and usage, each a page in place of the chat | `components/chat/pages.tsx` |
| The Marketplace: skills (assistant-ui's agent skills from `registry/skills`; added ones become / commands), plugins (a skill with its connectors) and connectors (MCP servers; added ones show their status, tools and sign-in at the top of the Connectors shelf) | `components/chat/marketplace.tsx`, `lib/marketplace.ts` |
| Palette, prompts, voice, share, search, history, Dev, each a panel over the chat | `components/chat/panels.tsx` |
| Choosing which models to use, from every model Modelpedia lists | `components/chat/model-settings.tsx` |
| Dev: every Element, runtime API, package and tool the app uses, and what it stores | `components/chat/dev-panel.tsx`, `lib/dev-manifest.json`, `scripts/dev-manifest.mjs` |
| The pick-one list used in settings and Dev | `components/chat/select.tsx` |
| Voice mode, read aloud, the artifact panel, help launcher | `components/chat/voice-mode.tsx`, `read-aloud.tsx`, `canvas-pane.tsx`, `help-widget.tsx` |
| What each tool looks like in a reply | `components/tools/` |
| The tools the real model may call, and the scripted scenarios | `lib/tools/` |
| The scripted model | `lib/scripted/` |
| Chats saved in the browser (IndexedDB) | `lib/saved-chats.ts` |
| Settings, usage, models, stores | `lib/settings.ts`, `lib/usage.ts`, `lib/models.ts`, `lib/store.ts` |

## Elements

| Area | Elements |
|---|---|
| Sidebar | Thread search, Background inbox |
| Header and panels | Connection state, Command palette, Prompt library, Settings panel, Model picker, Reasoning effort, Cost meter, Context breakdown, MCP server panel, Shared conversation, Day separator, Scroll anchor |
| Conversation | Empty state, Onboarding, Conversation map, Conversation search, Canvas split, Loader |
| Messages | Edit message, Message attachment, Message branches, Thinking indicator, Typing indicator, Reasoning panel, Streaming text, Quote reply, Message actions, Regenerate with, Feedback dialog, Read aloud, Message timing, Trace waterfall, Stopped run, Error state, Guardrail notice, Suggestions |
| Composer | Composer (commands, mentions, files, models, voice, context), Mobile composer, Message queue, Draft restore, Quota banner, Voice conversation |
| Help | Launcher bubble, Chat panel, Message pair |
| Tool use | Tool call, Tool group, Run activity, Tool timeline, Terminal block, Code diff, Reviewable diff, File tree, Elicitation form, Tool error, Permission grant, Computer use, Code runner, Checkpoint history |
| Knowledge | Web search, Sources, Inline citation, Link preview, Image generation, Image gallery, Retrieval chunks, Document reference, Memory chips, Research report, Map answer, Geo map, Confidence marker |
| Structured output | Data table, Number ticker, Chart, Media player, Web preview, Diagram, Flow graph, Activity graph, Math block, Spec sheet, Comparison card, Timeline, Job progress, Score breakdown |
| Agents | Agent plan, Subagent list, Task card, Agent status, Approval card, Option list, Question flow, Recommendation card, Artifact card, Todo list, Agent card, Agent handoff, Speaker identity, Schedule card |

## Run it

It runs without a key: the route then answers from a scripted model that thinks, calls the same tools a real model would, and writes in character. Type `/` in the message box, or open the prompt library, to try every tool. For a real model, copy `.env.example` to `.env.local` beside your app's `package.json`, set `BLOCKS_LIVE_API` to `true`, and set any of its keys. A key the provider refuses, for a bad key or no credits, also gets the scripted model.

Settings lists every active chat model from [Modelpedia](https://modelpedia.dev); turn on the ones you want in the composer's model menu. A model runs with its provider's own key when `.env.local` has it (OpenAI, Anthropic, Google, Vertex, xAI, Mistral, Groq, DeepSeek, Cohere, DeepInfra, Cerebras, Moonshot), and otherwise through the [Vercel AI Gateway](https://vercel.com/ai-gateway) with `AI_GATEWAY_API_KEY`, which reaches the rest. `lib/providers.ts` makes that choice; add a provider there with its AI SDK package.

The Dev panel reads `lib/dev-manifest.json`. After you add or remove an Element or a package, refresh it with `node scripts/dev-manifest.mjs`, or run it before `dev` and `build` in your `package.json` scripts.

Chats are saved in the browser with IndexedDB and come back after a reload. Ratings go to a feedback adapter in `components/chat/chat-app.tsx` that drops them; send them to your analytics there.
