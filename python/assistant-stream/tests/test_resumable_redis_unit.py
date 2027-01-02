from __future__ import annotations

import asyncio
import json
from typing import Any, Awaitable, Callable, Literal

import pytest

from assistant_stream.resumable.errors import ResumableStreamError
from assistant_stream.resumable.stores.redis import (
    RedisResumableStreamStore,
    _RedisAsyncioAdapter,
)


class FakeRedisLikeClient:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}
        self.ttls: dict[str, int] = {}
        self.streams: dict[str, list[dict[str, Any]]] = {}
        self.next_stream_id = 0
        self.on_next_get: Callable[[], Awaitable[None]] | None = None

    async def set_nx(self, key: str, value: str, ttl_sec: int) -> bool:
        if key in self.values:
            return False
        self.values[key] = value
        self.ttls[key] = ttl_sec
        return True

    async def get(self, key: str) -> str | None:
        value = self.values.get(key)
        callback = self.on_next_get
        self.on_next_get = None
        if callback is not None:
            await callback()
        return value

    async def delete(self, keys: list[str]) -> None:
        for key in keys:
            self.values.pop(key, None)
            self.streams.pop(key, None)

    async def xrange(
        self, key: str, start: str, end: str
    ) -> list[dict[str, Any]]:
        entries = self.streams.get(key, [])
        if start == "-":
            return entries.copy()
        after = int(start.removeprefix("(").split("-", 1)[0])
        return [entry for entry in entries if int(entry["id"].split("-", 1)[0]) > after]

    async def pipeline(self, commands: list[dict[str, Any]]) -> None:
        for command in commands:
            if command["type"] == "xAdd":
                await self.xadd(command["key"], command["fields"])
            elif command["type"] != "expire":
                raise AssertionError(
                    f"unhandled pipeline command: {command['type']}"
                )

    async def append_if_unchanged(self, options: dict[str, Any]) -> bool:
        if self.values.get(options["meta_key"]) != options["expected_meta"]:
            return False
        await self.xadd(options["data_key"], options["fields"])
        return True

    async def xadd(self, key: str, fields: dict[str, Any]) -> str:
        self.next_stream_id += 1
        entry_id = f"{self.next_stream_id}-0"
        self.streams.setdefault(key, []).append({"id": entry_id, "fields": fields})
        return entry_id

    async def finalize_if_unchanged(self, options: dict[str, Any]) -> bool:
        if self.values.get(options["meta_key"]) != options["expected_meta"]:
            return False
        await self.xadd(options["data_key"], options["fields"])
        self.values[options["meta_key"]] = options["next_meta"]
        return True

    async def delete_if_unchanged(self, options: dict[str, Any]) -> bool:
        if self.values.get(options["meta_key"]) != options["expected_meta"]:
            return False
        await self.delete([options["meta_key"], *options["data_keys"]])
        return True


class LegacyFakeRedisLikeClient:
    def __init__(self, client: FakeRedisLikeClient) -> None:
        self.client = client

    async def set_nx(self, key: str, value: str, ttl_sec: int) -> bool:
        return await self.client.set_nx(key, value, ttl_sec)

    async def get(self, key: str) -> str | None:
        return await self.client.get(key)

    async def delete(self, keys: list[str]) -> None:
        await self.client.delete(keys)

    async def xrange(
        self, key: str, start: str, end: str
    ) -> list[dict[str, Any]]:
        return await self.client.xrange(key, start, end)

    async def pipeline(self, commands: list[dict[str, Any]]) -> None:
        await self.client.pipeline(commands)

    async def finalize_if_unchanged(self, options: dict[str, Any]) -> bool:
        return await self.client.finalize_if_unchanged(options)


@pytest.mark.anyio
@pytest.mark.parametrize("status", ["done", "error"])
async def test_expired_finalization_releases_only_its_producer_lease(
    status: Literal["done", "error"],
) -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    acquisition = await store.acquire_lease("expired")
    assert acquisition.lease is not None
    active = await store.acquire_lease("active")
    assert active.lease is not None
    await client.delete(["test:{expired}:meta"])

    with pytest.raises(RuntimeError, match="Stream not found: expired"):
        await store.finalize("expired", status, lease=acquisition.lease)

    assert store._acquired_generations == {"active": active.lease.token}
    assert await store.status("expired") == "missing"


@pytest.mark.anyio
@pytest.mark.parametrize("outcome", ["superseded", "finalized"])
async def test_noop_finalization_releases_its_producer_lease(outcome: str) -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    other = RedisResumableStreamStore(client, key_prefix="test")
    acquisition = await store.acquire_lease("stream")
    assert acquisition.lease is not None
    if outcome == "superseded":
        await client.delete(["test:{stream}:meta"])
        await other.acquire("stream")
    else:
        await other.finalize("stream", "done")

    assert await store.finalize("stream", "done", lease=acquisition.lease) is False
    assert store._acquired_generations == {}
    if outcome == "superseded":
        with pytest.raises(ResumableStreamError, match="superseded"):
            await store.append("stream", b"stale", acquisition.lease)
        assert await other.status("stream") == "streaming"


@pytest.mark.anyio
@pytest.mark.parametrize("outcome", ["expired", "superseded", "finalized"])
async def test_lost_finalization_releases_its_producer_lease(outcome: str) -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    other = RedisResumableStreamStore(client, key_prefix="test")
    acquisition = await store.acquire_lease("stream")
    assert acquisition.lease is not None
    paused = asyncio.Event()
    resume = asyncio.Event()

    async def pause_after_read() -> None:
        paused.set()
        await resume.wait()

    client.on_next_get = pause_after_read
    finalizing = asyncio.create_task(
        store.finalize("stream", "done", lease=acquisition.lease)
    )
    await paused.wait()
    if outcome == "finalized":
        await other.finalize("stream", "done")
    else:
        await client.delete(["test:{stream}:meta"])
        if outcome == "superseded":
            await other.acquire("stream")
    resume.set()

    assert await finalizing is False
    assert store._acquired_generations == {}
    if outcome == "superseded":
        with pytest.raises(ResumableStreamError, match="superseded"):
            await store.append("stream", b"stale", acquisition.lease)
        assert await other.status("stream") == "streaming"


@pytest.mark.anyio
async def test_expired_finalizer_preserves_a_newer_local_lease() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    stale = await store.acquire_lease("stream")
    assert stale.lease is not None
    await client.delete(["test:{stream}:meta"])
    paused = asyncio.Event()
    resume = asyncio.Event()

    async def pause_after_read() -> None:
        paused.set()
        await resume.wait()

    client.on_next_get = pause_after_read
    finalizing = asyncio.create_task(
        store.finalize("stream", "done", lease=stale.lease)
    )
    await paused.wait()
    fresh = await store.acquire_lease("stream")
    assert fresh.lease is not None
    resume.set()
    with pytest.raises(RuntimeError, match="Stream not found: stream"):
        await finalizing

    assert store._acquired_generations == {"stream": fresh.lease.token}
    await store.append("stream", b"fresh", fresh.lease)
    with pytest.raises(ResumableStreamError, match="superseded"):
        await store.append("stream", b"stale", stale.lease)


@pytest.mark.anyio
async def test_expired_finalization_preserves_the_lease_less_ownership_fence() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    await store.acquire("stream")
    await client.delete(["test:{stream}:meta"])
    with pytest.raises(RuntimeError, match="Stream not found: stream"):
        await store.finalize("stream", "done")
    other = RedisResumableStreamStore(client, key_prefix="test")
    await other.acquire("stream")

    with pytest.raises(ResumableStreamError, match="superseded"):
        await store.append("stream", b"stale")
    assert await other.status("stream") == "streaming"


@pytest.mark.anyio
async def test_custom_client_without_fencing_capabilities_uses_legacy_mutations() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(
        LegacyFakeRedisLikeClient(client), key_prefix="test"
    )
    stream_id = "custom-client"
    meta_key = "test:{custom-client}:meta"
    legacy_data_key = "test:{custom-client}:data"

    await store.acquire(stream_id)
    generation = json.loads(client.values[meta_key])["generation"]
    data_key = f"test:{{{stream_id}}}:data:{generation}"
    await client.xadd(legacy_data_key, {"c": b"legacy"})

    await store.append(stream_id, b"current")
    assert client.streams[data_key][0]["fields"]["c"] == b"current"

    await store.delete(stream_id)
    assert meta_key not in client.values
    assert data_key not in client.streams
    assert legacy_data_key not in client.streams


@pytest.mark.anyio
async def test_stale_finalizer_cannot_finalize_reacquired_stream() -> None:
    client = FakeRedisLikeClient()
    stale_store = RedisResumableStreamStore(client, key_prefix="test")
    fresh_store = RedisResumableStreamStore(client, key_prefix="test")
    stream_id = "finalize-race"
    meta_key = "test:{finalize-race}:meta"
    await stale_store.acquire(stream_id)

    paused = asyncio.Event()
    resume = asyncio.Event()

    async def pause_after_read() -> None:
        paused.set()
        await resume.wait()

    client.on_next_get = pause_after_read
    finalizing = asyncio.create_task(stale_store.finalize(stream_id, "done"))
    await paused.wait()

    await client.delete([meta_key])
    assert await fresh_store.acquire(stream_id) == "producer"
    await fresh_store.append(stream_id, b"replacement")
    resume.set()
    await finalizing

    assert await fresh_store.status(stream_id) == "streaming"

    with pytest.raises(ResumableStreamError, match="superseded"):
        await stale_store.append(stream_id, b"stale")


@pytest.mark.anyio
async def test_in_flight_append_cannot_mutate_reacquired_stream() -> None:
    client = FakeRedisLikeClient()
    stale_store = RedisResumableStreamStore(client, key_prefix="test")
    fresh_store = RedisResumableStreamStore(client, key_prefix="test")
    stream_id = "append-race"
    meta_key = "test:{append-race}:meta"
    await stale_store.acquire(stream_id)

    paused = asyncio.Event()
    resume = asyncio.Event()

    async def pause_after_read() -> None:
        paused.set()
        await resume.wait()

    client.on_next_get = pause_after_read
    appending = asyncio.create_task(stale_store.append(stream_id, b"stale"))
    await paused.wait()

    await client.delete([meta_key])
    assert await fresh_store.acquire(stream_id) == "producer"
    resume.set()

    with pytest.raises(ResumableStreamError, match="superseded"):
        await appending

    await fresh_store.append(stream_id, b"fresh")
    await fresh_store.finalize(stream_id, "done")
    chunks = [
        entry.chunk
        async for entry in fresh_store.read(stream_id, "", asyncio.Event())
    ]
    assert chunks == [b"fresh"]


@pytest.mark.anyio
async def test_in_flight_delete_cannot_remove_reacquired_stream() -> None:
    client = FakeRedisLikeClient()
    stale_store = RedisResumableStreamStore(client, key_prefix="test")
    fresh_store = RedisResumableStreamStore(client, key_prefix="test")
    stream_id = "delete-race"
    meta_key = "test:{delete-race}:meta"
    await stale_store.acquire(stream_id)
    generation = json.loads(client.values[meta_key])["generation"]
    stale_data_key = f"test:{{delete-race}}:data:{generation}"
    await stale_store.append(stream_id, b"stale")

    paused = asyncio.Event()
    resume = asyncio.Event()

    async def pause_after_read() -> None:
        paused.set()
        await resume.wait()

    client.on_next_get = pause_after_read
    deleting = asyncio.create_task(stale_store.delete(stream_id))
    await paused.wait()

    await client.delete([meta_key])
    assert await fresh_store.acquire(stream_id) == "producer"
    resume.set()
    await asyncio.wait_for(deleting, timeout=1)

    assert await fresh_store.status(stream_id) == "streaming"
    assert stale_data_key not in client.streams
    await stale_store.delete(stream_id)
    assert await fresh_store.status(stream_id) == "missing"


@pytest.mark.anyio
async def test_delete_does_not_clear_same_store_reacquisition() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    stream_id = "same-store-delete-race"
    meta_key = "test:{same-store-delete-race}:meta"
    await store.acquire(stream_id)
    generation = json.loads(client.values[meta_key])["generation"]
    stale_data_key = f"test:{{{stream_id}}}:data:{generation}"
    await store.append(stream_id, b"stale")

    await client.delete([meta_key])
    paused = asyncio.Event()
    resume = asyncio.Event()

    async def pause_after_read() -> None:
        paused.set()
        await resume.wait()

    client.on_next_get = pause_after_read
    deleting = asyncio.create_task(store.delete(stream_id))
    await paused.wait()

    assert await store.acquire(stream_id) == "producer"
    await store.append(stream_id, b"fresh")
    resume.set()
    await asyncio.wait_for(deleting, timeout=1)
    assert stale_data_key not in client.streams
    await store.finalize(stream_id, "done")

    chunks = [
        entry.chunk async for entry in store.read(stream_id, "", asyncio.Event())
    ]
    assert chunks == [b"fresh"]


@pytest.mark.anyio
async def test_stale_lease_cannot_mutate_reacquired_stream_on_one_store() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    stale = await store.acquire_lease("same-store")
    assert stale.role == "producer"
    assert stale.lease is not None
    await store.append("same-store", b"old", stale.lease)

    await client.delete(["test:{same-store}:meta"])
    fresh = await store.acquire_lease("same-store")
    assert fresh.role == "producer"
    assert fresh.lease is not None
    await store.append("same-store", b"new", fresh.lease)

    with pytest.raises(ResumableStreamError, match="superseded"):
        await store.append("same-store", b"late", stale.lease)
    assert await store.finalize("same-store", "done", lease=stale.lease) is False
    assert await store.status("same-store") == "streaming"

    assert await store.finalize("same-store", "done", lease=fresh.lease) is True
    assert await store.finalize("same-store", "done", lease=fresh.lease) is False
    chunks = [
        entry.chunk
        async for entry in store.read("same-store", "", asyncio.Event())
    ]
    assert chunks == [b"new"]


@pytest.mark.anyio
async def test_leased_in_flight_append_on_reacquiring_store_is_superseded() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    stream_id = "leased-append-race"
    meta_key = "test:{leased-append-race}:meta"
    stale = await store.acquire_lease(stream_id)
    assert stale.lease is not None

    paused = asyncio.Event()
    resume = asyncio.Event()

    async def pause_after_read() -> None:
        paused.set()
        await resume.wait()

    client.on_next_get = pause_after_read
    appending = asyncio.create_task(store.append(stream_id, b"stale", stale.lease))
    await paused.wait()

    await client.delete([meta_key])
    fresh = await store.acquire_lease(stream_id)
    assert fresh.lease is not None
    await store.append(stream_id, b"fresh", fresh.lease)
    await store.finalize(stream_id, "done", lease=fresh.lease)
    resume.set()

    with pytest.raises(ResumableStreamError, match="superseded") as exc:
        await appending
    assert exc.value.code == "missing"

    chunks = [
        entry.chunk async for entry in store.read(stream_id, "", asyncio.Event())
    ]
    assert chunks == [b"fresh"]


@pytest.mark.anyio
async def test_finalize_keeps_the_fence_of_a_reacquisition_on_the_same_store() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    other_store = RedisResumableStreamStore(client, key_prefix="test")
    stream_id = "finalize-race"
    meta_key = "test:{finalize-race}:meta"
    await store.acquire(stream_id)

    paused = asyncio.Event()
    resume = asyncio.Event()
    finalize_if_unchanged = client.finalize_if_unchanged

    async def finalize_then_pause(options: dict[str, Any]) -> bool:
        finalized = await finalize_if_unchanged(options)
        paused.set()
        await resume.wait()
        return finalized

    client.finalize_if_unchanged = finalize_then_pause
    finalizing = asyncio.create_task(store.finalize(stream_id, "done"))
    await paused.wait()
    client.finalize_if_unchanged = finalize_if_unchanged

    await client.delete([meta_key])
    assert await store.acquire(stream_id) == "producer"
    resume.set()
    await finalizing

    await client.delete([meta_key])
    assert await other_store.acquire(stream_id) == "producer"
    with pytest.raises(ResumableStreamError, match="superseded"):
        await store.append(stream_id, b"stale")


@pytest.mark.anyio
async def test_new_acquisition_preserves_legacy_data_without_replaying_it() -> None:
    client = FakeRedisLikeClient()
    legacy_key = "test:{reused}:data"
    client.streams[legacy_key] = [{"id": "1-0", "fields": {"c": b"legacy"}}]
    store = RedisResumableStreamStore(client, key_prefix="test")

    assert await store.acquire("reused") == "producer"
    await store.append("reused", b"fresh")
    await store.finalize("reused", "done")

    chunks = [
        entry.chunk async for entry in store.read("reused", "", asyncio.Event())
    ]
    assert chunks == [b"fresh"]
    assert client.streams[legacy_key] == [{"id": "1-0", "fields": {"c": b"legacy"}}]


@pytest.mark.anyio
async def test_legacy_metadata_and_data_remain_readable() -> None:
    client = FakeRedisLikeClient()
    client.values["test:{legacy}:meta"] = json.dumps(
        {"status": "streaming", "ttlSec": 60}
    )
    store = RedisResumableStreamStore(client, key_prefix="test")

    await store.append("legacy", b"legacy")
    await store.finalize("legacy", "done")

    chunks = [
        entry.chunk async for entry in store.read("legacy", "", asyncio.Event())
    ]
    assert chunks == [b"legacy"]


@pytest.mark.anyio
async def test_redis_adapter_uses_registered_finalize_script() -> None:
    class EvalClient:
        def __init__(self) -> None:
            self.calls: list[tuple[str, list[str], list[Any]]] = []

        def register_script(self, script: str) -> Callable[..., Awaitable[int]]:
            async def execute(*, keys: list[str], args: list[Any]) -> int:
                self.calls.append((script, keys, args))
                return 1

            return execute

    client = EvalClient()
    adapter = _RedisAsyncioAdapter(client)
    assert await adapter.finalize_if_unchanged(
        {
            "meta_key": "meta",
            "expected_meta": "old",
            "next_meta": "new",
            "data_key": "data:generation",
            "fields": {"fin": "done"},
            "ttl_sec": 60,
        }
    )
    assert len(client.calls) == 1
    _, keys, args = client.calls[0]
    assert keys == ["meta", "data:generation"]
    assert args == [
        "old",
        "new",
        "60",
        "fin",
        "done",
    ]


@pytest.mark.anyio
async def test_read_raises_stream_expired_when_metadata_disappears() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(
        client, key_prefix="test", poll_interval_ms=1
    )
    await store.acquire("expired")
    await store.append("expired", b"partial")
    meta_key = "test:{expired}:meta"
    generation = json.loads(client.values[meta_key])["generation"]
    data_key = f"test:{{expired}}:data:{generation}"

    iterator = store.read("expired", "", asyncio.Event()).__aiter__()
    first = await iterator.__anext__()
    assert first.chunk == b"partial"

    await client.delete([meta_key, data_key])
    with pytest.raises(RuntimeError, match="Stream expired"):
        await iterator.__anext__()


@pytest.mark.anyio
async def test_delete_ends_in_flight_read_cleanly() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(
        client, key_prefix="test", poll_interval_ms=1
    )
    await store.acquire("deleted")
    await store.append("deleted", b"partial")

    iterator = store.read("deleted", "", asyncio.Event()).__aiter__()
    first = await iterator.__anext__()
    assert first.chunk == b"partial"

    await store.delete("deleted")
    with pytest.raises(StopAsyncIteration):
        await iterator.__anext__()
    assert await store.status("deleted") == "missing"


@pytest.mark.anyio
async def test_unfenced_delete_ends_in_flight_read_cleanly() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(
        LegacyFakeRedisLikeClient(client),
        key_prefix="test",
        poll_interval_ms=1,
    )
    await store.acquire("unfenced-deleted")
    await store.append("unfenced-deleted", b"partial")

    iterator = store.read("unfenced-deleted", "", asyncio.Event()).__aiter__()
    first = await iterator.__anext__()
    assert first.chunk == b"partial"

    await store.delete("unfenced-deleted")
    with pytest.raises(StopAsyncIteration):
        await iterator.__anext__()


@pytest.mark.anyio
async def test_delete_then_reacquire_ends_old_reader_cleanly() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(
        client, key_prefix="test", poll_interval_ms=1
    )
    await store.acquire("reacquired")
    await store.append("reacquired", b"partial")

    iterator = store.read("reacquired", "", asyncio.Event()).__aiter__()
    first = await iterator.__anext__()
    assert first.chunk == b"partial"

    await store.delete("reacquired")
    assert await store.acquire("reacquired") == "producer"
    with pytest.raises(StopAsyncIteration):
        await iterator.__anext__()


@pytest.mark.anyio
async def test_abort_during_delete_marker_lookup() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    await store.acquire("cancel")
    await store.append("cancel", b"partial")
    signal = asyncio.Event()
    reader = store.read("cancel", "", signal).__aiter__()
    await anext(reader)
    await client.delete(["test:{cancel}:meta"])

    async def cancel() -> None:
        signal.set()

    async def on_meta() -> None:
        client.on_next_get = cancel

    client.on_next_get = on_meta
    with pytest.raises(StopAsyncIteration):
        await anext(reader)


@pytest.mark.anyio
async def test_custom_fenced_delete_retains_marker_for_stream_ttl() -> None:
    client = FakeRedisLikeClient()
    store = RedisResumableStreamStore(client, key_prefix="test")
    await store.acquire("short", ttl_ms=1500)
    generation = json.loads(client.values["test:{short}:meta"])["generation"]
    await store.append("short", b"partial")
    reader = store.read("short", "", asyncio.Event()).__aiter__()
    await anext(reader)
    await store.delete("short")
    assert client.ttls[f"test:{{short}}:deleted:{generation}"] == 2
    with pytest.raises(StopAsyncIteration):
        await anext(reader)
