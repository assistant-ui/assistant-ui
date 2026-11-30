"""Thread records for durable AG-UI threads, and the stores that keep them."""

from __future__ import annotations

import asyncio
import json
import re
import sqlite3
import time
from collections.abc import Callable
from dataclasses import asdict, dataclass, field, fields, replace
from pathlib import Path
from typing import Any, Protocol

DEFAULT_TABLE = "aui_threads"


@dataclass
class ThreadRecord:
    """Everything a client needs to restore a thread, written in one piece.

    While `running` is true, `messages` holds only the run's input. The run's
    output reaches the client once, from the stream named by `stream_id`.
    `cancel_requested` is set by `CancellableThreadStore.request_cancel` so the worker
    that owns the run can stop it.
    """

    messages: list[dict[str, Any]] = field(default_factory=list)
    stream_id: str | None = None
    run_id: str | None = None
    running: bool = False
    owner: str | None = None
    updated_at: float = field(default_factory=time.time)
    cancel_requested: bool = False

    def to_json(self) -> str:
        return json.dumps(asdict(self))

    @classmethod
    def from_json(cls, raw: str | bytes) -> ThreadRecord:
        data = json.loads(raw)
        names = {f.name for f in fields(cls)}
        return cls(**{key: value for key, value in data.items() if key in names})


class ThreadStore(Protocol):
    """Where thread records live. Implement it to use your own database.

    `put_if_current` writes the record only if the stored record has the same
    `stream_id`, atomically, and reports whether it wrote. `put_if_stream` writes
    the record only if the stored `stream_id` matches `expected`, atomically,
    and reports whether it wrote, with None matching a missing record or an
    unset `stream_id`.
    `list` returns the owner's threads, most recently updated first; an owner
    of None means threads written without an owner.
    Stores that also implement `CancellableThreadStore` let a cancel reach a
    run on another worker, and stores that implement `ClaimingThreadStore`
    let a run that dies after claiming a thread give it back exactly.
    """

    async def get(self, thread_id: str) -> ThreadRecord | None: ...

    async def put(self, thread_id: str, record: ThreadRecord) -> None: ...

    async def put_if_current(self, thread_id: str, record: ThreadRecord) -> bool: ...

    async def put_if_stream(
        self, thread_id: str, record: ThreadRecord, *, expected: str | None
    ) -> bool: ...

    async def list(
        self, *, owner: str | None = None, limit: int = 100
    ) -> list[tuple[str, ThreadRecord]]: ...



class CancellableThreadStore(ThreadStore, Protocol):
    """A `ThreadStore` that can carry a cancel request to another worker.

    `request_cancel` atomically sets `cancel_requested` on the stored record
    only while it is running with the given `stream_id`, and reports whether
    it did. `run_state` returns the stored record's `(stream_id,
    cancel_requested)`, or None when there is none; the worker running a run
    polls it, so it should read only those two fields. All built-in stores
    implement it. Without it, a cancel reaches only the worker that received it.
    """

    async def request_cancel(self, thread_id: str, stream_id: str) -> bool: ...

    async def run_state(self, thread_id: str) -> tuple[str | None, bool] | None: ...


class ClaimingThreadStore(ThreadStore, Protocol):
    """A `ThreadStore` that reports the record a conditional write replaced.

    `claim` writes like `put_if_stream` and returns `(written, previous)`,
    where `previous` is the record stored when it checked `expected`, or None
    when there was none. The check and the write are one atomic step, so
    `previous` is exactly what the write replaced. All built-in stores
    implement it. Without it, a run that dies after claiming a thread gives
    it back from an earlier read.
    """

    async def claim(
        self, thread_id: str, record: ThreadRecord, *, expected: str | None
    ) -> tuple[bool, ThreadRecord | None]: ...


_Matches = Callable[[ThreadRecord | None], bool]


class _ThreadClaims(ClaimingThreadStore):
    async def _claim(
        self, thread_id: str, record: ThreadRecord, matches: _Matches
    ) -> tuple[bool, ThreadRecord | None]:
        raise NotImplementedError

    async def claim(
        self, thread_id: str, record: ThreadRecord, *, expected: str | None
    ) -> tuple[bool, ThreadRecord | None]:
        return await self._claim(
            thread_id, record,
            lambda current: (current.stream_id if current is not None else None) == expected,
        )

    async def prepare_claim(
        self, thread_id: str, record: ThreadRecord, *, previous: ThreadRecord | None
    ) -> tuple[bool, ThreadRecord | None]:
        if previous is not None and record.running:
            current = await self.get(thread_id)
            matches = (
                current is not None
                and current.stream_id == previous.stream_id
                and current.owner == record.owner
            )
            return matches, current
        return await self._claim(thread_id, record, lambda current: current == previous)


class InMemoryThreadStore(_ThreadClaims):
    """Keeps threads in this process. For development and tests."""

    def __init__(self) -> None:
        self._records: dict[str, ThreadRecord] = {}

    async def get(self, thread_id: str) -> ThreadRecord | None:
        return self._records.get(thread_id)

    async def put(self, thread_id: str, record: ThreadRecord) -> None:
        self._records[thread_id] = record

    async def put_if_current(self, thread_id: str, record: ThreadRecord) -> bool:
        current = self._records.get(thread_id)
        if current is None or current.stream_id != record.stream_id:
            return False
        self._records[thread_id] = record
        return True

    async def put_if_stream(
        self, thread_id: str, record: ThreadRecord, *, expected: str | None
    ) -> bool:
        return (await self.claim(thread_id, record, expected=expected))[0]

    async def _claim(
        self, thread_id: str, record: ThreadRecord, matches: _Matches
    ) -> tuple[bool, ThreadRecord | None]:
        current = self._records.get(thread_id)
        if not matches(current):
            return False, current
        self._records[thread_id] = record
        return True, current

    async def request_cancel(self, thread_id: str, stream_id: str) -> bool:
        current = self._records.get(thread_id)
        if current is None or not current.running or current.stream_id != stream_id:
            return False
        self._records[thread_id] = replace(current, cancel_requested=True)
        return True

    async def run_state(self, thread_id: str) -> tuple[str | None, bool] | None:
        current = self._records.get(thread_id)
        if current is None:
            return None
        return current.stream_id, current.cancel_requested

    async def list(
        self, *, owner: str | None = None, limit: int = 100
    ) -> list[tuple[str, ThreadRecord]]:
        _check_limit(limit)
        items = [item for item in self._records.items() if item[1].owner == owner]
        items.sort(key=lambda item: item[1].updated_at, reverse=True)
        return items[:limit]


def _table_name(table: str) -> str:
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", table):
        raise ValueError(f"invalid table name: {table!r}")
    return table


def _check_limit(limit: int) -> None:
    if limit < 0:
        raise ValueError(f"limit must not be negative: {limit}")


class SqliteThreadStore(_ThreadClaims):
    """One row per thread in a SQLite file. For a single server."""

    def __init__(self, path: str | Path, *, table: str = DEFAULT_TABLE) -> None:
        self._path = str(path)
        if self._path == ":memory:" or self._path.startswith("file::memory:"):
            # Every operation opens its own connection, so an in-memory
            # database would be gone after this constructor.
            raise ValueError(
                "use InMemoryThreadStore instead of an in-memory SQLite db"
            )
        name = _table_name(table)
        self._table = f'"{name}"'
        with self._connect() as db:
            db.execute(
                f"CREATE TABLE IF NOT EXISTS {self._table} ("
                " id TEXT PRIMARY KEY, owner TEXT, record TEXT NOT NULL,"
                " updated_at REAL NOT NULL)"
            )
            db.execute(
                f'CREATE INDEX IF NOT EXISTS "{name}_owner_updated"'
                f" ON {self._table} (owner, updated_at DESC)"
            )

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self._path)

    def _get(self, thread_id: str) -> ThreadRecord | None:
        with self._connect() as db:
            row = db.execute(
                f"SELECT record FROM {self._table} WHERE id = ?", (thread_id,)
            ).fetchone()
        return None if row is None else ThreadRecord.from_json(row[0])

    def _put(self, thread_id: str, record: ThreadRecord) -> None:
        with self._connect() as db:
            db.execute(
                f"INSERT INTO {self._table} (id, owner, record, updated_at)"
                " VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET"
                " owner = excluded.owner, record = excluded.record,"
                " updated_at = excluded.updated_at",
                (thread_id, record.owner, record.to_json(), record.updated_at),
            )

    def _put_if_current(self, thread_id: str, record: ThreadRecord) -> bool:
        with self._connect() as db:
            cursor = db.execute(
                f"UPDATE {self._table} SET owner = ?, record = ?, updated_at = ?"
                " WHERE id = ? AND json_extract(record, '$.stream_id') IS ?",
                (
                    record.owner,
                    record.to_json(),
                    record.updated_at,
                    thread_id,
                    record.stream_id,
                ),
            )
            return cursor.rowcount == 1

    def _request_cancel(self, thread_id: str, stream_id: str) -> bool:
        with self._connect() as db:
            cursor = db.execute(
                f"UPDATE {self._table}"
                " SET record = json_set(record, '$.cancel_requested', json('true'))"
                " WHERE id = ? AND json_extract(record, '$.stream_id') IS ?"
                " AND json_extract(record, '$.running') = 1",
                (thread_id, stream_id),
            )
            return cursor.rowcount == 1

    def _run_state(self, thread_id: str) -> tuple[str | None, bool] | None:
        with self._connect() as db:
            row = db.execute(
                f"SELECT json_extract(record, '$.stream_id'),"
                f" json_extract(record, '$.cancel_requested') FROM {self._table}"
                " WHERE id = ?",
                (thread_id,),
            ).fetchone()
        return None if row is None else (row[0], bool(row[1]))

    def _list(self, owner: str | None, limit: int) -> list[tuple[str, ThreadRecord]]:
        with self._connect() as db:
            rows = db.execute(
                f"SELECT id, record FROM {self._table} WHERE owner IS ?"
                " ORDER BY updated_at DESC LIMIT ?",
                (owner, limit),
            ).fetchall()
        return [(row[0], ThreadRecord.from_json(row[1])) for row in rows]

    def _write_if_stream(
        self,
        db: sqlite3.Connection,
        thread_id: str,
        record: ThreadRecord,
        expected: str | None,
    ) -> bool:
        if expected is None:
            cursor = db.execute(
                f"INSERT INTO {self._table} (id, owner, record, updated_at)"
                " VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET"
                " owner = excluded.owner, record = excluded.record,"
                " updated_at = excluded.updated_at"
                " WHERE json_extract(record, '$.stream_id') IS NULL",
                (thread_id, record.owner, record.to_json(), record.updated_at),
            )
        else:
            cursor = db.execute(
                f"UPDATE {self._table} SET owner = ?, record = ?, updated_at = ?"
                " WHERE id = ? AND json_extract(record, '$.stream_id') IS ?",
                (
                    record.owner,
                    record.to_json(),
                    record.updated_at,
                    thread_id,
                    expected,
                ),
            )
        return cursor.rowcount == 1

    def _put_if_stream(
        self, thread_id: str, record: ThreadRecord, expected: str | None
    ) -> bool:
        with self._connect() as db:
            return self._write_if_stream(db, thread_id, record, expected)

    def _claim_sync(
        self, thread_id: str, record: ThreadRecord, matches: _Matches
    ) -> tuple[bool, ThreadRecord | None]:
        with self._connect() as db:
            # Takes the write lock before the read, so no writer lands between.
            db.execute("BEGIN IMMEDIATE")
            row = db.execute(
                f"SELECT record FROM {self._table} WHERE id = ?", (thread_id,)
            ).fetchone()
            current = None if row is None else ThreadRecord.from_json(row[0])
            if not matches(current):
                return False, current
            expected = current.stream_id if current is not None else None
            return self._write_if_stream(db, thread_id, record, expected), current

    async def get(self, thread_id: str) -> ThreadRecord | None:
        return await asyncio.to_thread(self._get, thread_id)

    async def put(self, thread_id: str, record: ThreadRecord) -> None:
        await asyncio.to_thread(self._put, thread_id, record)

    async def put_if_current(self, thread_id: str, record: ThreadRecord) -> bool:
        return await asyncio.to_thread(self._put_if_current, thread_id, record)

    async def put_if_stream(
        self, thread_id: str, record: ThreadRecord, *, expected: str | None
    ) -> bool:
        return await asyncio.to_thread(self._put_if_stream, thread_id, record, expected)

    async def _claim(
        self, thread_id: str, record: ThreadRecord, matches: _Matches
    ) -> tuple[bool, ThreadRecord | None]:
        return await asyncio.to_thread(self._claim_sync, thread_id, record, matches)

    async def request_cancel(self, thread_id: str, stream_id: str) -> bool:
        return await asyncio.to_thread(self._request_cancel, thread_id, stream_id)

    async def run_state(self, thread_id: str) -> tuple[str | None, bool] | None:
        return await asyncio.to_thread(self._run_state, thread_id)

    async def list(
        self, *, owner: str | None = None, limit: int = 100
    ) -> list[tuple[str, ThreadRecord]]:
        _check_limit(limit)
        return await asyncio.to_thread(self._list, owner, limit)


class PostgresThreadStore(_ThreadClaims):
    """One JSONB row per thread, through a psycopg 3 `AsyncConnectionPool`.

    Needs `pip install "assistant-stream[postgres]"`. Use `connect(dsn)` to
    open a pool and create the table, or pass your own pool and call `setup()`.
    """

    def __init__(self, pool: Any, *, table: str = DEFAULT_TABLE) -> None:
        self._pool = pool
        self._name = _table_name(table)
        self._table = f'"{self._name}"'
        self._owns_pool = False

    @classmethod
    async def connect(
        cls, dsn: str, *, table: str = DEFAULT_TABLE
    ) -> PostgresThreadStore:
        from psycopg_pool import AsyncConnectionPool

        pool = AsyncConnectionPool(dsn, open=False)
        await pool.open()
        try:
            store = cls(pool, table=table)
            await store.setup()
        except BaseException:
            await pool.close()
            raise
        store._owns_pool = True
        return store

    async def setup(self) -> None:
        """Create the table and index if they do not exist."""
        async with self._pool.connection() as db:
            await db.execute(
                f"CREATE TABLE IF NOT EXISTS {self._table} ("
                " id TEXT PRIMARY KEY, owner TEXT, record JSONB NOT NULL,"
                " updated_at DOUBLE PRECISION NOT NULL)"
            )
            await db.execute(
                f'CREATE INDEX IF NOT EXISTS "{self._name}_owner_updated"'
                f" ON {self._table} (owner, updated_at DESC)"
            )

    async def close(self) -> None:
        """Close the pool if `connect()` opened it."""
        if self._owns_pool:
            await self._pool.close()

    async def get(self, thread_id: str) -> ThreadRecord | None:
        async with self._pool.connection() as db:
            cursor = await db.execute(
                f"SELECT record::text FROM {self._table} WHERE id = %s", (thread_id,)
            )
            row = await cursor.fetchone()
        return None if row is None else ThreadRecord.from_json(row[0])

    async def put(self, thread_id: str, record: ThreadRecord) -> None:
        async with self._pool.connection() as db:
            await db.execute(
                f"INSERT INTO {self._table} (id, owner, record, updated_at)"
                " VALUES (%s, %s, %s::jsonb, %s) ON CONFLICT (id) DO UPDATE SET"
                " owner = excluded.owner, record = excluded.record,"
                " updated_at = excluded.updated_at",
                (thread_id, record.owner, record.to_json(), record.updated_at),
            )

    async def put_if_current(self, thread_id: str, record: ThreadRecord) -> bool:
        async with self._pool.connection() as db:
            cursor = await db.execute(
                f"UPDATE {self._table} SET owner = %s, record = %s::jsonb,"
                " updated_at = %s WHERE id = %s"
                " AND record->>'stream_id' IS NOT DISTINCT FROM %s::text",
                (
                    record.owner,
                    record.to_json(),
                    record.updated_at,
                    thread_id,
                    record.stream_id,
                ),
            )
            return cursor.rowcount == 1

    async def _write_if_stream(
        self, db: Any, thread_id: str, record: ThreadRecord, expected: str | None
    ) -> bool:
        if expected is None:
            cursor = await db.execute(
                f"INSERT INTO {self._table} (id, owner, record, updated_at)"
                " VALUES (%s, %s, %s::jsonb, %s) ON CONFLICT (id) DO UPDATE SET"
                " owner = excluded.owner, record = excluded.record,"
                " updated_at = excluded.updated_at"
                f" WHERE {self._table}.record->>'stream_id' IS NULL",
                (thread_id, record.owner, record.to_json(), record.updated_at),
            )
        else:
            cursor = await db.execute(
                f"UPDATE {self._table} SET owner = %s, record = %s::jsonb,"
                " updated_at = %s WHERE id = %s"
                " AND record->>'stream_id' IS NOT DISTINCT FROM %s::text",
                (
                    record.owner,
                    record.to_json(),
                    record.updated_at,
                    thread_id,
                    expected,
                ),
            )
        return cursor.rowcount == 1

    async def _locked_record(self, db: Any, thread_id: str) -> ThreadRecord | None:
        cursor = await db.execute(
            f"SELECT record::text FROM {self._table} WHERE id = %s FOR UPDATE",
            (thread_id,),
        )
        row = await cursor.fetchone()
        return None if row is None else ThreadRecord.from_json(row[0])

    async def put_if_stream(
        self, thread_id: str, record: ThreadRecord, *, expected: str | None
    ) -> bool:
        async with self._pool.connection() as db:
            return await self._write_if_stream(db, thread_id, record, expected)

    async def _claim(
        self, thread_id: str, record: ThreadRecord, matches: _Matches
    ) -> tuple[bool, ThreadRecord | None]:
        async with self._pool.connection() as db, db.transaction():
            current = await self._locked_record(db, thread_id)
            if not matches(current):
                return False, current
            if current is not None:
                return (
                    await self._write_if_stream(db, thread_id, record, current.stream_id),
                    current,
                )
            cursor = await db.execute(
                f"INSERT INTO {self._table} (id, owner, record, updated_at)"
                " VALUES (%s, %s, %s::jsonb, %s) ON CONFLICT (id) DO NOTHING",
                (thread_id, record.owner, record.to_json(), record.updated_at),
            )
            if cursor.rowcount == 1:
                return True, None
            return False, await self._locked_record(db, thread_id)

    async def request_cancel(self, thread_id: str, stream_id: str) -> bool:
        async with self._pool.connection() as db:
            cursor = await db.execute(
                f"UPDATE {self._table}"
                " SET record = jsonb_set(record, '{cancel_requested}', 'true'::jsonb)"
                " WHERE id = %s AND record->>'stream_id' = %s"
                " AND record->'running' = 'true'::jsonb",
                (thread_id, stream_id),
            )
            return cursor.rowcount == 1

    async def run_state(self, thread_id: str) -> tuple[str | None, bool] | None:
        async with self._pool.connection() as db:
            cursor = await db.execute(
                f"SELECT record->>'stream_id',"
                f" coalesce((record->>'cancel_requested')::boolean, false)"
                f" FROM {self._table} WHERE id = %s",
                (thread_id,),
            )
            row = await cursor.fetchone()
        return None if row is None else (row[0], bool(row[1]))

    async def list(
        self, *, owner: str | None = None, limit: int = 100
    ) -> list[tuple[str, ThreadRecord]]:
        _check_limit(limit)
        async with self._pool.connection() as db:
            cursor = await db.execute(
                f"SELECT id, record::text FROM {self._table}"
                " WHERE owner IS NOT DISTINCT FROM %s::text"
                " ORDER BY updated_at DESC LIMIT %s",
                (owner, limit),
            )
            rows = await cursor.fetchall()
        return [(row[0], ThreadRecord.from_json(row[1])) for row in rows]
