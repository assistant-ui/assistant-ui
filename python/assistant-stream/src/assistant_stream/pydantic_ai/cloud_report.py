"""Assistant Cloud run report payloads for Pydantic AI runs."""

from __future__ import annotations

from math import isfinite
import re
from typing import Any

from pydantic_ai.messages import ModelResponse
from pydantic_ai.usage import RunUsage


def _usage_fields(usage: Any) -> dict[str, int]:
    if usage is None or (
        getattr(usage, "unmeasured_requests", 0)
        and not isinstance(usage, RunUsage)
    ):
        return {}

    fields: dict[str, int] = {}
    for source, target in (
        ("input_tokens", "input_tokens"),
        ("output_tokens", "output_tokens"),
        ("output_reasoning_tokens", "reasoning_tokens"),
        ("cache_read_tokens", "cached_input_tokens"),
    ):
        value = getattr(usage, source, None)
        if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
            fields[target] = value
    return fields


def _trace_id(result: Any) -> str | None:
    getter = getattr(result, "_traceparent", None)
    if not callable(getter):
        return None
    try:
        traceparent = getter(required=False)
    except Exception:
        return None
    if not isinstance(traceparent, str):
        return None
    parts = traceparent.split("-")
    if len(parts) < 4 or not re.fullmatch(r"[0-9a-f]{32}", parts[1].lower()):
        return None
    try:
        if int(parts[1], 16) == 0:
            return None
    except ValueError:
        return None
    return parts[1].lower()


def _messages(result: Any) -> list[Any]:
    get_messages = getattr(result, "new_messages", None)
    if not callable(get_messages):
        return []
    try:
        return list(get_messages())
    except Exception:
        return []


def create_run_report(
    *,
    thread_id: str,
    finish_reason: str,
    result: Any = None,
    message_id: str | None = None,
    user_message_id: str | None = None,
    duration_ms: int | None = None,
    first_token_ms: int | None = None,
) -> dict[str, Any]:
    status = {
        "done": "completed",
        "cancelled": "incomplete",
        "error": "error",
    }.get(finish_reason, "error")
    report: dict[str, Any] = {"thread_id": thread_id, "status": status}
    if finish_reason == "cancelled":
        report["outcome_type"] = "aborted"
    if message_id is not None:
        report["message_id"] = message_id
    if user_message_id is not None:
        report["user_message_id"] = user_message_id
    if duration_ms is not None:
        report["duration_ms"] = max(0, duration_ms)
    if first_token_ms is not None:
        report["first_token_ms"] = max(0, first_token_ms)

    trace_id = _trace_id(result)
    if trace_id is not None:
        report["trace_id"] = trace_id

    messages = _messages(result)
    responses = [message for message in messages if isinstance(message, ModelResponse)]
    if responses:
        model_id = next(
            (
                response.model_id or response.model_name
                for response in responses
                if response.model_id or response.model_name
            ),
            None,
        )
        provider = next(
            (
                response.provider_name
                for response in responses
                if response.provider_name
            ),
            None,
        )
        if model_id is not None:
            report["model_id"] = model_id
        if provider is not None:
            report["provider"] = provider
            report["provider_type"] = provider

        steps: list[dict[str, Any]] = []
        for response in responses:
            step = _usage_fields(response.usage)
            if response.finish_reason is not None:
                step["finish_reason"] = str(response.finish_reason)[:32]
            steps.append(step)
        report["steps"] = steps
        report["total_steps"] = len(steps)

    usage = getattr(result, "usage", None)
    aggregate_usage = _usage_fields(usage)
    report.update(aggregate_usage)
    if usage is not None and (
        not getattr(usage, "unmeasured_requests", 0) or isinstance(usage, RunUsage)
    ):
        cost = getattr(usage, "cost", None)
        if cost is not None:
            try:
                cost_usd = float(cost)
            except (TypeError, ValueError, OverflowError):
                cost_usd = float("nan")
            if isfinite(cost_usd) and cost_usd >= 0:
                report["cost_usd"] = cost_usd

    return report
