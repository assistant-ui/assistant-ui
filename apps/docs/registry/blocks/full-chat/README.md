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
| The pages shown in place of the chat: the header and scrolling around each page block below | `components/chat/pages.tsx` |
| The header every page opens with: its title, a line about it, its search and its create button, shared by the page blocks | `components/chat/page-header.tsx` |
| Getting started: the tour, from the Welcome page block | `components/welcome/welcome.tsx` |
| General settings, from the Settings page block | `components/settings/general-settings.tsx` |
| Usage, from the Usage page block: what the visit cost and how full the context is, with the usage store | `components/usage/usage.tsx`, `lib/usage.ts` |
| The profile, from the Profile page block: your messages per day on a heat graph, from the chats saved in this browser on top of a made-up year (`lib/sample-activity.json`, oldest first, ending yesterday; remove it to show only real counts) | `components/profile/profile.tsx`, `lib/sample-activity.json` |
| The Marketplace, from the Marketplace page block: skills (assistant-ui's agent skills from `registry/skills`; added ones become / commands), plugins (a skill with its connectors) and connectors (MCP servers; added ones show their status, tools and sign-in at the top of the Connectors shelf) | `components/marketplace/marketplace.tsx`, `lib/marketplace.ts` |
| Commands, from the Commands page block: every command with its shortcut and / name, run from the page; the ⌘K palette reads the same list | `components/commands/commands-page.tsx`, `lib/commands.ts` |
| Prompts, from the Prompts page block: the scenarios as a prompt library (⌘/ and /prompts open it), plus your own saved prompts | `components/prompts/prompts-page.tsx`, `components/prompts/prompt-editor.tsx`, `lib/saved-prompts.ts` |
| Memories, from the Memories page block: what the assistant remembers; a reply's `remember` call saves its new facts, and they go to the model with each message while Memory is on | `components/memories/memories-page.tsx`, `lib/memories.ts` |
| Images, from the Images page block: every picture in the chats saved in this browser (`savedImages` in `lib/saved-chats.ts`) | `components/images-page/images-page.tsx`, `components/images-page/image-viewer.tsx` |
| Making pictures: the live `generate_image` tool calls OpenAI's image model, changes the newest picture when asked, and starts from pictures you attach; the Images page and the / menu offer kinds of picture (`lib/picture-kinds.ts`) and open the request in a new chat | `lib/tools/make-picture.ts`, `components/images-page/make-picture.tsx`, `lib/picture-kinds.ts` |
| Tools, from the Tools page block: each tool with a switch; switched-off tools are left out of the real model's tools | `components/tools-page/tools-page.tsx`, `lib/tool-settings.ts`, `lib/tool-catalog.json` |
| Your own tools, from the Tools page block: make, edit, delete and switch tools that reply with text, ask you in the chat, or call a URL, with examples to add | `components/tools-page/your-tools.tsx`, `components/tools-page/tool-editor.tsx`, `components/tools-page/switch.tsx`, `lib/custom-tools.ts` |
| Your tools as a toolkit the runtime registers, and how each kind runs and shows in a reply | `components/tools/made.tsx`, `lib/scripted/made-tools.ts` |
| Calling a URL for a "Call a URL" tool (only with `BLOCKS_LIVE_API` set to `true`) | `app/api/tool/route.ts` |
| Palette, prompts, voice, share, search, history, Dev, each a panel over the chat | `components/chat/panels.tsx` |
| Choosing which models to use, from every model Modelpedia lists, from the Models page block | `components/models/model-settings.tsx`, `lib/catalog.ts` |
| Dev: every Element, runtime API, package and tool the app uses, and what it stores | `components/chat/dev-panel.tsx`, `lib/dev-manifest.json`, `scripts/dev-manifest.mjs` |
| The pick-one list used in settings and Dev | `components/chat/select.tsx` |
| Voice mode, read aloud, the artifact panel, help launcher | `components/chat/voice-mode.tsx`, `read-aloud.tsx`, `canvas-pane.tsx`, `help-widget.tsx` |
| What each tool looks like in a reply | `components/tools/` |
| The tools the real model may call, and the scripted scenarios | `lib/tools/` |
| The scripted model | `lib/scripted/` |
| Chats saved in the browser (IndexedDB) | `lib/saved-chats.ts` |
| Settings, models, stores (shared with the page blocks) | `lib/settings.ts`, `lib/models.ts`, `lib/store.ts` |

## Elements

| Area | Elements |
|---|---|
| Sidebar | Thread search, Background inbox |
| Header and panels | Connection state, Command palette, Settings panel, Model picker, Reasoning effort, Cost meter, Context breakdown, MCP server panel, Shared conversation, Day separator, Scroll anchor |
| Conversation | Empty state, Onboarding, Conversation map, Conversation search, Canvas split, Loader |
| Messages | Edit message, Message attachment, Message branches, Thinking indicator, Typing indicator, Reasoning panel, Streaming text, Quote reply, Message actions, Regenerate with, Feedback dialog, Read aloud, Message timing, Trace waterfall, Stopped run, Error state, Guardrail notice, Suggestions |
| Composer | Composer (commands, mentions, files, models, voice, context), Mobile composer, Message queue, Draft restore, Quota banner, Voice conversation |
| Help | Launcher bubble, Chat panel, Message pair |
| Profile | Heat graph |
| Tool use | Tool call, Tool group, Run activity, Tool timeline, Terminal block, Code diff, Reviewable diff, File tree, Elicitation form, Tool error, Permission grant, Computer use, Code runner, Checkpoint history |
| Knowledge | Web search, Sources, Inline citation, Link preview, Image generation, Image gallery, Retrieval chunks, Document reference, Memory chips, Research report, Map answer, Geo map, Confidence marker |
| Structured output | Data table, Number ticker, Chart, Media player, Web preview, Diagram, Flow graph, Activity graph, Math block, Spec sheet, Comparison card, Timeline, Job progress, Score breakdown |
| Agents | Agent plan, Subagent list, Task card, Agent status, Approval card, Option list, Question flow, Recommendation card, Artifact card, Todo list, Agent card, Agent handoff, Speaker identity, Schedule card |

## Run it

It runs without a key: the route then answers from a scripted model that thinks, calls the same tools a real model would, and writes in character. Type `/` in the message box, or open the prompt library, to try every tool. The scripted model also calls one of your own tools when you type `/its_name` or mention it. Pictures need `OPENAI_API_KEY` as well as `BLOCKS_LIVE_API=true`; a medium square picture costs about four cents, and without a key the picture tool says so instead of pretending. For a real model, copy `.env.example` to `.env.local` beside your app's `package.json`, set `BLOCKS_LIVE_API` to `true`, and set any of its keys. A key the provider refuses, for a bad key or no credits, also gets the scripted model.

Settings lists every active chat model from [Modelpedia](https://modelpedia.dev); turn on the ones you want in the composer's model menu. A model runs with its provider's own key when `.env.local` has it (OpenAI, Anthropic, Google, Vertex, xAI, Mistral, Groq, DeepSeek, Cohere, DeepInfra, Cerebras, Moonshot), and otherwise through the [Vercel AI Gateway](https://vercel.com/ai-gateway) with `AI_GATEWAY_API_KEY`, which reaches the rest. `lib/providers.ts` makes that choice; add a provider there with its AI SDK package.

The Dev panel reads `lib/dev-manifest.json`. After you add or remove an Element or a package, refresh it with `node scripts/dev-manifest.mjs`, or run it before `dev` and `build` in your `package.json` scripts.

Chats are saved in the browser with IndexedDB and come back after a reload. Ratings go to a feedback adapter in `components/chat/chat-app.tsx` that drops them; send them to your analytics there.
