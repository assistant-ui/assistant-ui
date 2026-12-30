import importlib
import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from dotenv import dotenv_values
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from pydantic import ValidationError

import main


@pytest.mark.asyncio
@pytest.mark.parametrize("client_id", ["client-user", None])
async def test_chat_preserves_user_message_id(
    monkeypatch: pytest.MonkeyPatch, client_id: str | None
) -> None:
    captured: list[HumanMessage] = []

    async def events(input_state: dict[str, object], **_kwargs: object):
        captured.extend(input_state["messages"])
        if False:
            yield None

    monkeypatch.setattr(main, "graph", SimpleNamespace(astream=events))
    monkeypatch.setattr(main, "create_run", lambda callback, state: callback)
    monkeypatch.setattr(main, "AssistantTransportResponse", lambda stream: stream)
    request = main.ChatRequest(
        commands=[
            main.AddMessageCommand(
                message=main.UserMessage(
                    id=client_id,
                    parts=[main.MessagePart(type="text", text="hello")],
                )
            )
        ],
        state={},
    )

    callback = await main.chat_endpoint(request)
    controller = SimpleNamespace(state={})
    await callback(controller)

    assert len(captured) == 1
    assert isinstance(captured[0], HumanMessage)
    assert captured[0].id == client_id


def tool_call(tool_call_id: str, name: str) -> dict[str, object]:
    return {"id": tool_call_id, "name": name, "args": {"numbers": [2, 3]}}


def message_with_calls(*calls: dict[str, object]) -> AIMessage:
    return AIMessage(content="", tool_calls=list(calls))


def test_should_call_tools_routes_only_frontend_calls_to_client() -> None:
    frontend_state = {
        "messages": [message_with_calls(tool_call("frontend-1", "get_weather"))],
        "tools": {"get_weather": {"description": "weather"}},
    }
    mixed_state = {
        "messages": [
            message_with_calls(
                tool_call("server-1", "calculate_sum"),
                tool_call("frontend-1", "get_weather"),
            )
        ],
        "tools": {"get_weather": {"description": "weather"}},
    }

    assert main.should_call_tools(frontend_state) == "end"
    assert main.should_call_tools(mixed_state) == "tools"


def test_should_call_tools_routes_unknown_calls_to_error_handling() -> None:
    state = {"messages": [message_with_calls(tool_call("unknown-1", "missing_tool"))]}

    assert main.should_call_tools(state) == "tools"


@pytest.mark.asyncio
async def test_tool_executor_defers_frontend_calls() -> None:
    state = {
        "messages": [
            message_with_calls(
                tool_call("server-1", "calculate_sum"),
                tool_call("frontend-1", "get_weather"),
            )
        ],
        "tools": {"get_weather": {"description": "weather"}},
    }

    result = await main.tool_executor_node(state)

    assert [message.tool_call_id for message in result["messages"]] == ["server-1"]
    assert json.loads(result["messages"][0].content)["sum"] == 5.0


@pytest.mark.asyncio
async def test_tool_executor_keeps_unknown_tool_error() -> None:
    state = {
        "messages": [message_with_calls(tool_call("unknown-1", "missing_tool"))],
        "tools": {},
    }

    result = await main.tool_executor_node(state)

    assert json.loads(result["messages"][0].content) == {"error": "Unknown tool: missing_tool"}


@pytest.mark.asyncio
async def test_tool_executor_errors_disabled_and_malformed_request_tools() -> None:
    state = {
        "messages": [
            message_with_calls(
                tool_call("disabled-1", "get_weather"),
                tool_call("malformed-1", "broken_tool"),
            )
        ],
        "tools": {
            "get_weather": {"description": "weather", "disabled": True},
            "broken_tool": "not-a-schema",
        },
    }

    result = await main.tool_executor_node(state)

    assert [message.tool_call_id for message in result["messages"]] == [
        "disabled-1",
        "malformed-1",
    ]
    assert json.loads(result["messages"][0].content) == {
        "error": "Unknown tool: get_weather"
    }
    assert json.loads(result["messages"][1].content) == {
        "error": "Unknown tool: broken_tool"
    }


@pytest.mark.asyncio
async def test_tool_executor_defers_frontend_and_errors_unknown_calls() -> None:
    state = {
        "messages": [
            message_with_calls(
                tool_call("frontend-1", "get_weather"),
                tool_call("unknown-1", "missing_tool"),
            )
        ],
        "tools": {"get_weather": {"description": "weather"}},
    }

    result = await main.tool_executor_node(state)

    assert [message.tool_call_id for message in result["messages"]] == ["unknown-1"]
    assert json.loads(result["messages"][0].content) == {"error": "Unknown tool: missing_tool"}


def test_should_continue_after_tools_stops_for_deferred_calls() -> None:
    state = {
        "messages": [
            message_with_calls(
                tool_call("server-1", "calculate_sum"),
                tool_call("frontend-1", "get_weather"),
            ),
            ToolMessage(
                content='{"sum": 5.0}',
                tool_call_id="server-1",
                name="calculate_sum",
            ),
        ],
        "tools": {"get_weather": {"description": "weather"}},
    }

    assert main.should_continue_after_tools(state) == "end"


def test_should_continue_after_tools_resumes_server_calls() -> None:
    state = {
        "messages": [message_with_calls(tool_call("server-1", "calculate_sum"))],
        "tools": {},
    }

    assert main.should_continue_after_tools(state) == "agent"


@pytest.mark.asyncio
async def test_mixed_graph_turn_does_not_reenter_agent(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    mixed = message_with_calls(
        tool_call("server-1", "calculate_sum"),
        tool_call("frontend-1", "get_weather"),
    )
    calls = 0

    async def fake_agent(state: dict[str, object]) -> dict[str, object]:
        nonlocal calls
        calls += 1
        if calls > 1:
            raise AssertionError("agent re-entered with an unanswered frontend call")
        return {"messages": [mixed]}

    monkeypatch.setattr(main, "agent_node", fake_agent)
    result = await main.create_graph().ainvoke(
        {
            "messages": [],
            "tools": {"get_weather": {"description": "weather"}},
        },
        {"configurable": {"thread_id": "mixed-1"}},
    )

    assert calls == 1
    assert [
        message.tool_call_id
        for message in result["messages"]
        if isinstance(message, ToolMessage)
    ] == ["server-1"]


@pytest.fixture
def load_main(monkeypatch: pytest.MonkeyPatch):
    def load(**env: str):
        for key, value in env.items():
            monkeypatch.setenv(key, value)
        return importlib.reload(main)

    yield load
    monkeypatch.undo()
    importlib.reload(main)


def preflight(app, origin: str):
    return TestClient(app).options(
        "/assistant",
        headers={"Origin": origin, "Access-Control-Request-Method": "POST"},
    )


def test_cors_allows_listed_origins_with_credentials(load_main) -> None:
    app = load_main(CORS_ORIGINS="http://localhost:3000, http://127.0.0.1:3000").app
    response = preflight(app, "http://127.0.0.1:3000")

    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:3000"
    assert response.headers["access-control-allow-credentials"] == "true"


def test_cors_rejects_unlisted_origins(load_main) -> None:
    app = load_main(CORS_ORIGINS="http://localhost:3000").app
    response = preflight(app, "https://example.net")

    assert "access-control-allow-origin" not in response.headers


def test_cors_wildcard_turns_off_credentials(load_main) -> None:
    app = load_main(CORS_ORIGINS="*").app
    response = preflight(app, "https://example.net")

    assert response.headers["access-control-allow-origin"] == "*"
    assert "access-control-allow-credentials" not in response.headers


def test_example_configuration_binds_loopback(monkeypatch: pytest.MonkeyPatch) -> None:
    for key, value in dotenv_values(Path(__file__).with_name(".env.example")).items():
        if value is not None:
            monkeypatch.setenv(key, value)
    runs: list[dict[str, object]] = []
    monkeypatch.setattr(
        main.uvicorn, "run", lambda *_args, **kwargs: runs.append(kwargs)
    )

    main.main()

    assert runs[0]["host"] == "127.0.0.1"
    assert runs[0]["port"] == 8010


USER_COMMAND = {
    "type": "add-message",
    "message": {"role": "user", "parts": [{"type": "text", "text": "hi"}]},
}
TOOL_RESULT_COMMAND = {
    "type": "add-tool-result",
    "toolCallId": "call-1",
    "toolName": "get_weather",
    "result": {"temp": 21},
}
CUSTOM_COMMAND = {"type": "my-custom-command", "data": "hello"}


def test_chat_request_accepts_custom_commands_next_to_built_in_ones() -> None:
    request = main.ChatRequest.model_validate(
        {"commands": [USER_COMMAND, CUSTOM_COMMAND, TOOL_RESULT_COMMAND]}
    )

    assert [type(command) for command in request.commands] == [
        main.AddMessageCommand,
        main.CustomCommand,
        main.AddToolResultCommand,
    ]
    assert request.commands[1].model_extra == {"data": "hello"}


@pytest.mark.parametrize(
    "command",
    [{"type": "add-message"}, {"type": "add-tool-result", "result": 1}],
)
def test_chat_request_rejects_malformed_built_in_commands(command) -> None:
    with pytest.raises(ValidationError):
        main.ChatRequest.model_validate({"commands": [command]})


def test_chat_endpoint_skips_custom_commands(monkeypatch: pytest.MonkeyPatch) -> None:
    inputs: list[dict[str, object]] = []

    class RecordingGraph:
        async def astream(self, input_state, **_kwargs):
            inputs.append(input_state)
            return
            yield

    monkeypatch.setattr(main, "graph", RecordingGraph())

    response = TestClient(main.app).post(
        "/assistant",
        json={"state": {"messages": []}, "commands": [CUSTOM_COMMAND, TOOL_RESULT_COMMAND]},
    )

    assert response.status_code == 200
    [message] = inputs[0]["messages"]
    assert isinstance(message, ToolMessage)
    assert message.tool_call_id == "call-1"


def test_chat_endpoint_runs_no_model_turn_for_custom_commands_alone(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[object] = []

    class RecordingGraph:
        async def astream(self, input_state, **_kwargs):
            calls.append(input_state)
            return
            yield

    monkeypatch.setattr(main, "graph", RecordingGraph())

    response = TestClient(main.app).post(
        "/assistant", json={"state": {"messages": []}, "commands": [CUSTOM_COMMAND]}
    )

    assert response.status_code == 200
    assert calls == []


def test_chat_endpoint_passes_system_and_images_to_the_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    prompts: list[list[tuple[str, object]]] = []

    class RecordingModel:
        def __init__(self, **_kwargs):
            pass

        def bind_tools(self, _tools):
            return self

        async def ainvoke(self, messages):
            prompts.append([(message.type, message.content) for message in messages])
            return AIMessage(content="ok")

    monkeypatch.setenv("OPENAI_API_KEY", "test")
    monkeypatch.setattr(main, "ChatOpenAI", RecordingModel)
    monkeypatch.setattr(main, "graph", main.create_graph())
    client = TestClient(main.app)

    def send(parts: list[dict[str, str]], system: str | None) -> None:
        response = client.post(
            "/assistant",
            json={
                "threadId": "system-and-images",
                "state": {"messages": []},
                "system": system,
                "commands": [{"type": "add-message", "message": {"parts": parts}}],
            },
        )
        assert response.status_code == 200

    image = {"type": "image", "image": "data:image/png;base64,AAAA"}
    image_block = {"type": "image_url", "image_url": {"url": image["image"]}}
    before, after = {"type": "text", "text": "Before:"}, {"type": "text", "text": "After:"}
    send([before, image, after, image], "Be brief.")
    send([image], "Be formal.")
    send([{"type": "text", "text": "bye"}], None)

    first = ("human", [before, image_block, after, image_block])
    second = ("human", [image_block])
    assert prompts == [
        [("system", "Be brief."), first],
        [("system", "Be formal."), first, ("ai", "ok"), second],
        [first, ("ai", "ok"), second, ("ai", "ok"), ("human", "bye")],
    ]


@pytest.mark.asyncio
async def test_mock_reply_ignores_image_data(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    image = {"type": "image_url", "image_url": {"url": "data:image/png;base64,sumAddNote"}}
    message = HumanMessage(content=[{"type": "text", "text": "hello"}, image])

    result = await main.agent_node({"messages": [message]})

    assert result["messages"][0].tool_calls[0]["name"] == "task_tool"


@pytest.mark.parametrize(
    ("image", "accepted"),
    [
        ("https://example.com/a.png", True),
        ("HTTPS://example.com/a.png", True),
        ("DATA:image/png;base64,AAAA", True),
        ("data:IMAGE/png;base64,AAAA", True),
        ("not-an-image", False),
        ("https://", False),
        ("https:///a.png", False),
        ("https://@", False),
        ("https://@/a.png", False),
        ("https:// /a.png", False),
        ("https://[::1/a.png", False),
        ("data:application/octet-stream;base64,AAAA", False),
    ],
)
def test_chat_endpoint_keeps_an_invalid_image_out_of_the_thread(
    monkeypatch: pytest.MonkeyPatch, image: str, accepted: bool
) -> None:
    prompts: list[list[object]] = []

    async def reply(state):
        prompts.append([message.content for message in state["messages"]])
        return {"messages": [AIMessage(content="ok")]}

    monkeypatch.setattr(main, "agent_node", reply)
    monkeypatch.setattr(main, "graph", main.create_graph())
    client = TestClient(main.app)

    def send(part: dict[str, str]) -> int:
        command = {"type": "add-message", "message": {"parts": [part]}}
        body = {"threadId": "bad-image", "state": {"messages": []}, "commands": [command]}
        return client.post("/assistant", json=body).status_code

    block = {"type": "image_url", "image_url": {"url": image}}
    assert send({"type": "image", "image": image}) == (200 if accepted else 422)
    assert send({"type": "text", "text": "next"}) == 200
    assert prompts[-1] == ([[block], "ok", "next"] if accepted else ["next"])
