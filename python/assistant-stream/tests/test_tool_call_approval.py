import json
import logging

import pytest

from assistant_stream import RunController, create_run
from assistant_stream.assistant_stream_chunk import ToolCallApprovalChunk
from assistant_stream.serialization.assistant_transport import AssistantTransportEncoder
from assistant_stream.serialization.data_stream import DataStreamEncoder


@pytest.mark.anyio
@pytest.mark.parametrize("encoder_type", [AssistantTransportEncoder, DataStreamEncoder])
async def test_tool_approval_request_and_decision(encoder_type):
    request = {
        "id": "review",
        "prompt": "Share?",
        "isAutomatic": False,
        "signature": "signed",
        "requestReason": "External recipient",
        "descriptor": {"recipient": "team"},
        "inputSchemaInput": None,
    }
    decision = {"id": "review", "approved": False, "reason": "Private"}

    async def run(controller: RunController):
        controller.append_text("Preparing")
        tool = await controller.with_parent_id("parent").add_tool_call("share", "call")
        tool.set_approval(request)
        controller.set_tool_call_approval("call", decision)
        tool.set_response("Cancelled")
        tool.set_approval({"id": "late"})

    lines = [line async for line in encoder_type().encode_stream(create_run(run))]
    if encoder_type is AssistantTransportEncoder:
        frames = [json.loads(line[6:]) for line in lines if line != "data: [DONE]\n\n"]
        assert frames[3:7] == [
            {
                "type": "part-start",
                "path": [],
                "part": {
                    "type": "tool-call",
                    "toolCallId": "call",
                    "toolName": "share",
                    "parentId": "parent",
                },
            },
            {"type": "tool-call-approval", "path": [1], "approval": request},
            {"type": "tool-call-approval", "path": [1], "approval": decision},
            {"type": "result", "path": [1], "result": "Cancelled", "isError": False},
        ]
        assert frames[-1] == {"type": "part-finish", "path": [1]}
    else:
        frames = [line.split(":", 1) for line in lines]
        assert [kind for kind, _ in frames] == [
            "0", "b", "aui-tool-call-approval", "aui-tool-call-approval", "a",
        ]
        assert [json.loads(value) for _, value in frames[2:4]] == [
            {"toolCallId": "call", "approval": request},
            {"toolCallId": "call", "approval": decision},
        ]


@pytest.mark.anyio
@pytest.mark.parametrize("encoder_type", [AssistantTransportEncoder, DataStreamEncoder])
async def test_approval_for_an_unknown_tool_call_is_dropped(encoder_type, caplog):
    async def run(controller: RunController):
        controller.add_tool_result("missing", "external result")
        controller.set_tool_call_approval("missing", {"id": "review"})
        controller.append_text("done")

    with caplog.at_level(logging.WARNING):
        lines = [line async for line in encoder_type().encode_stream(create_run(run))]

    output = "".join(lines)
    assert "approval" not in output
    assert "done" in output
    assert "tool-call-approval for missing" in caplog.text


@pytest.mark.parametrize(
    "approval", [{}, {"id": "review", "approved": None}, None, ["review"]]
)
def test_rejects_invalid_approval(approval):
    with pytest.raises(ValueError):
        ToolCallApprovalChunk(tool_call_id="call", approval=approval)


@pytest.mark.anyio
async def test_closed_tool_call_still_rejects_invalid_approval():
    errors = []

    async def run(controller: RunController):
        tool = await controller.add_tool_call("share", "call")
        tool.close()
        try:
            controller.set_tool_call_approval("call", {"id": "review", "approved": None})
        except ValueError as error:
            errors.append(error)

    [chunk async for chunk in create_run(run)]
    assert len(errors) == 1
