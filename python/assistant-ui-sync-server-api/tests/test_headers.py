import httpx
import pytest

from assistant_ui import AssistantClient

CONTENT_TYPE = "application/vnd.example+json"
COMMANDS = [
    {
        "type": "add-message",
        "message": {"role": "user", "parts": [{"type": "text", "text": "hello"}]},
    }
]


@pytest.mark.parametrize("source", ["static", "callback"])
def test_sync_chat_preserves_case_insensitive_content_type(source):
    received = []

    def handle(request):
        received.append(request.headers.get_list("content-type"))
        return httpx.Response(200, json={"ok": True})

    headers = {"content-type": CONTENT_TYPE}
    configured = (lambda: headers) if source == "callback" else headers
    with AssistantClient(
        base_url="https://example.test",
        headers=configured,
        transport=httpx.MockTransport(handle),
    ) as client:
        response = client.threads("thread-123").chat_sync(commands=COMMANDS)

    assert response.json() == {"ok": True}
    assert received == [[CONTENT_TYPE]]
    assert headers == {"content-type": CONTENT_TYPE}


@pytest.mark.asyncio
@pytest.mark.parametrize("source", ["static", "callback", "async-callback"])
async def test_async_chat_preserves_case_insensitive_content_type(source):
    received = []

    def handle(request):
        received.append(request.headers.get_list("content-type"))
        return httpx.Response(200, json={"ok": True})

    headers = {"content-type": CONTENT_TYPE}

    async def get_headers():
        return headers

    if source == "async-callback":
        configured = get_headers
    elif source == "callback":
        configured = lambda: headers
    else:
        configured = headers
    async with AssistantClient(
        base_url="https://example.test",
        headers=configured,
        transport=httpx.MockTransport(handle),
    ) as client:
        response = await client.threads("thread-123").chat(commands=COMMANDS)

    assert response.json() == {"ok": True}
    assert received == [[CONTENT_TYPE]]
    assert headers == {"content-type": CONTENT_TYPE}
