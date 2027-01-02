// @vitest-environment jsdom

import type { AttachmentAdapter } from "@assistant-ui/react";
import type { UIMessage } from "ai";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { isConsentRequired } from "@/lib/consent";
import type { SessionState } from "@/lib/session";
import { useDocsChatRuntime, useDocsCloud } from "./chat-runtime";

const useChatRuntime = vi.hoisted(() =>
  vi.fn((_options: unknown) => ({
    thread: { getModelContext: () => ({ config: mocks.config }) },
  })),
);
const refreshDemoUsage = vi.hoisted(() => vi.fn());
const mocks = vi.hoisted(() => ({
  session: { status: "loading" } as SessionState,
  config: {} as { modelName?: string },
}));

vi.mock("@assistant-ui/ai-sdk", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useChatRuntime,
  AssistantChatTransport: class {
    options: unknown;
    constructor(options: unknown) {
      this.options = options;
    }
  },
}));

vi.mock("@/lib/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session")>()),
  useSession: () => mocks.session,
}));

vi.mock("@/lib/demo-usage-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/demo-usage-client")>()),
  refreshDemoUsage,
}));

const baseUrl = "https://cloud.test";
const refreshTokenKey = `aui:refresh_token:${baseUrl}`;

const installLocalStorage = (withRefreshToken: boolean) => {
  const values = new Map<string, string>();
  if (withRefreshToken) {
    values.set(
      refreshTokenKey,
      JSON.stringify({ token: "anonymous-refresh", expires_at: "2099-01-01" }),
    );
  }
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  } as Storage);
};

// The claim is cached per signed-in visitor for the page's lifetime, so each
// case signs in as its own visitor rather than reading the previous one's claim.
let visitor = 0;

const signedInSession = (cloudHistory = true): SessionState => ({
  status: "signed-in",
  cloudHistory,
  user: {
    analyticsId: `user_${visitor}`,
    name: "Ada",
    email: `ada${visitor}@test`,
    image: null,
  },
});

const cloudStrategy = (cloud: ReturnType<typeof useDocsCloud>["cloud"]) =>
  (
    cloud.threads as unknown as {
      cloud: { _auth: { strategy: string } };
    }
  ).cloud._auth.strategy;

const options = () =>
  useChatRuntime.mock.calls.at(-1)![0] as Record<string, unknown>;

// The consent region is fetched once per page and cached, so it is loaded here
// rather than through the fetch mock of whichever test renders first.
beforeAll(async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ required: true })),
  );
  await isConsentRequired();
  vi.unstubAllGlobals();
});

afterEach(() => {
  visitor += 1;
  useChatRuntime.mockClear();
  refreshDemoUsage.mockClear();
  mocks.session = { status: "loading" };
  mocks.config = {};
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("switches cloud ownership when account history or identity changes", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(false);
  const { result, rerender } = renderHook(() => useDocsCloud());

  const anonymousCloud = result.current.cloud;
  expect(
    (
      anonymousCloud.threads as unknown as {
        cloud: { _auth: { strategy: string } };
      }
    ).cloud._auth.strategy,
  ).toBe("anon");

  mocks.session = { status: "anonymous" };
  rerender();
  expect(result.current.cloud).toBe(anonymousCloud);

  mocks.session = { status: "disabled" };
  rerender();
  expect(result.current.cloud).toBe(anonymousCloud);

  mocks.session = {
    status: "signed-in",
    cloudHistory: false,
    user: {
      analyticsId: "user_ada",
      name: "Ada",
      email: "ada@test",
      image: null,
    },
  };
  rerender();
  expect(result.current.cloud).toBe(anonymousCloud);

  mocks.session = {
    status: "signed-in",
    cloudHistory: true,
    user: {
      analyticsId: "user_ada",
      name: "Ada",
      email: "ada@test",
      image: null,
    },
  };
  rerender();

  const accountCloud = result.current.cloud;
  const strategy = (
    accountCloud.threads as unknown as {
      cloud: {
        _auth: {
          strategy: string;
          getAuthHeaders(): Promise<Record<string, string> | false>;
        };
      };
    }
  ).cloud._auth;
  expect(strategy.strategy).toBe("jwt");
  expect(accountCloud).not.toBe(anonymousCloud);

  const token = `${btoa("header")}.${btoa(
    JSON.stringify({ exp: 4_102_444_800 }),
  )}.signature`;
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ token }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(strategy.getAuthHeaders()).resolves.toEqual({
    Authorization: `Bearer ${token}`,
  });
  expect(fetchMock).toHaveBeenCalledWith("/api/assistant-token", {
    cache: "no-store",
    credentials: "same-origin",
  });

  mocks.session = {
    status: "signed-in",
    cloudHistory: true,
    user: {
      analyticsId: "user_grace",
      name: "Grace",
      email: "grace@test",
      image: null,
    },
  };
  rerender();
  expect(result.current.cloud).not.toBe(accountCloud);
  expect(cloudStrategy(result.current.cloud)).toBe("jwt");
  expect(fetchMock).toHaveBeenCalledOnce();
});

it("claims a stored anonymous token while switching to account history", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(true);
  mocks.session = signedInSession();
  let resolveClaim!: (response: Response) => void;
  const claimResponse = new Promise<Response>((resolve) => {
    resolveClaim = resolve;
  });
  const fetchMock = vi.fn().mockReturnValue(claimResponse);
  vi.stubGlobal("fetch", fetchMock);

  const { result } = renderHook(() => useDocsCloud());

  expect(cloudStrategy(result.current.cloud)).toBe("jwt");
  expect(result.current.claims).toBe(0);
  expect(fetchMock).toHaveBeenCalledWith("/api/demo/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refresh_token: "anonymous-refresh" }),
    credentials: "same-origin",
  });

  resolveClaim(Response.json({ moved: 2 }));
  await waitFor(() => expect(result.current.claims).toBe(1));

  expect(refreshDemoUsage).toHaveBeenCalledOnce();
  expect(fetchMock).toHaveBeenCalledOnce();
});

it("shares one claim across the surfaces mounted on the same page", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(true);
  mocks.session = signedInSession();
  const fetchMock = vi.fn(() => Promise.resolve(Response.json({ moved: 2 })));
  vi.stubGlobal("fetch", fetchMock);

  const { result } = renderHook(() => ({
    outer: useDocsCloud(),
    nested: useDocsCloud(),
  }));

  await waitFor(() => expect(result.current.outer.claims).toBe(1));
  expect(result.current.nested.claims).toBe(1);
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(refreshDemoUsage).toHaveBeenCalledOnce();
});

it("claims once per visitor across a remount", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(true);
  mocks.session = signedInSession();
  const fetchMock = vi.fn(() => Promise.resolve(Response.json({ moved: 2 })));
  vi.stubGlobal("fetch", fetchMock);

  const first = renderHook(() => useDocsCloud());
  await waitFor(() => expect(first.result.current.claims).toBe(1));
  first.unmount();

  const second = renderHook(() => useDocsCloud());

  await waitFor(() => expect(second.result.current.claims).toBe(1));
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(refreshDemoUsage).toHaveBeenCalledOnce();
});

it("switches without a claim when no anonymous token is stored", () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(false);
  mocks.session = signedInSession();
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  const { result } = renderHook(() => useDocsCloud());

  expect(cloudStrategy(result.current.cloud)).toBe("jwt");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("refreshes the budget without a reload after a claim that moved nothing", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(true);
  mocks.session = signedInSession();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ moved: 0 }))),
  );

  const { result } = renderHook(() => useDocsCloud());

  await waitFor(() => expect(refreshDemoUsage).toHaveBeenCalledOnce());
  expect(result.current.claims).toBe(0);
  expect(cloudStrategy(result.current.cloud)).toBe("jwt");
});

it.each([
  ["network rejection", () => Promise.reject(new Error("network failure"))],
  [
    "bad gateway response",
    () => Promise.resolve(new Response(null, { status: 502 })),
  ],
])(
  "stays on account history after a failed claim from a %s",
  async (_name, response) => {
    vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
    installLocalStorage(true);
    mocks.session = signedInSession();
    const fetchMock = vi.fn(response);
    vi.stubGlobal("fetch", fetchMock);

    const { result, rerender } = renderHook(() => useDocsCloud());

    expect(cloudStrategy(result.current.cloud)).toBe("jwt");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await new Promise((resolve) => setTimeout(resolve, 20));
    rerender();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result.current.claims).toBe(0);
    expect(refreshDemoUsage).not.toHaveBeenCalled();
  },
);

it("does not claim without signed-in cloud history", () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(true);
  mocks.session = signedInSession(false);
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  const { result } = renderHook(() => useDocsCloud());

  expect(cloudStrategy(result.current.cloud)).toBe("anon");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("omits sendAutomaticallyWhen unless the surface opts in", async () => {
  renderHook(() => useDocsChatRuntime());

  expect("sendAutomaticallyWhen" in options()).toBe(false);
});

it("continues after a browser tool but stops when the last step answered", () => {
  renderHook(() => useDocsChatRuntime({ sendAutomatically: true }));
  const shouldContinue = options()
    .sendAutomaticallyWhen as typeof import("ai").lastAssistantMessageIsCompleteWithToolCalls;
  const toolStep: UIMessage["parts"] = [
    { type: "step-start" },
    {
      type: "tool-search_images",
      toolCallId: "c1",
      state: "output-available",
      input: { query: "x" },
      output: [],
    },
  ];
  const message: UIMessage = { id: "a1", role: "assistant", parts: toolStep };
  expect(shouldContinue({ messages: [message] })).toBe(true);
  expect(
    shouldContinue({
      messages: [
        {
          ...message,
          parts: [
            ...toolStep,
            { type: "step-start" },
            { type: "text", text: "Here is what I found." },
          ],
        },
      ],
    }),
  ).toBe(false);
});

it("omits api and cloud when the surface supplies neither", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", "");
  renderHook(() => useDocsChatRuntime());

  expect("cloud" in options()).toBe(false);
  expect(
    (options().transport as { options: { api?: string } }).options.api,
  ).toBe(undefined);
});

it("passes through the api, cloud and adapters a surface supplies", async () => {
  const cloud = {} as never;
  const adapters = { feedback: {}, attachments: {} };

  renderHook(() =>
    useDocsChatRuntime({
      api: "/api/doc/chat",
      cloud,
      adapters: adapters as never,
    }),
  );

  expect(
    (options().transport as { options: { api?: string } }).options.api,
  ).toBe("/api/doc/chat");
  expect(options().cloud).toBe(cloud);
  expect(options().adapters).toEqual(adapters);
});

it("accepts only files the chat models read, and text files that fit a message", async () => {
  renderHook(() => useDocsChatRuntime({ cloud: {} as never }));
  const { attachments } = options().adapters as {
    attachments: AttachmentAdapter;
  };
  expect(attachments.accept).toBe(
    "image/png,image/jpeg,image/gif,image/webp,application/pdf," +
      "text/plain,text/html,text/markdown,text/csv,text/xml,text/json,application/json,text/css," +
      ".txt,.html,.md,.csv,.xml,.json,.css",
  );
  mocks.config = { modelName: "zai/glm-5.3-flash" };
  expect(() =>
    attachments.add({
      file: new File([""], "a.pdf", { type: "application/pdf" }),
    }),
  ).toThrow("GLM-5.3-Flash can't read PDFs");

  await expect(
    attachments.add({
      file: new File(["\\".repeat(6_000)], "a.csv", { type: "text/csv" }),
    }) as Promise<unknown>,
  ).rejects.toThrow("too long");
});

it("asks for the conversation budget only when the surface opts in", async () => {
  renderHook(() => useDocsChatRuntime());
  const plain = options().transport as { options: { body?: unknown } };
  expect(plain.options.body).toBeUndefined();

  renderHook(() => useDocsChatRuntime({ countConversations: true }));
  const counted = options().transport as {
    options: { body?: Record<string, unknown> };
  };
  expect(counted.options.body).toEqual({ countConversations: true });

  renderHook(() =>
    useDocsChatRuntime({ searchDocs: true, countConversations: true }),
  );
  const both = options().transport as {
    options: { body?: Record<string, unknown> };
  };
  expect(both.options.body).toEqual({
    searchDocs: true,
    countConversations: true,
  });
});

it("supplies an anonymous cloud with engagement events off until consent", () => {
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", baseUrl);
  installLocalStorage(false);

  renderHook(() => useDocsChatRuntime());

  const cloud = options().cloud as ReturnType<typeof useDocsCloud>["cloud"];
  expect(cloudStrategy(cloud)).toBe("anon");
  expect(cloud.telemetry.enabled).toBe(true);
  expect(cloud.telemetry.events).toBe(false);
});
