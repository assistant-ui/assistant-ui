# Durable Pydantic AI threads

A Pydantic AI agent served over AG-UI whose threads survive a closed or crashed browser. Close the tab mid-answer, open the thread again, and the answer picks up where the stream is now and finishes. Every message shows up once.

## Run it

Server (Python 3.11+, [uv](https://docs.astral.sh/uv/)):

```sh
cd server
uv sync
uv run uvicorn main:app --port 8000
```

Without `OPENAI_API_KEY` the server uses a demo model that streams a canned answer slowly, so there is time to close the tab. Set `OPENAI_API_KEY` (and optionally `MODEL`) to use OpenAI.

Keep the server running. In a second terminal, run these commands from the `examples/with-pydantic-ai-durable` directory:

```sh
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000, send a message, and reload the page or close the tab while the answer is streaming. Reopen the URL; it carries `?thread=<id>`.

## How it works

The server is `DurableAGUI` from `assistant_stream.pydantic_ai` (`pip install "assistant-stream[pydantic-ai]>=0.0.39"`; in this repo the server uses the package source); `server/main.py` only picks the agent and the stores. See the [durable threads guide](https://www.assistant-ui.com/docs/runtimes/ag-ui/durable-threads).

| Piece | Keeps | Default here | Production |
| --- | --- | --- | --- |
| `ThreadStore` | the thread transcript and whether a run is active | SQLite (`threads.db`) | Postgres: set `DATABASE_URL` and `uv sync --extra postgres` |
| Resumable stream (`assistant_stream.resumable`) | every AG-UI frame of the active run | in memory | Redis: set `REDIS_URL` |
| Pydantic AI | the agent run | in-process task | in-process task; a run stops if its server process dies |

- `POST /agent` stores the run's input, starts the run in a background task, and streams its frames from the resumable stream. A closed browser only stops the read; the run keeps going.
- When the run ends, the transcript and "not running" are written in one record.
- `GET /threads/{id}` returns the transcript and `running`. While a run is active the transcript holds only its input, so the run's output arrives once, from the stream.
- `GET /threads/{id}/stream` replays the active run from its first frame, then follows it live.
- `POST /threads/{id}/cancel` stops the run. The partial answer is kept.

On the client, `DurableHttpAgent` (`lib/durable-agent.ts`) implements AG-UI's `connect()`. When the history adapter reports a running thread, `useAgUiRuntime` rejoins the run through `agent.connectAgent()` instead of starting a new one. Stop calls `abortRun()`, which cancels the run on the server. Switching threads or unmounting only drops the connection.

## With Assistant Cloud

Set `NEXT_PUBLIC_ASSISTANT_BASE_URL` (the project's frontend API URL) and `ASSISTANT_API_KEY` (a project API key) in `.env.local`, and start the server with the same `ASSISTANT_API_KEY`. For a self-hosted Assistant Cloud, also set `ASSISTANT_BASE_URL` to its API on both sides. Assistant Cloud then keeps the thread list and the messages (`app/CloudRuntimeProvider.tsx`). Each cloud thread's external id is the durable server's thread id.

The server holds each run's Cloud lease and stores the reply (`DurableAGUI(cloud=AssistantCloudRuns(...))` in `server/main.py`), and the thread list sets `unstable_serverRuns`, so no tab owns a run:

- A thread opened or reloaded mid-answer follows the run at once, from the server's stream.
- Two tabs on one thread both follow it, and one reply is stored.
- A run nobody watches is stored all the same.
- A run that continues after a tool result is stored the same way, and a reply Cloud could not take is stored again if Cloud answers within `retry_for` (6 hours by default).
- The thread list shows a spinner on running threads that are not open.

This needs `assistant-stream` 0.0.39 or newer, Assistant Cloud v0.2.12 or newer, and v0.2.13 or newer for the spinner.

`lib/cloud-durable.ts` reads the thread from the durable server before each load, so Stop can name the run.

A random id kept in the browser stands in for the signed-in user: `app/api/assistant-token/route.ts` mints the browser's Cloud token for it, and the server reads it from the `X-User-Id` header. That suits a local prototype only: the id separates demo users and authenticates nobody, since anyone who sends it gets a token for that user. In production, take the user from your own session in both places.

## Tests

```sh
pnpm test
pnpm test:coverage
pnpm test:e2e
cd server && uv run --locked python -m unittest
```

`test` and `test:coverage` run the unit suite. `test:e2e` starts the real Python server with its demo model, also against an in-memory Assistant Cloud (reload mid-answer, two tabs, Stop, the thread list), and requires uv and Python 3.11+. It fails when uv is missing. The last command runs the server's Python unit tests. From the repository root, first build the workspace dependencies with `pnpm turbo build --filter='with-pydantic-ai-durable^...'`.

The normal coverage workflow runs the unit suite. The Durable Example Tests workflow provisions Python 3.12 and uv, installs the locked server dependencies, and runs the server unit tests and the server-backed suite on changes to the example, its workspace dependencies, `python/assistant-stream`, or the root install files (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `turbo.json`).

The adapter's own tests (disconnect, reopen, cancel, owners) live in `python/assistant-stream/tests/test_pydantic_ai_durable.py` and also run against Postgres and Redis when `DATABASE_URL` and `REDIS_URL` are set.
