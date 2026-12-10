"""Pydantic AI agent over AG-UI whose threads survive a closed browser.

    uv run uvicorn main:app --port 8000

OPENAI_API_KEY   use OpenAI; without it a demo model streams a slow canned answer
REDIS_URL        keep run streams in Redis (needed with more than one worker)
DATABASE_URL     keep threads in Postgres (postgresql://...); SQLite otherwise
ASSISTANT_API_KEY   hold each run's Assistant Cloud lease and store its reply there
ASSISTANT_BASE_URL  the Assistant Cloud API, when it is not the hosted one
"""

from __future__ import annotations

import asyncio
import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from assistant_stream.pydantic_ai import (
    AssistantCloudRuns,
    CloudUser,
    DurableAGUI,
    PostgresThreadStore,
    SqliteThreadStore,
)
from assistant_stream.resumable import (
    create_in_memory_resumable_stream_store,
    create_resumable_stream_context,
)
from pydantic_ai import Agent
from pydantic_ai.messages import ModelMessage
from pydantic_ai.models.function import AgentInfo, FunctionModel
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from origin_guard import AgentOriginGuard

logger = logging.getLogger("durable-example")

cors_origins = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

DEMO_ANSWER = (
    "This answer streams slowly on purpose. Close the tab or reload the page "
    "while it is still writing. The run keeps going on the server, and when "
    "you come back the thread picks up where the stream is now and finishes. "
    "Every word you see was written once, in order, by the same run."
)


async def demo_stream(
    messages: list[ModelMessage], info: AgentInfo
) -> AsyncIterator[str]:
    delay = float(os.environ.get("DEMO_WORD_DELAY", "0.25"))
    for word in DEMO_ANSWER.split(" "):
        await asyncio.sleep(delay)
        yield word + " "


def build_agent() -> Agent[None, str]:
    if os.environ.get("OPENAI_API_KEY"):
        return Agent(
            os.environ.get("MODEL", "openai:gpt-5.4-mini"),
            instructions="You are a helpful assistant.",
        )
    return Agent(FunctionModel(stream_function=demo_stream))


def build_streams(redis):
    if redis is not None:
        from assistant_stream.resumable import create_redis_resumable_stream_store

        store = create_redis_resumable_stream_store(redis)
    else:
        store = create_in_memory_resumable_stream_store()
    return create_resumable_stream_context(store=store, ttl_ms=60 * 60 * 1000)


def demo_user(request: Request) -> str | None:
    """The browser's random id stands in for a signed-in user, which suits a
    local prototype only. In production, read the user from your own session.
    """
    # An empty header is no user: only None answers 401.
    return request.headers.get("x-user-id") or None


def cloud_user(request: Request) -> CloudUser | None:
    user = demo_user(request)
    # The token route mints browser tokens for the same user and workspace.
    return CloudUser(user_id=user, workspace_id=user) if user else None


def build_cloud() -> AssistantCloudRuns | None:
    api_key = os.environ.get("ASSISTANT_API_KEY")
    if not api_key:
        logger.warning(
            "ASSISTANT_API_KEY is not set: runs hold no Assistant Cloud lease and "
            "store no reply there. Set it when the frontend uses Assistant Cloud."
        )
        return None
    base_url = os.environ.get("ASSISTANT_BASE_URL")
    return AssistantCloudRuns(
        api_key=api_key,
        user=cloud_user,
        **({"base_url": base_url} if base_url else {}),
    )


@asynccontextmanager
async def lifespan(app: Starlette):
    database_url = os.environ.get("DATABASE_URL")
    postgres = await PostgresThreadStore.connect(database_url) if database_url else None
    threads = postgres or SqliteThreadStore(os.environ.get("SQLITE_PATH", "threads.db"))
    redis_url = os.environ.get("REDIS_URL")
    redis = None
    if redis_url:
        from redis.asyncio import Redis

        redis = Redis.from_url(redis_url)
    cloud = build_cloud()
    app.state.durable = DurableAGUI(
        build_agent(),
        threads=threads,
        streams=build_streams(redis),
        # With Assistant Cloud, threads belong to the user who sends them.
        owner=demo_user if cloud else None,
        cloud=cloud,
    )
    app.router.routes.extend(app.state.durable.routes())
    try:
        yield
    finally:
        if redis is not None:
            await redis.aclose()
        if postgres is not None:
            await postgres.close()


app = Starlette(
    lifespan=lifespan,
    middleware=[
        Middleware(
            AgentOriginGuard,
            allowed_origins=cors_origins,
        ),
        Middleware(
            CORSMiddleware,
            allow_origins=cors_origins,
            allow_methods=["*"],
            allow_headers=["*"],
        )
    ],
)
