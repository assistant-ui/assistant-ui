from typing import Any
from uuid import UUID

import pytest

from assistant_stream.state import (
    Flusher,
    AssistantState,
    StateDraft,
    StateOperation,
    StateProxy,
    deep_apply,
    lookup_state,
)


def test_deep_apply_set_root() -> None:
    op = {"type": "set", "path": [], "value": {"a": 1}}
    assert deep_apply({"old": True}, op["path"], op) == {"a": 1}


def test_deep_apply_set_nested_copies_containers() -> None:
    state = {"user": {"name": "John"}, "other": {"kept": True}}
    op = {"type": "set", "path": ["user", "name"], "value": "Bob"}
    result = deep_apply(state, op["path"], op)

    assert result == {"user": {"name": "Bob"}, "other": {"kept": True}}
    assert state == {"user": {"name": "John"}, "other": {"kept": True}}
    assert result["other"] is state["other"]


def test_deep_apply_creates_missing_dict_entries() -> None:
    op = {"type": "set", "path": ["a", "b"], "value": 1}
    assert deep_apply({}, op["path"], op) == {"a": {"b": 1}}


def test_deep_apply_list_index_updates_element() -> None:
    op = {"type": "set", "path": ["items", "1"], "value": "b2"}
    state = {"items": ["a", "b", "c"]}
    assert deep_apply(state, op["path"], op) == {"items": ["a", "b2", "c"]}
    assert state["items"] == ["a", "b", "c"]


def test_deep_apply_list_index_equal_to_length_appends() -> None:
    op = {"type": "set", "path": ["items", "2"], "value": "c"}
    assert deep_apply({"items": ["a", "b"]}, op["path"], op) == {
        "items": ["a", "b", "c"]
    }


def test_deep_apply_list_index_beyond_length_raises() -> None:
    op = {"type": "set", "path": ["items", "3"], "value": "x"}
    with pytest.raises(KeyError):
        deep_apply({"items": ["a", "b"]}, op["path"], op)


def test_deep_apply_list_non_numeric_key_raises() -> None:
    op = {"type": "set", "path": ["items", "x"], "value": 1}
    with pytest.raises(KeyError):
        deep_apply({"items": []}, op["path"], op)


def test_deep_apply_append_text_concatenates() -> None:
    op = {"type": "append-text", "path": ["text"], "value": "lo"}
    assert deep_apply({"text": "Hel"}, op["path"], op) == {"text": "Hello"}


def test_deep_apply_append_text_to_missing_value_sets() -> None:
    op = {"type": "append-text", "path": ["text"], "value": "Hi"}
    assert deep_apply({}, op["path"], op) == {"text": "Hi"}


def test_deep_apply_append_text_to_non_string_raises() -> None:
    op = {"type": "append-text", "path": ["text"], "value": "Hi"}
    with pytest.raises(TypeError):
        deep_apply({"text": 42}, op["path"], op)


def test_lookup_state_resolves_nested_paths() -> None:
    state = {"messages": [{"text": "hi"}]}
    assert lookup_state(state, []) is state
    assert lookup_state(state, ["messages", "0", "text"]) == "hi"


def test_lookup_state_raises_for_invalid_paths() -> None:
    state = {"messages": [{"text": "hi"}]}
    with pytest.raises(KeyError):
        lookup_state(state, ["missing"])
    with pytest.raises(KeyError):
        lookup_state(state, ["messages", "5"])
    with pytest.raises(KeyError):
        lookup_state(None, ["anything"])


def test_state_apply_updates_state() -> None:
    state = AssistantState({"count": 0})
    state.apply([{"type": "set", "path": ["count"], "value": 1}])
    assert state.state == {"count": 1}


def test_initial_state_is_detached() -> None:
    initial = {"cfg": {}}
    state = AssistantState(initial)

    initial["cfg"]["theme"] = "dark"

    assert state.state == {"cfg": {}}
    assert state.state is not initial
    assert state.state["cfg"] is not initial["cfg"]


def test_draft_writes_apply_and_forward_ops() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({"user": {"name": "John"}})
    draft = state.draft(ops.extend)

    draft["user"]["name"] = "Bob"

    assert state.state == {"user": {"name": "Bob"}}
    assert ops == [{"type": "set", "path": ["user", "name"], "value": "Bob"}]


def test_draft_assignment_detaches_dict_value() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({})
    draft = state.draft(ops.extend)
    cfg = {"nested": {"enabled": False}}

    draft["cfg"] = cfg
    operation = ops[0]
    ops.clear()
    cfg["theme"] = "dark"
    cfg["nested"]["enabled"] = True

    assert ops == []
    assert state.state == {"cfg": {"nested": {"enabled": False}}}
    assert operation["value"] == {"nested": {"enabled": False}}
    assert state.state["cfg"] is not cfg
    assert operation["value"] is not cfg


def test_draft_assignment_detaches_list_value() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({})
    draft = state.draft(ops.extend)
    items = [{"name": "first"}]

    draft["items"] = items
    operation = ops[0]
    ops.clear()
    items.append({"name": "second"})
    items[0]["name"] = "changed"

    assert ops == []
    assert state.state == {"items": [{"name": "first"}]}
    assert operation["value"] == [{"name": "first"}]
    assert state.state["items"] is not items
    assert operation["value"] is not items


def test_draft_assignment_detaches_tuple_value_as_list() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({})
    draft = state.draft(ops.extend)
    inner = {"a": 1}

    draft["value"] = (inner,)
    operation = ops[0]
    ops.clear()
    inner["a"] = 2

    assert ops == []
    assert state.state == {"value": [{"a": 1}]}
    assert operation["value"] == [{"a": 1}]
    assert state.state["value"][0] is not inner


def test_draft_reads_through_live_state() -> None:
    state = AssistantState({"user": {"name": "John"}})
    draft = state.draft(lambda _ops: None)
    user = draft["user"]

    state.apply([{"type": "set", "path": ["user", "name"], "value": "Jane"}])

    assert user["name"] == "Jane"


def test_draft_string_extension_infers_append_text() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({"messages": [{"text": ""}]})
    draft = state.draft(ops.extend)

    draft["messages"][0]["text"] = "Hel"
    draft["messages"][0]["text"] = "Hello"
    draft["messages"][0]["text"] += "!"

    assert ops == [
        {"type": "set", "path": ["messages", "0", "text"], "value": "Hel"},
        {"type": "append-text", "path": ["messages", "0", "text"], "value": "lo"},
        {"type": "append-text", "path": ["messages", "0", "text"], "value": "!"},
    ]
    assert state.state["messages"][0]["text"] == "Hello!"


def test_draft_string_non_extension_emits_set() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({"text": "hello"})
    draft = state.draft(ops.extend)

    draft["text"] = "goodbye"

    assert ops == [{"type": "set", "path": ["text"], "value": "goodbye"}]


def test_draft_list_append_emits_index_set() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({"items": ["a"]})
    draft = state.draft(ops.extend)

    draft["items"].append("b")

    assert ops == [{"type": "set", "path": ["items", "1"], "value": "b"}]
    assert state.state["items"] == ["a", "b"]


@pytest.mark.parametrize("key", ["items", 7])
def test_draft_setdefault_container_emits_later_writes(key: str | int) -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({})
    draft = state.draft(ops.extend)
    items = draft.setdefault(key, [])
    ops.clear()

    items.append("x")

    assert ops == [{"type": "set", "path": [str(key), "0"], "value": "x"}]
    assert state.state == {str(key): ["x"]}


def test_draft_setdefault_preserves_existing_normalized_key() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({"tasks": {"7": ["kept"]}})
    draft = state.draft(ops.extend)

    items = draft["tasks"].setdefault(7, ["replacement"])

    assert items == ["kept"]
    assert ops == []
    items.append("next")
    assert state.state == {"tasks": {"7": ["kept", "next"]}}
    assert ops == [{"type": "set", "path": ["tasks", "7", "1"], "value": "next"}]


@pytest.mark.parametrize(
    "key, wire_key", [(7, "7"), (True, "true"), (False, "false"), (None, "null"), (1.5, "1.5")]
)
def test_initial_state_with_non_string_keys_resolves_by_key(key: Any, wire_key: str) -> None:
    state = AssistantState({"votes": {key: "up"}})
    draft = state.draft(lambda _: None)

    assert state.state == {"votes": {wire_key: "up"}}
    assert draft["votes"][key] == "up"
    assert draft["votes"].get(key) == "up"
    assert key in draft["votes"]
    keys = draft["votes"].keys()
    assert wire_key in keys
    assert key not in keys


@pytest.mark.parametrize("key, wire_key", [(7, "7"), (True, "true"), (None, "null")])
def test_colliding_keys_are_rejected_before_mutation(key: Any, wire_key: str) -> None:
    invalid = [{"votes": {wire_key: "kept", key: "conflict"}}]
    with pytest.raises(ValueError, match="Duplicate state key"):
        AssistantState(invalid)

    ops: list[dict[str, Any]] = []
    state = AssistantState({"count": 1})
    draft = state.draft(ops.extend)
    with pytest.raises(ValueError, match="Duplicate state key"):
        draft["batch"] = invalid
    with pytest.raises(ValueError, match="Duplicate state key"):
        state.apply([
            {"type": "set", "path": ["count"], "value": 2},
            {"type": "set", "path": ["batch"], "value": invalid},
        ])
    assert state.state == {"count": 1}
    assert ops == []


def test_draft_resolves_uuid_keys_by_their_string_representation() -> None:
    run_id = UUID(int=1)
    state = AssistantState({"runs": {}})
    ops: list[dict[str, Any]] = []
    runs = state.draft(ops.extend)["runs"]
    runs[run_id] = "ready"
    assert run_id in runs
    assert runs.get(run_id) == runs[str(run_id)] == "ready"
    assert ops == [{"type": "set", "path": ["runs", str(run_id)], "value": "ready"}]


def test_apply_normalizes_nested_keys_for_subsequent_draft_writes() -> None:
    state = AssistantState()
    state.apply([{"type": "set", "path": [], "value": {"votes": {7: "up"}}}])
    draft = state.draft(lambda _: None)
    assert draft["votes"][7] == "up"
    draft["votes"][7] = "down"
    assert state.state == {"votes": {"7": "down"}}


def test_draft_overwrites_int_key_of_assigned_dict() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({})
    draft = state.draft(ops.extend)

    draft["votes"] = {7: "up"}
    draft["votes"][7] = "down"

    assert state.state == {"votes": {"7": "down"}}
    assert ops == [
        {"type": "set", "path": ["votes"], "value": {"7": "up"}},
        {"type": "set", "path": ["votes", "7"], "value": "down"},
    ]


def test_draft_iterates_and_writes_dict_assigned_with_int_keys() -> None:
    state = AssistantState({})
    draft = state.draft(lambda _: None)
    draft["users"] = {7: {"active": False}}

    for user in draft["users"].values():
        user["active"] = True

    assert state.state == {"users": {"7": {"active": True}}}


@pytest.mark.parametrize("key", ["7", 7])
def test_draft_membership_preserves_existing_normalized_key(key: str | int) -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({"tasks": {"7": ["kept"]}})
    tasks = state.draft(ops.extend)["tasks"]

    if key not in tasks:
        tasks[key] = ["replacement"]

    assert tasks[key] == ["kept"]
    assert ops == []
    assert 8 not in tasks
    tasks[8] = []
    assert 8 in tasks
    assert "8" in tasks
    assert ops == [{"type": "set", "path": ["tasks", "8"], "value": []}]


def test_draft_membership_keeps_list_values_and_string_substrings() -> None:
    state = AssistantState({"items": [7, {"done": True}]})
    items = state.draft(lambda _ops: None)["items"]

    assert 7 in items
    assert "7" not in items
    assert 0 not in items
    assert {"done": True} in items

    text = AssistantState("hello").draft(lambda _ops: None)
    assert "ell" in text
    assert "absent" not in text
    with pytest.raises(TypeError):
        7 in text


def test_draft_mutating_list_methods_raise() -> None:
    state = AssistantState({"items": ["a", "b"]})
    draft = state.draft(lambda _ops: None)

    with pytest.raises(NotImplementedError):
        draft["items"].pop()
    with pytest.raises(NotImplementedError):
        draft["items"].remove("a")
    with pytest.raises(NotImplementedError):
        draft["items"].insert(0, "x")
    with pytest.raises(NotImplementedError):
        draft["items"].sort()
    with pytest.raises(NotImplementedError):
        draft["items"].reverse()


def test_draft_rejects_storing_proxy_in_state() -> None:
    state = AssistantState({"orig": {"a": 1}, "copy": None, "items": []})
    draft = state.draft(lambda _ops: None)

    with pytest.raises(ValueError):
        draft["copy"] = draft["orig"]
    with pytest.raises(ValueError):
        draft["copy"] = {"nested": draft["orig"]}
    with pytest.raises(ValueError):
        draft["items"].append(draft["orig"])
    with pytest.raises(ValueError):
        draft["items"] += [draft["orig"]]

    assert state.state == {"orig": {"a": 1}, "copy": None, "items": []}


def test_draft_list_iadd_plain_values_emits_indexed_sets() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState({"items": ["a"]})
    draft = state.draft(ops.extend)

    draft["items"] += ["b", "c"]

    assert ops == [
        {"type": "set", "path": ["items", "1"], "value": "b"},
        {"type": "set", "path": ["items", "2"], "value": "c"},
    ]
    assert state.state["items"] == ["a", "b", "c"]


def test_add_operations_rejects_proxy_values() -> None:
    state = AssistantState({"orig": {"a": 1}, "copy": None})
    proxy = state.draft(lambda _ops: None)["orig"]
    host = StateDraft(state, lambda _ops: None)

    with pytest.raises(ValueError):
        host.add_operations([{"type": "set", "path": ["copy"], "value": proxy}])
    with pytest.raises(ValueError):
        host.add_operations(
            [{"type": "set", "path": [], "value": {"copy": proxy}}]
        )

    assert state.state == {"orig": {"a": 1}, "copy": None}


def test_add_operations_skips_same_path_writeback_proxy() -> None:
    ops: list[dict[str, Any]] = []
    state = AssistantState(["a"])
    proxy = state.draft(ops.extend)
    host = proxy._manager

    proxy.__iadd__(["b", "c"])
    host.add_operations([{"type": "set", "path": [], "value": proxy}])

    assert ops == [
        {"type": "set", "path": ["1"], "value": "b"},
        {"type": "set", "path": ["2"], "value": "c"},
    ]
    assert state.state == ["a", "b", "c"]


def test_draft_returns_state_proxy() -> None:
    state = AssistantState({"user": {}})
    assert isinstance(state.draft(lambda _ops: None), StateProxy)


def test_flusher_batches_until_flush() -> None:
    emitted: list[list[dict[str, Any]]] = []
    flusher = Flusher(emitted.append)

    flusher.add([{"type": "set", "path": ["a"], "value": 1}])
    flusher.add([{"type": "set", "path": ["b"], "value": 2}])
    assert emitted == []

    flusher.flush()
    assert emitted == [
        [
            {"type": "set", "path": ["a"], "value": 1},
            {"type": "set", "path": ["b"], "value": 2},
        ]
    ]

    flusher.flush()
    assert len(emitted) == 1


def test_flusher_schedules_once_per_batch() -> None:
    emitted: list[list[dict[str, Any]]] = []
    scheduled: list[Any] = []
    flusher = Flusher(emitted.append, scheduled.append)

    flusher.add([{"type": "set", "path": ["a"], "value": 1}])
    flusher.add([{"type": "set", "path": ["b"], "value": 2}])
    assert len(scheduled) == 1
    assert emitted == []

    scheduled[0]()
    assert emitted == [
        [
            {"type": "set", "path": ["a"], "value": 1},
            {"type": "set", "path": ["b"], "value": 2},
        ]
    ]

    flusher.add([{"type": "set", "path": ["c"], "value": 3}])
    assert len(scheduled) == 2


def test_flusher_emits_detached_assigned_value() -> None:
    emitted: list[list[dict[str, Any]]] = []
    scheduled: list[Any] = []
    state = AssistantState({})
    draft = state.draft(Flusher(emitted.append, scheduled.append).add)
    cfg = {}

    draft["cfg"] = cfg
    cfg["theme"] = "dark"
    scheduled[0]()

    assert emitted == [[{"type": "set", "path": ["cfg"], "value": {}}]]


def test_flusher_add_during_drain_reschedules_and_emits() -> None:
    emitted: list[list[dict[str, Any]]] = []
    scheduled: list[Any] = []

    def emit(operations: list[dict[str, Any]]) -> None:
        emitted.append(operations)
        if len(emitted) == 1:
            flusher.add([{"type": "set", "path": ["b"], "value": 2}])

    flusher = Flusher(emit, scheduled.append)
    flusher.add([{"type": "set", "path": ["a"], "value": 1}])
    assert len(scheduled) == 1

    scheduled[0]()
    assert emitted == [[{"type": "set", "path": ["a"], "value": 1}]]
    assert len(scheduled) == 2

    scheduled[1]()
    assert emitted == [
        [{"type": "set", "path": ["a"], "value": 1}],
        [{"type": "set", "path": ["b"], "value": 2}],
    ]


def test_flusher_manual_flush_before_scheduled_callback() -> None:
    emitted: list[list[dict[str, Any]]] = []
    scheduled: list[Any] = []
    flusher = Flusher(emitted.append, scheduled.append)

    flusher.add([{"type": "set", "path": ["a"], "value": 1}])
    flusher.flush()
    assert emitted == [[{"type": "set", "path": ["a"], "value": 1}]]

    scheduled[0]()
    assert len(emitted) == 1


def test_list_iteration_tracks_nested_container_writes() -> None:
    ops = []
    state = AssistantState({"items": [{"done": False}, ["first"], "plain", 3]})
    draft = state.draft(ops.extend)
    items = list(draft["items"])

    items[0]["done"] = True
    items[1].append("second")

    assert ops == [
        {"type": "set", "path": ["items", "0", "done"], "value": True},
        {"type": "set", "path": ["items", "1", "1"], "value": "second"},
    ]
    assert state.state["items"] == [{"done": True}, ["first", "second"], "plain", 3]
    assert items[2:] == ["plain", 3]


@pytest.mark.parametrize("method", ["values", "items"])
def test_dictionary_views_track_nested_writes(method) -> None:
    ops = []
    state = AssistantState({"tasks": {"first": {"done": False}, "second": []}})
    draft = state.draft(ops.extend)
    view = getattr(draft["tasks"], method)()
    entries = list(view)
    containers = entries if method == "values" else [value for _, value in entries]

    containers[0]["done"] = True
    containers[1].append("done")

    assert ops == [
        {"type": "set", "path": ["tasks", "first", "done"], "value": True},
        {"type": "set", "path": ["tasks", "second", "0"], "value": "done"},
    ]
    assert len(view) == 2
    assert list(view) == entries


def test_dictionary_views_remain_reiterable_and_read_live_values() -> None:
    state = AssistantState({"config": {"count": 1, "enabled": False}})
    draft = state.draft(lambda _ops: None)
    keys = draft["config"].keys()
    values = draft["config"].values()
    items = draft["config"].items()

    assert list(draft["config"]) == ["count", "enabled"]
    assert list(keys) == ["count", "enabled"]
    assert list(values) == [1, False]
    assert list(items) == [("count", 1), ("enabled", False)]
    draft["config"]["count"] = 2

    assert list(values) == [2, False]
    assert list(items) == [("count", 2), ("enabled", False)]
    assert 2 in values
    assert ("count", 2) in items
    assert len(values) == len(items) == 2

    snapshot = iter(keys)
    draft["config"]["mode"] = "auto"

    assert list(keys) == ["count", "enabled", "mode"]
    assert list(snapshot) == ["count", "enabled"]
    assert list(reversed(keys)) == ["mode", "enabled", "count"]
    assert len(keys) == 3
    assert "mode" in keys
    assert keys - {"count", "enabled"} == {"mode"}
    assert "auto" not in repr(keys)


def test_keys_mapping_is_read_only_and_tracks_nested_writes() -> None:
    ops: list[StateOperation] = []
    state = AssistantState({"tasks": {}})
    tasks = state.draft(ops.extend)["tasks"]
    keys = tasks.keys()
    tasks["first"] = {"done": False}
    mapping = keys.mapping

    assert mapping | {"second": 2} == {"first": {"done": False}, "second": 2}
    assert {"first": 1} | mapping == {"first": {"done": False}}
    with pytest.raises(TypeError):
        mapping["new"] = {}
    mapping["first"]["done"] = True

    assert ops[-1] == {"type": "set", "path": ["tasks", "first", "done"], "value": True}


@pytest.mark.parametrize("method", ["values", "items"])
def test_reversed_dictionary_views_track_nested_writes(method) -> None:
    ops = []
    state = AssistantState({"tasks": {"first": {"done": False}, "count": 7, "last": []}})
    draft = state.draft(ops.extend)
    entries = list(reversed(getattr(draft["tasks"], method)()))
    values = entries if method == "values" else [value for _, value in entries]

    assert values[1] == 7
    assert type(values[1]) is int
    values[0].append("done")
    values[2]["done"] = True

    assert state.state == {"tasks": {"first": {"done": True}, "count": 7, "last": ["done"]}}
    assert ops == [
        {"type": "set", "path": ["tasks", "last", "0"], "value": "done"},
        {"type": "set", "path": ["tasks", "first", "done"], "value": True},
    ]


@pytest.mark.parametrize("method", ["list_copy", "dict_copy", "list_add", "reversed"])
def test_retained_containers_from_copy_add_and_reverse_emit_ops(method) -> None:
    ops = []
    state = AssistantState({"tasks": [{"done": False}], "named": {"first": {"done": False}}})
    draft = state.draft(ops.extend)

    if method == "list_copy":
        task = draft["tasks"].copy()[0]
        path = ["tasks", "0", "done"]
    elif method == "dict_copy":
        task = draft["named"].copy()["first"]
        path = ["named", "first", "done"]
    elif method == "list_add":
        task = (draft["tasks"] + [])[0]
        path = ["tasks", "0", "done"]
    else:
        task = next(draft["tasks"].__reversed__())
        path = ["tasks", "0", "done"]

    task["done"] = True
    draft["archive"] = [task]

    expected = {"tasks": [{"done": False}], "named": {"first": {"done": False}}}
    if method == "dict_copy":
        expected["named"]["first"]["done"] = True
    else:
        expected["tasks"][0]["done"] = True
    expected["archive"] = [{"done": True}]
    assert state.state == expected
    assert ops == [
        {"type": "set", "path": path, "value": True},
        {"type": "set", "path": ["archive"], "value": [{"done": True}]},
    ]
    assert type(ops[1]["value"][0]) is dict


@pytest.mark.parametrize("operation", ["extend", "iadd", "add"])
def test_list_copy_operations_accept_nested_proxy_values(operation) -> None:
    state = AssistantState({"target": [], "source": [{"count": 1}]})
    draft = state.draft(lambda _ops: None)

    if operation == "extend":
        draft["target"].extend(draft["source"])
    elif operation == "iadd":
        draft["target"] += draft["source"]
    else:
        draft["target"] = draft["target"] + draft["source"]
    draft["target"][0]["count"] = 2

    assert state.state == {"target": [{"count": 2}], "source": [{"count": 1}]}


def test_filtering_and_reassigning_iterated_tasks_keeps_plain_state() -> None:
    ops = []
    state = AssistantState({"tasks": [{"done": True}, {"done": False}]})
    draft = state.draft(ops.extend)

    draft["tasks"] = [task for task in draft["tasks"] if not task["done"]]

    assert state.state == {"tasks": [{"done": False}]}
    assert type(state.state["tasks"][0]) is dict
    assert ops == [{"type": "set", "path": ["tasks"], "value": [{"done": False}]}]
    draft["tasks"][0]["done"] = True
    assert ops[0]["value"] == [{"done": False}]


@pytest.mark.parametrize("collection", ["list", "values", "items"])
def test_reassigning_iterated_containers_detaches_copies(collection) -> None:
    state = AssistantState({"tasks": [{"done": False}], "config": {"first": {"done": False}}})
    draft = state.draft(lambda _ops: None)

    if collection == "list":
        draft["copy"] = list(draft["tasks"])
    elif collection == "values":
        draft["copy"] = list(draft["config"].values())
    else:
        draft["copy"] = dict(draft["config"].items())
    key = "first" if collection == "items" else 0
    draft["copy"][key]["done"] = True

    assert state.state["tasks"] == [{"done": False}]
    assert state.state["config"] == {"first": {"done": False}}


def test_list_extension_accepts_values_collected_from_iteration() -> None:
    state = AssistantState({"source": [{"done": False}], "target": []})
    draft = state.draft(lambda _ops: None)

    draft["target"] += [task for task in draft["source"]]
    draft["target"][0]["done"] = True

    assert state.state == {"source": [{"done": False}], "target": [{"done": True}]}


def test_list_iteration_retains_values_after_the_list_is_shortened() -> None:
    state = AssistantState({"tasks": [{"done": False}, {"done": True}]})
    draft = state.draft(lambda _ops: None)
    iterator = iter(draft["tasks"])
    assert next(iterator)["done"] is False

    draft["tasks"] = []

    assert list(iterator) == [{"done": True}]


def test_iterated_containers_use_the_state_json_encoder() -> None:
    import json
    from assistant_stream.state_proxy import StateProxyJSONEncoder

    state = AssistantState({"tasks": [{"done": False}]})
    draft = state.draft(lambda _ops: None)

    assert json.loads(json.dumps(list(draft["tasks"]), cls=StateProxyJSONEncoder)) == [{"done": False}]


def test_partitioned_tasks_keep_their_original_values() -> None:
    state = AssistantState({
        "tasks": [{"id": 1, "done": True}, {"id": 2, "done": False}],
        "archive": [],
    })
    draft = state.draft(lambda _ops: None)
    done = [task for task in draft["tasks"] if task["done"]]

    draft["tasks"] = [task for task in draft["tasks"] if not task["done"]]
    draft["archive"] += done

    assert state.state == {
        "tasks": [{"id": 2, "done": False}],
        "archive": [{"id": 1, "done": True}],
    }


def test_swapping_iterated_tasks_does_not_resolve_replaced_paths() -> None:
    state = AssistantState({"tasks": [{"id": 1}, {"id": 2}]})
    draft = state.draft(lambda _ops: None)
    first, second = draft["tasks"]

    draft["tasks"][0] = second
    draft["tasks"][1] = first

    assert state.state == {"tasks": [{"id": 2}, {"id": 1}]}


@pytest.mark.parametrize("method", ["values", "items"])
def test_collected_dictionary_values_survive_replacement(method) -> None:
    state = AssistantState({"tasks": {"first": {"id": 1}}})
    draft = state.draft(lambda _ops: None)
    collected = list(getattr(draft["tasks"], method)())

    draft["tasks"] = {}
    draft["archive"] = collected if method == "values" else dict(collected)

    expected = [{"id": 1}] if method == "values" else {"first": {"id": 1}}
    assert state.state["archive"] == expected


def test_stale_iterated_task_cannot_mutate_its_replacement() -> None:
    ops = []
    state = AssistantState({"tasks": [{"id": 1}]})
    draft = state.draft(ops.extend)
    task = next(iter(draft["tasks"]))
    draft["tasks"] = [{"id": 2}]
    ops.clear()

    with pytest.raises(ValueError, match="replaced"):
        task["id"] = 3

    assert ops == []
    assert state.state == {"tasks": [{"id": 2}]}
    assert task["id"] == 1


def test_iterated_container_forwards_successive_writes() -> None:
    ops = []
    state = AssistantState({"tasks": [{"text": "hello", "done": False}]})
    draft = state.draft(ops.extend)
    task = next(iter(draft["tasks"]))

    task["text"] += "!"
    task["done"] = True

    assert state.state == {"tasks": [{"text": "hello!", "done": True}]}
    assert ops == [
        {"type": "append-text", "path": ["tasks", "0", "text"], "value": "!"},
        {"type": "set", "path": ["tasks", "0", "done"], "value": True},
    ]


def test_nested_iteration_forwards_writes_through_parent_drafts() -> None:
    ops = []
    state = AssistantState({"groups": [[{"done": False}, {"done": False}]]})
    draft = state.draft(ops.extend)

    for group in draft["groups"]:
        for task in group:
            task["done"] = True

    assert state.state == {"groups": [[{"done": True}, {"done": True}]]}
    assert [op["path"] for op in ops] == [
        ["groups", "0", "0", "done"], ["groups", "0", "1", "done"],
    ]


def test_rejected_nested_iteration_write_preserves_every_snapshot() -> None:
    ops = []
    state = AssistantState({"groups": [[{"done": False}]]})
    draft = state.draft(ops.extend)
    group = next(iter(draft["groups"]))
    task = next(iter(group))
    draft["groups"][0][0]["done"] = True
    ops.clear()

    with pytest.raises(ValueError, match="changed through another reference"):
        task["done"] = "rejected"

    assert state.state == {"groups": [[{"done": True}]]}
    assert group == [{"done": False}]
    assert task == {"done": False}
    assert ops == []


def test_swapping_fields_inside_an_iterated_item_rejects_path_bound_reads() -> None:
    ops = []
    state = AssistantState({"pairs": [[{"id": 1}, {"id": 2}]]})
    draft = state.draft(ops.extend)

    with pytest.raises(ValueError, match="Cannot store a StateProxy"):
        for pair in draft["pairs"]:
            pair[0], pair[1] = pair[1], pair[0]

    assert state.state == {"pairs": [[{"id": 1}, {"id": 2}]]}
    assert ops == []


def test_list_iterator_keeps_its_snapshot_when_items_are_appended() -> None:
    state = AssistantState({"tasks": [{"id": 1}]})
    draft = state.draft(lambda _ops: None)
    iterator = iter(draft["tasks"])
    draft["tasks"].append({"id": 2})

    assert list(iterator) == [{"id": 1}]
    assert list(draft["tasks"]) == [{"id": 1}, {"id": 2}]


@pytest.mark.parametrize("collection", ["list", "values", "items"])
def test_iterated_containers_share_the_copy_on_write_snapshot(collection) -> None:
    state = AssistantState({"tasks": [{"details": {"done": False}}]})
    draft = state.draft(lambda _ops: None)
    if collection == "list":
        source = state.state["tasks"][0]
        item = next(iter(draft["tasks"]))
    else:
        source = state.state["tasks"]
        item = next(iter(getattr(draft, collection)()))
        if collection == "items":
            _, item = item

    assert item._get_value() is source
    if collection != "list":
        item = next(iter(item))
        source = source[0]
    assert item._get_value() is source

    item["details"]["done"] = True

    assert source == {"details": {"done": False}}
    assert state.state == {"tasks": [{"details": {"done": True}}]}


def test_iterated_container_rejects_writes_after_another_reference_changes_it() -> None:
    state = AssistantState({"tasks": [{"status": "pending", "progress": 0}]})
    draft = state.draft(lambda _ops: None)
    task = next(iter(draft["tasks"]))
    task["status"] = "running"
    draft["tasks"][0]["progress"] = 50

    with pytest.raises(ValueError, match="changed through another reference"):
        task["status"] = "done"

    assert state.state == {"tasks": [{"status": "running", "progress": 50}]}
    assert task == {"status": "running", "progress": 0}
