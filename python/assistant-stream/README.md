## assistant-stream

### Durable Pydantic AI threads

`assistant_stream.pydantic_ai.DurableAGUI` serves a Pydantic AI agent over AG-UI with runs that keep going when the browser closes, and that a reopened thread rejoins.

```sh
pip install "assistant-stream[pydantic-ai]" "pydantic-ai-slim[openai]"   # Python 3.11+
```

```python
from pydantic_ai import Agent
from starlette.applications import Starlette
from assistant_stream.pydantic_ai import DurableAGUI, SqliteThreadStore

agent = Agent("openai:gpt-5.4-mini")  # reads OPENAI_API_KEY
durable = DurableAGUI(
    agent,
    threads=SqliteThreadStore("threads.db"),
    owner=current_user,  # request -> user id, or None for 401
)
app = Starlette(routes=durable.routes())
```

Without `owner`, every client can read every thread, so leave it out only for local development.

With `cloud=AssistantCloudRuns(api_key=..., user=...)` each run holds its Assistant Cloud thread's run lease and stores its reply there, so no browser tab owns the run. Once it settles, a run whose Cloud thread is found is reported to Assistant Cloud with its outcome, token usage, model and timings (`telemetry=False` turns this off). `user` returns the Cloud user and workspace of a request, the ones the browser reads the thread as, or `None` to store nothing. It needs a project API key and Assistant Cloud v0.2.12 or newer. `assistant_stream.ag_ui_messages.AgUiMessageFolder` folds AG-UI events into the `aui/v0` assistant message that is stored.

Guide: https://www.assistant-ui.com/docs/runtimes/ag-ui/durable-threads
