from decimal import Decimal
from types import SimpleNamespace

from pydantic_ai.messages import ModelResponse
from pydantic_ai.usage import RequestUsage, RunUsage

from assistant_stream.pydantic_ai.cloud_report import create_run_report


def test_report_maps_pydantic_usage_steps_model_and_trace() -> None:
    response = ModelResponse(
        parts=[],
        usage=RequestUsage(
            input_tokens=11,
            output_tokens=7,
            output_reasoning_tokens=2,
            cache_read_tokens=3,
        ),
        model_id="openai:gpt-5.4",
        model_name="gpt-5.4-2026-10-01",
        provider_name="openai",
        finish_reason="stop",
    )
    second_response = ModelResponse(
        parts=[],
        usage=RequestUsage(input_tokens=5, output_tokens=4),
        model_id="anthropic:claude-sonnet-4",
        model_name="claude-sonnet-4-2026-10-01",
        provider_name="anthropic",
        finish_reason="stop",
    )
    traceparent = "00-aabbccddeeff00112233445566778899-0011223344556677-01"
    result = SimpleNamespace(
        new_messages=lambda: [response, second_response],
        usage=RunUsage(
            input_tokens=16,
            output_tokens=11,
            output_reasoning_tokens=2,
            cache_read_tokens=3,
            cost=Decimal("0.0123"),
        ),
        _traceparent=lambda *, required: traceparent,
    )

    report = create_run_report(
        thread_id="thread_1",
        finish_reason="done",
        result=result,
        message_id="msg_reply",
        user_message_id="msg_prompt",
        duration_ms=123,
        first_token_ms=45,
    )

    assert report == {
        "thread_id": "thread_1",
        "status": "completed",
        "message_id": "msg_reply",
        "user_message_id": "msg_prompt",
        "duration_ms": 123,
        "first_token_ms": 45,
        "trace_id": "aabbccddeeff00112233445566778899",
        "model_id": "openai:gpt-5.4",
        "provider": "openai",
        "provider_type": "openai",
        "steps": [
            {
                "input_tokens": 11,
                "output_tokens": 7,
                "reasoning_tokens": 2,
                "cached_input_tokens": 3,
                "finish_reason": "stop",
            },
            {
                "input_tokens": 5,
                "output_tokens": 4,
                "reasoning_tokens": 0,
                "cached_input_tokens": 0,
                "finish_reason": "stop",
            },
        ],
        "total_steps": 2,
        "input_tokens": 16,
        "output_tokens": 11,
        "reasoning_tokens": 2,
        "cached_input_tokens": 3,
        "cost_usd": 0.0123,
    }


def test_cancelled_report_is_aborted_and_omits_unknown_fields() -> None:
    report = create_run_report(
        thread_id="thread_1",
        finish_reason="cancelled",
    )

    assert report == {
        "thread_id": "thread_1",
        "status": "incomplete",
        "outcome_type": "aborted",
    }


def test_run_usage_keeps_known_totals_when_a_response_was_unmeasured() -> None:
    report = create_run_report(
        thread_id="thread_1",
        finish_reason="done",
        result=SimpleNamespace(
            new_messages=lambda: [],
            usage=RunUsage(
                input_tokens=11,
                output_tokens=7,
                unmeasured_requests=1,
                cost=Decimal("0.0123"),
            ),
        ),
    )

    assert report["input_tokens"] == 11
    assert report["output_tokens"] == 7
    assert report["cost_usd"] == 0.0123
