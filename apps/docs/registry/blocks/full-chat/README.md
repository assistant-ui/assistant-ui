# Full chat

A complete chat app built from every Elements-style element: saved chats with search, a composer with commands, mentions, files, models and voice, replies that think, stream, branch and can be read aloud, and tools that answer with charts, tables, maps, plans, approvals, code and search results.

## Files

| Concern | Where it lives |
|---|---|
| The page | `app/full-chat/page.tsx` |
| The chat route: the real model with its tools, or the scripted model | `app/api/chat/route.ts` |
| The help launcher's route | `app/api/help/route.ts` |
| The tones the media player plays, as WAV files | `app/api/tone/route.ts`, `lib/tone.ts` |
| Runtime, saved chats, layout, keyboard shortcuts | `components/chat/chat-app.tsx` |
| Sidebar: chats, background jobs, getting started, prompts, help | `components/chat/sidebar.tsx` |
| The person at the foot of the sidebar, with every setting | `components/chat/nav-user.tsx` |
| Header, connection state | `components/chat/header.tsx` |
| Conversation, welcome and tour, conversation map, find in chat | `components/chat/thread.tsx` |
| Replies: thinking, text, quotes, actions, feedback, timing, trace, follow-ups | `components/chat/reply.tsx` |
| Your messages: edit, files, quotes | `components/chat/user-message.tsx` |
| The message box, the phone composer, queue, draft, allowance | `components/chat/composer.tsx` |
| Settings, usage, models, connectors, palette, prompts, share, search, history | `components/chat/panels.tsx` |
| Voice mode, read aloud, canvas, help launcher | `components/chat/voice-mode.tsx`, `read-aloud.tsx`, `canvas-pane.tsx`, `help-widget.tsx` |
| What each tool looks like in a reply | `components/tools/` |
| The tools the real model may call, and the scripted scenarios | `lib/tools/` |
| The scripted model | `lib/scripted/` |
| Chats saved in the browser (IndexedDB) | `lib/saved-chats.ts` |
| Settings, usage, models, stores | `lib/settings.ts`, `lib/usage.ts`, `lib/models.ts`, `lib/store.ts` |

## Elements

| Area | Elements |
|---|---|
| Sidebar | Thread list, Thread search, Background inbox |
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

It runs without a key: the route then answers from a scripted model that thinks, calls the same tools a real model would, and writes in character. Type `/` in the message box, or open the prompt library, to try every tool. For a real model, copy `.env.example` to `.env.local` beside your app's `package.json`, set `OPENAI_API_KEY`, and set `BLOCKS_LIVE_API` to `true`. A key OpenAI refuses, for a bad key or no credits, also gets the scripted model.

Chats are saved in the browser with IndexedDB and come back after a reload. Ratings go to a feedback adapter in `components/chat/chat-app.tsx` that drops them; send them to your analytics there.
