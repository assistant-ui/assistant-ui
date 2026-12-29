import asyncio
import threading
from collections.abc import Callable
from typing import Any

import pytest

from assistant_stream import create_run
from assistant_stream import state as state_module
from assistant_stream.create_run import RunController
from assistant_stream.state import Flusher, deep_apply


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


def pause_first_call(
    monkeypatch: pytest.MonkeyPatch, name: str
) -> tuple[threading.Event, threading.Event]:
    original = getattr(state_module, name)
    paused, other_done = threading.Event(), threading.Event()

    def wrapper(*args: Any) -> Any:
        if not paused.is_set():
            paused.set()
            # Times out once the second writer has to wait for this one.
            other_done.wait(timeout=0.3)
        return original(*args)

    monkeypatch.setattr(state_module, name, wrapper)
    return paused, other_done


async def run_two_writers(
    monkeypatch: pytest.MonkeyPatch,
    pause_in: str,
    initial: Any,
    first: Callable[[Any], None],
    second: Callable[[Any], None],
) -> tuple[Any, Any]:
    server: dict[str, Any] = {}

    async def callback(controller: RunController) -> None:
        state = controller.state
        paused, other_done = pause_first_call(monkeypatch, pause_in)

        def second_writer() -> None:
            assert paused.wait(timeout=5)
            second(state)
            other_done.set()

        await asyncio.gather(
            asyncio.to_thread(first, state), asyncio.to_thread(second_writer)
        )
        server["state"] = state._get_value()

    client = initial
    async for chunk in create_run(callback, state=initial):
        assert chunk.type == "update-state"
        for op in chunk.operations:
            client = deep_apply(client, op["path"], op)
    return server["state"], client


@pytest.mark.anyio
async def test_worker_threads_do_not_overwrite_each_others_state(monkeypatch):
    server, client = await run_two_writers(
        monkeypatch,
        "deep_apply",
        {"search": None, "weather": None},
        lambda state: state.__setitem__("search", "done"),
        lambda state: state.__setitem__("weather", "done"),
    )

    assert server == {"search": "done", "weather": "done"}
    assert client == server


@pytest.mark.anyio
@pytest.mark.parametrize("pause_in", ["_detach_operation", "deep_apply"])
@pytest.mark.parametrize(
    "add",
    [
        lambda items, item: items.append(item),
        lambda items, item: items.extend([item]),
    ],
    ids=["append", "extend"],
)
async def test_worker_threads_add_to_the_same_list(monkeypatch, add, pause_in):
    server, client = await run_two_writers(
        monkeypatch,
        pause_in,
        {"items": []},
        lambda state: add(state["items"], "a"),
        lambda state: add(state["items"], "b"),
    )

    assert sorted(server["items"]) == ["a", "b"]
    assert client == server


def test_flushes_from_two_threads_emit_in_write_order() -> None:
    emitted: list[str] = []
    emitting, second_done = threading.Event(), threading.Event()

    def emit(operations: list[Any]) -> None:
        if not emitting.is_set():
            emitting.set()
            second_done.wait(timeout=0.3)
        emitted.extend(op["value"] for op in operations)

    flusher = Flusher(emit)

    def write(value: str) -> None:
        flusher.add([{"type": "set", "path": ["status"], "value": value}])
        flusher.flush()

    first = threading.Thread(target=write, args=("old",))
    first.start()
    assert emitting.wait(timeout=5)
    write("new")
    second_done.set()
    first.join(timeout=5)

    assert emitted == ["old", "new"]


@pytest.mark.anyio
async def test_extend_does_not_write_into_a_replacement_dict():
    async def callback(controller: RunController) -> None:
        state = controller.state

        def items():
            state["items"] = {"1": "keep"}
            yield "new"

        with pytest.raises(TypeError):
            state["items"].extend(items())
        assert state._get_value() == {"items": {"1": "keep"}}

    async for _ in create_run(callback, state={"items": ["old"]}):
        pass


@pytest.mark.anyio
async def test_setdefault_does_not_write_into_a_replacement_list(monkeypatch):
    errors: list[Exception] = []

    def set_default(state: Any) -> None:
        try:
            state["items"].setdefault("0", "fallback")
        except TypeError as error:
            errors.append(error)

    proxy = state_module.StateProxy
    original = proxy._resolve_key
    paused, other_done = threading.Event(), threading.Event()

    def resolve(self: Any, value: Any, key: Any, **kwargs: Any) -> Any:
        if key == "0" and not paused.is_set():
            paused.set()
            other_done.wait(timeout=0.3)
        return original(self, value, key, **kwargs)

    async def callback(controller: RunController) -> None:
        state = controller.state
        monkeypatch.setattr(proxy, "_resolve_key", resolve)

        def replace() -> None:
            assert paused.wait(timeout=5)
            state["items"] = ["keep"]
            other_done.set()

        await asyncio.gather(
            asyncio.to_thread(set_default, state), asyncio.to_thread(replace)
        )
        assert state._get_value() == {"items": ["keep"]}

    async for _ in create_run(callback, state={"items": {"0": "old"}}):
        pass


@pytest.mark.anyio
async def test_clear_keeps_the_type_of_a_replacement(monkeypatch):
    proxy = state_module.StateProxy
    original = proxy._get_value
    paused, other_done = threading.Event(), threading.Event()

    def get_value(self: Any) -> Any:
        value = original(self)
        if self._path == ["items"] and not paused.is_set():
            paused.set()
            # Times out once the second writer has to wait for this one.
            other_done.wait(timeout=0.3)
        return value

    async def callback(controller: RunController) -> None:
        state = controller.state
        items = state["items"]
        monkeypatch.setattr(proxy, "_get_value", get_value)

        def replace() -> None:
            assert paused.wait(timeout=5)
            state["items"] = {"1": "new"}
            other_done.set()

        await asyncio.gather(
            asyncio.to_thread(items.clear), asyncio.to_thread(replace)
        )
        # Either order is fine, but a list must not replace the dict.
        assert isinstance(state._get_value()["items"], dict)

    async for _ in create_run(callback, state={"items": ["old"]}):
        pass
