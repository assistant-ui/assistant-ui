import type { ChatTransport, UIMessage } from "ai";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  transport: undefined as ChatTransport<UIMessage> | undefined,
}));

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useMemo: (create: () => unknown) => create(),
}));

vi.mock("@assistant-ui/ai-sdk", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/ai-sdk")>()),
  useChatRuntime: (options: { transport: ChatTransport<UIMessage> }) => {
    h.transport = options.transport;
  },
}));

// The first load of the AI SDK can outlast a test's timeout on a busy machine.
beforeAll(async () => {
  await import("./use-app-runtime");
  vi.resetModules();
}, 60_000);

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  { label: "unset", endpoint: undefined, url: "/api/chat" },
  { label: "empty", endpoint: "", url: "/api/chat" },
  {
    label: "configured",
    endpoint: "https://chat.example/api/chat",
    url: "https://chat.example/api/chat",
  },
])("posts to $url when the endpoint is $label", async ({ endpoint, url }) => {
  vi.stubEnv("EXPO_PUBLIC_CHAT_ENDPOINT_URL", endpoint);
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response("data: [DONE]"),
  );
  vi.stubGlobal("fetch", fetchMock);

  const { useAppRuntime } = await import("./use-app-runtime");
  useAppRuntime();
  await h.transport?.sendMessages({
    chatId: "chat-1",
    messages: [],
    trigger: "submit-message",
    messageId: undefined,
    abortSignal: undefined,
  });

  expect(fetchMock.mock.calls[0]?.[0]).toBe(url);
});
