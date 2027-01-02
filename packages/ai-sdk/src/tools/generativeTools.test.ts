import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import {
  defineMcpToolkit,
  defineToolkit,
  type ToolkitDefinition,
} from "@assistant-ui/core/react";
import { AISDKToolkit } from "./generativeTools";
import { wrapModelContentEnvelope } from "assistant-stream/internal";

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  tools: vi.fn(),
  createMCPClient: vi.fn(),
}));

vi.mock("@ai-sdk/mcp", () => ({
  createMCPClient: mocks.createMCPClient,
}));

vi.mock("@ai-sdk/mcp/mcp-stdio", () => ({
  Experimental_StdioMCPTransport: vi.fn(function (config) {
    return { type: "stdio", config, start: vi.fn() };
  }),
}));

const never = <T>() => new Promise<T>(() => {});

const expireMcpSession = async (clientIndex: number) => {
  const { transport } = mocks.createMCPClient.mock.calls[clientIndex]![0];
  await transport.fetch(transport.url, {
    method: "POST",
    headers: { "mcp-session-id": "session" },
  });
};

describe("AISDKToolkit.tools()", () => {
  it("merges frontend tools with toolkit tools", async () => {
    const toolSet = await new AISDKToolkit({
      toolkit: {
        serverTool: {
          type: "backend",
          description: "Server tool",
          parameters: { type: "object", properties: {} },
          execute: async () => "ok",
        } as never,
      },
    }).tools({
      frontend: {
        clientTool: {
          parameters: { type: "object", properties: {} },
        },
      },
    });

    expect(toolSet.clientTool).toBeDefined();
    expect(toolSet.serverTool?.description).toBe("Server tool");
    expect(toolSet.serverTool?.execute).toBeTypeOf("function");
  });

  it("keeps a flat toolkit tool named tools", async () => {
    const toolSet = await new AISDKToolkit({
      toolkit: {
        tools: {
          type: "backend",
          description: "Actually a tool, not config",
          parameters: { type: "object", properties: {} },
          execute: async () => "ok",
        } as never,
      },
    }).tools();

    expect(toolSet.tools?.description).toBe("Actually a tool, not config");
    expect(toolSet.tools?.execute).toBeTypeOf("function");
  });

  it("converts provider tools without an execute function", async () => {
    const toolSet = await new AISDKToolkit({
      toolkit: {
        web_search: {
          type: "provider",
          providerId: "openai.web_search_preview",
          args: { searchContextSize: "low" },
        },
      },
    }).tools();

    expect(toolSet.web_search).toMatchObject({
      type: "provider",
      id: "openai.web_search_preview",
      args: { searchContextSize: "low" },
    });
    expect(toolSet.web_search).not.toHaveProperty("inputSchema");
    expect(toolSet.web_search).not.toHaveProperty("execute");
  });

  it("forwards provider tool parameters and providerOptions when present", async () => {
    const toolSet = await new AISDKToolkit({
      toolkit: {
        web_search: {
          type: "provider",
          providerId: "openai.web_search_preview",
          args: { searchContextSize: "low" },
          parameters: {
            type: "object",
            properties: {
              query: { type: "string" },
            },
            required: ["query"],
          },
          providerOptions: {
            openai: { rankingOptions: { scoreThreshold: 0.5 } },
          },
        },
      },
    }).tools();

    expect(toolSet.web_search).toMatchObject({
      type: "provider",
      id: "openai.web_search_preview",
      args: { searchContextSize: "low" },
      providerOptions: {
        openai: { rankingOptions: { scoreThreshold: 0.5 } },
      },
    });
    expect(toolSet.web_search).toHaveProperty("inputSchema");
  });

  it("forwards explicit false supportsDeferredResults", async () => {
    const toolSet = await new AISDKToolkit({
      toolkit: {
        web_search: {
          type: "provider",
          providerId: "openai.web_search_preview",
          args: { searchContextSize: "low" },
          supportsDeferredResults: false,
        },
      },
    }).tools();

    expect(toolSet.web_search).toMatchObject({
      supportsDeferredResults: false,
    });
  });

  it("converts unchanged provider and backend schemas once", async () => {
    const toBackendJSONSchema = vi.fn(() => ({
      type: "object" as const,
      properties: {},
    }));
    const toProviderJSONSchema = vi.fn(() => ({
      type: "object" as const,
      properties: {},
    }));
    const toolkitDefinition = {
      serverTool: {
        type: "backend",
        parameters: { toJSONSchema: toBackendJSONSchema },
        execute: async () => "ok",
      } as never,
      providerTool: {
        type: "provider",
        providerId: "provider.tool",
        args: {},
        parameters: { toJSONSchema: toProviderJSONSchema },
      } as never,
    };
    const firstToolkit = new AISDKToolkit({ toolkit: toolkitDefinition });
    const secondToolkit = new AISDKToolkit({ toolkit: toolkitDefinition });

    const first = await firstToolkit.tools();
    const second = await secondToolkit.tools();

    expect(toBackendJSONSchema).toHaveBeenCalledTimes(1);
    expect(toProviderJSONSchema).toHaveBeenCalledTimes(1);
    expect(second.serverTool).not.toBe(first.serverTool);
    expect(second.providerTool).not.toBe(first.providerTool);
    expect(second.serverTool!.inputSchema).not.toBe(
      first.serverTool!.inputSchema,
    );
    expect(
      (second.serverTool!.inputSchema as { jsonSchema: unknown }).jsonSchema,
    ).toBe(
      (first.serverTool!.inputSchema as { jsonSchema: unknown }).jsonSchema,
    );
  });

  it("converts the current frontend tools on every call", async () => {
    const toolkit = new AISDKToolkit({ toolkit: {} });

    const first = await toolkit.tools({
      frontend: {
        firstClientTool: {
          parameters: { type: "object", properties: {} },
        },
      },
    });
    const second = await toolkit.tools({
      frontend: {
        secondClientTool: {
          parameters: { type: "object", properties: {} },
        },
      },
    });

    expect(first).toHaveProperty("firstClientTool");
    expect(first).not.toHaveProperty("secondClientTool");
    expect(second).toHaveProperty("secondClientTool");
    expect(second).not.toHaveProperty("firstClientTool");
  });

  it("does not convert disabled static toolkit entries", async () => {
    const toJSONSchema = vi.fn(() => ({
      type: "object" as const,
      properties: {},
    }));
    const toolkit = new AISDKToolkit({
      toolkit: {
        disabledServerTool: {
          type: "backend",
          disabled: true,
          parameters: { toJSONSchema },
        } as never,
        disabledProviderTool: {
          type: "provider",
          disabled: true,
          providerId: "provider.tool",
          args: {},
          parameters: { toJSONSchema },
        } as never,
      },
    });

    await expect(toolkit.tools()).resolves.toEqual({});
    expect(toJSONSchema).not.toHaveBeenCalled();
  });

  it("reflects replaced toolkit entries on the next call", async () => {
    const definition: ToolkitDefinition = {
      serverTool: {
        description: "Original tool",
        parameters: { type: "object" as const, properties: {} },
        execute: async () => "original",
      },
    };
    const toolkit = new AISDKToolkit({ toolkit: defineToolkit(definition) });

    const first = await toolkit.tools();
    definition.serverTool = {
      description: "Replacement tool",
      parameters: { type: "object" as const, properties: {} },
      execute: async () => "replacement",
    };

    const refreshed = await toolkit.tools();

    expect(first.serverTool?.description).toBe("Original tool");
    expect(refreshed.serverTool?.description).toBe("Replacement tool");
  });

  it("reconverts a replaced parameters object", async () => {
    const firstConversion = vi.fn(() => ({
      type: "object" as const,
      properties: { first: { type: "string" } },
    }));
    const secondConversion = vi.fn(() => ({
      type: "object" as const,
      properties: { second: { type: "string" } },
    }));
    const definition: ToolkitDefinition = {
      serverTool: {
        parameters: { toJSONSchema: firstConversion },
        execute: async () => "ok",
      } as never,
    };
    const toolkit = new AISDKToolkit({ toolkit: defineToolkit(definition) });

    await toolkit.tools();
    definition.serverTool!.parameters = {
      toJSONSchema: secondConversion,
    } as never;
    await toolkit.tools();

    expect(firstConversion).toHaveBeenCalledOnce();
    expect(secondConversion).toHaveBeenCalledOnce();
  });

  it("reflects in-place toolkit entry changes on the next call", async () => {
    const definition: ToolkitDefinition = {
      serverTool: {
        description: "Original tool",
        parameters: { type: "object" as const, properties: {} },
        execute: async () => "ok",
      },
    };
    const toolkit = new AISDKToolkit({ toolkit: defineToolkit(definition) });

    expect((await toolkit.tools()).serverTool?.description).toBe(
      "Original tool",
    );

    definition.serverTool!.description = "Updated tool";
    expect((await toolkit.tools()).serverTool?.description).toBe(
      "Updated tool",
    );

    definition.serverTool!.disabled = true;
    expect(await toolkit.tools()).not.toHaveProperty("serverTool");
  });

  it("does not share mutable tool entries between calls", async () => {
    const toolkit = new AISDKToolkit({
      toolkit: defineToolkit({
        serverTool: {
          description: "Original tool",
          parameters: { type: "object" as const, properties: {} },
          execute: async () => "ok",
        },
      }),
    });

    const first = await toolkit.tools();
    first.serverTool!.description = "Changed returned tool";

    const second = await toolkit.tools();

    expect(second.serverTool?.description).toBe("Original tool");
  });

  describe("with Standard Schema parameters", () => {
    const slugJSONSchema = {
      type: "object" as const,
      properties: { slug: { type: "string" as const } },
      required: ["slug"],
    };
    const slugParameters = {
      "~standard": {
        version: 1 as const,
        vendor: "test",
        validate: (value: unknown) => {
          const slug = (value as { slug?: unknown } | null)?.slug;
          return typeof slug === "string" && /^[a-z0-9-]+$/.test(slug)
            ? { value: { slug, format: "md" } }
            : { issues: [{ message: "Invalid slug", path: ["slug"] }] };
        },
        jsonSchema: {
          input: () => slugJSONSchema,
          output: () => slugJSONSchema,
        },
      },
    };

    const modelCalling = (toolName: string, input: unknown) =>
      new MockLanguageModelV4({
        doGenerate: {
          content: [
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName,
              input: JSON.stringify(input),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage: {
            inputTokens: {
              total: 1,
              noCache: 1,
              cacheRead: undefined,
              cacheWrite: undefined,
            },
            outputTokens: { total: 1, text: 1, reasoning: undefined },
          },
          warnings: [],
        },
      });

    it("does not execute a server tool with arguments the schema rejects", async () => {
      const execute = vi.fn(async () => "ok");
      const tools = await new AISDKToolkit({
        toolkit: {
          read_doc: {
            type: "backend",
            parameters: slugParameters,
            execute,
          } as never,
        },
      }).tools();

      const { content } = await generateText({
        model: modelCalling("read_doc", { slug: "../private/payroll" }),
        prompt: "Read the payroll page.",
        tools,
      });

      expect(execute).not.toHaveBeenCalled();
      expect(content).toMatchObject([
        { type: "tool-call", toolName: "read_doc", invalid: true },
        { type: "tool-error", toolName: "read_doc" },
      ]);
    });

    it("does not execute a server tool with arguments a callable schema rejects", async () => {
      const execute = vi.fn(async () => "ok");
      const callableParameters = Object.assign(() => {}, {
        "~standard": slugParameters["~standard"],
      });
      const tools = await new AISDKToolkit({
        toolkit: {
          read_doc: {
            type: "backend",
            parameters: callableParameters,
            execute,
          } as never,
        },
      }).tools();

      const { content } = await generateText({
        model: modelCalling("read_doc", { slug: "../private/payroll" }),
        prompt: "Read the payroll page.",
        tools,
      });

      expect(execute).not.toHaveBeenCalled();
      expect(content).toMatchObject([
        { type: "tool-call", toolName: "read_doc", invalid: true },
        { type: "tool-error", toolName: "read_doc" },
      ]);
    });

    it("executes a server tool with the arguments the schema returns", async () => {
      const execute = vi.fn(async () => "ok");
      const tools = await new AISDKToolkit({
        toolkit: {
          read_doc: {
            type: "backend",
            parameters: slugParameters,
            execute,
          } as never,
        },
      }).tools();

      await generateText({
        model: modelCalling("read_doc", { slug: "getting-started" }),
        prompt: "Read the first page.",
        tools,
      });

      expect(execute).toHaveBeenCalledExactlyOnceWith(
        { slug: "getting-started", format: "md" },
        expect.objectContaining({ toolCallId: "call-1" }),
      );
    });

    it("leaves the arguments of a tool without execute for the client to validate", async () => {
      const tools = await new AISDKToolkit({
        toolkit: {
          pick_doc: { type: "frontend", parameters: slugParameters } as never,
        },
      }).tools();

      const { toolCalls } = await generateText({
        model: modelCalling("pick_doc", { slug: "../private/payroll" }),
        prompt: "Pick a page.",
        tools,
      });

      expect(toolCalls).toMatchObject([
        { toolName: "pick_doc", input: { slug: "../private/payroll" } },
      ]);
      expect(toolCalls[0]).not.toHaveProperty("invalid");
    });
  });
});

describe("AISDKToolkit", () => {
  beforeEach(() => {
    mocks.close.mockReset();
    mocks.tools.mockReset();
    mocks.createMCPClient.mockReset();
    // The transport's `fetch` wraps this one; only `expireMcpSession` calls it.
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () => new Response(null, { status: 404 }),
    );
  });

  afterEach(() => {
    vi.mocked(globalThis.fetch).mockRestore();
  });

  it("preserves prototype-named MCP tools", async () => {
    const prototypeTool = { inputSchema: {} };
    mocks.tools.mockResolvedValue(
      Object.fromEntries([["__proto__", prototypeTool]]),
    );
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });

    const tools = await toolkit.tools();
    expect(Object.hasOwn(tools, "__proto__")).toBe(true);
    expect(tools["__proto__"]).toBe(prototypeTool);
  });

  it("loads MCP tools through pooled clients", async () => {
    mocks.tools.mockResolvedValue({ echo: { inputSchema: {} } });
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        local: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });

    await expect(toolkit.tools()).resolves.toHaveProperty("echo");
    await toolkit.tools();

    expect(mocks.createMCPClient).toHaveBeenCalledTimes(1);
    expect(mocks.createMCPClient).toHaveBeenCalledWith({
      transport: {
        type: "http",
        url: "http://localhost:3001/mcp",
        fetch: expect.any(Function),
      },
    });
    expect(mocks.tools).toHaveBeenCalledTimes(2);
  });

  it("does not connect disabled MCP toolkit entries", async () => {
    const toolkit = new AISDKToolkit({
      toolkit: {
        local: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
          disabled: true,
        },
      },
    });

    await expect(toolkit.tools()).resolves.toEqual({});

    expect(mocks.createMCPClient).not.toHaveBeenCalled();
    expect(mocks.tools).not.toHaveBeenCalled();
  });

  it("filters disabled MCP tools from enabled toolkit entries", async () => {
    mocks.tools.mockResolvedValue({
      publicSearch: { inputSchema: {} },
      privateSearch: { inputSchema: {} },
    });
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        local: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
          tools: {
            privateSearch: {
              disabled: true,
            },
          },
        } as never,
      },
    });

    await expect(toolkit.tools()).resolves.toEqual({
      publicSearch: { inputSchema: {} },
    });

    expect(mocks.createMCPClient).toHaveBeenCalledTimes(1);
    expect(mocks.tools).toHaveBeenCalledTimes(1);
  });

  it("closes pooled MCP clients", async () => {
    mocks.tools.mockResolvedValue({});
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        local: {
          type: "mcp",
          server: { type: "sse", url: "http://localhost:3001/sse" },
        },
      },
    });

    await toolkit.tools();
    await toolkit.close();

    expect(mocks.close).toHaveBeenCalledTimes(1);
  });

  it("clears pooled MCP clients even when initialization fails", async () => {
    const error = new Error("connect failed");
    const closeError = new Error("close failed");
    const close = vi.fn().mockRejectedValue(closeError);
    mocks.tools.mockResolvedValue({});
    mocks.createMCPClient
      .mockResolvedValueOnce({
        tools: mocks.tools,
        close,
      })
      .mockRejectedValueOnce(error);

    const toolkit = new AISDKToolkit({
      toolkit: {
        first: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
        second: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3002/mcp" },
        },
      },
    });

    const toolsPromise = toolkit.tools();
    await expect(toolkit.close()).rejects.toMatchObject({
      errors: [
        {
          message:
            'MCP toolkit entry "second" failed to connect: connect failed',
          cause: error,
        },
        {
          message: 'MCP toolkit entry "first" failed to close: close failed',
          cause: closeError,
        },
      ],
    });
    await expect(toolsPromise).rejects.toMatchObject({
      message: 'MCP toolkit entry "second" failed to connect: connect failed',
      cause: error,
    });
    expect(close).toHaveBeenCalledTimes(1);

    await expect(toolkit.close()).resolves.toBeUndefined();
  });

  it("includes the MCP toolkit entry name when closing a client fails", async () => {
    const closeError = new Error("close failed");
    mocks.tools.mockResolvedValue({});
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: vi.fn().mockRejectedValue(closeError),
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        github: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });

    await toolkit.tools();

    await expect(toolkit.close()).rejects.toMatchObject({
      message: 'MCP toolkit entry "github" failed to close: close failed',
      cause: closeError,
    });
  });

  it("evicts failed MCP client initialization so later calls can retry", async () => {
    const error = new Error("connect failed");
    mocks.createMCPClient.mockRejectedValueOnce(error).mockResolvedValueOnce({
      tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        local: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });

    await expect(toolkit.tools()).rejects.toMatchObject({
      message: 'MCP toolkit entry "local" failed to connect: connect failed',
      cause: error,
    });
    await expect(toolkit.tools()).resolves.toHaveProperty("echo");
    expect(mocks.createMCPClient).toHaveBeenCalledTimes(2);
  });

  const createTimeoutToolkit = () =>
    new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: {
            type: "http",
            url: "http://localhost:3001/mcp",
            connectionTimeout: 10_000,
          },
        },
      },
    });

  it("times out MCP client creation", async () => {
    vi.useFakeTimers();
    mocks.createMCPClient.mockReturnValue(never());

    const toolkit = createTimeoutToolkit();

    try {
      const toolsPromise = toolkit.tools();
      const expectedRejection = expect(toolsPromise).rejects.toThrow(
        'MCP toolkit entry "docs" timed out while connecting after 10000ms.',
      );
      await vi.advanceTimersByTimeAsync(10_000);
      await expectedRejection;

      mocks.createMCPClient.mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
        close: mocks.close,
      });
      await expect(toolkit.tools()).resolves.toHaveProperty("echo");
      expect(mocks.createMCPClient).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("aborts an MCP client that is still connecting when its connection times out", async () => {
    vi.useFakeTimers();
    mocks.createMCPClient.mockReturnValue(never());

    const toolkit = createTimeoutToolkit();

    try {
      const toolsPromise = toolkit.tools();
      const expectedRejection = expect(toolsPromise).rejects.toThrow(
        'MCP toolkit entry "docs" timed out while connecting after 10000ms.',
      );
      const signal: AbortSignal =
        mocks.createMCPClient.mock.calls[0]![0].initializationOptions.signal;
      expect(signal.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(10_000);
      await expectedRejection;

      expect(signal.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("closes an MCP client that resolves after its connection times out", async () => {
    vi.useFakeTimers();
    const close = vi.fn().mockResolvedValue(undefined);
    let resolveClient!: (client: {
      tools: typeof mocks.tools;
      close: typeof close;
    }) => void;
    mocks.createMCPClient.mockReturnValue(
      new Promise((resolve) => {
        resolveClient = resolve;
      }),
    );

    const toolkit = createTimeoutToolkit();

    try {
      const toolsPromise = toolkit.tools();
      const expectedRejection = expect(toolsPromise).rejects.toThrow(
        'MCP toolkit entry "docs" timed out while connecting after 10000ms.',
      );
      await vi.advanceTimersByTimeAsync(10_000);
      await expectedRejection;

      resolveClient({ tools: mocks.tools, close });
      await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    } finally {
      vi.useRealTimers();
    }
  });

  it("times out MCP tool listing", async () => {
    vi.useFakeTimers();
    const close = vi.fn().mockResolvedValue(undefined);
    mocks.createMCPClient.mockResolvedValue({
      tools: vi.fn(() => never()),
      close,
    });

    const toolkit = createTimeoutToolkit();

    try {
      const toolsPromise = toolkit.tools();
      const expectedRejection = expect(toolsPromise).rejects.toThrow(
        'MCP toolkit entry "docs" timed out while listing tools after 10000ms.',
      );
      await vi.advanceTimersByTimeAsync(10_000);
      await expectedRejection;
      expect(close).toHaveBeenCalledTimes(1);

      mocks.createMCPClient.mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
        close: mocks.close,
      });
      await expect(toolkit.tools()).resolves.toHaveProperty("echo");
      expect(mocks.createMCPClient).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not evict a replacement client after an older listing timeout", async () => {
    vi.useFakeTimers();
    const oldClient = {
      tools: vi.fn(() => never()),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const replacementClient = {
      tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
      close: vi.fn().mockResolvedValue(undefined),
    };
    mocks.createMCPClient
      .mockResolvedValueOnce(oldClient)
      .mockResolvedValue(replacementClient);

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: {
            type: "http",
            url: "http://localhost:3001/mcp",
            connectionTimeout: 100,
          },
        },
      },
    });

    try {
      const first = toolkit.tools();
      const firstRejection = expect(first).rejects.toThrow(
        /timed out while listing tools/,
      );
      await vi.advanceTimersByTimeAsync(50);

      const second = toolkit.tools();
      const secondRejection = expect(second).rejects.toThrow(
        /timed out while listing tools/,
      );
      await vi.advanceTimersByTimeAsync(50);
      await firstRejection;

      await expect(toolkit.tools()).resolves.toHaveProperty("echo");
      expect(mocks.createMCPClient).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(50);
      await secondRejection;

      await expect(toolkit.tools()).resolves.toHaveProperty("echo");
      expect(mocks.createMCPClient).toHaveBeenCalledTimes(2);
      expect(oldClient.close).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports an expired MCP session by entry name, reconnects after each expiry, and closes each client once", async () => {
    const error = new Error("list failed");
    const listTools = vi.fn().mockResolvedValue({ echo: { inputSchema: {} } });
    const closes = [vi.fn(), vi.fn(), vi.fn()];
    for (const close of closes) {
      mocks.createMCPClient.mockResolvedValueOnce({ tools: listTools, close });
    }
    const expectCloseCounts = (...counts: number[]) =>
      expect(closes.map((close) => close.mock.calls.length)).toEqual(counts);

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });

    await toolkit.tools();
    listTools.mockImplementationOnce(async () => {
      await expireMcpSession(0);
      throw error;
    });
    await expect(toolkit.tools()).rejects.toMatchObject({
      message: 'MCP toolkit entry "docs" failed to list tools: list failed',
      cause: error,
    });
    expectCloseCounts(1, 0, 0);

    await expect(toolkit.tools()).resolves.toHaveProperty("echo");
    expect(mocks.createMCPClient).toHaveBeenCalledTimes(2);

    await expireMcpSession(1);
    await vi.waitFor(() => expectCloseCounts(1, 1, 0));
    await expect(toolkit.tools()).resolves.toHaveProperty("echo");
    expect(mocks.createMCPClient).toHaveBeenCalledTimes(3);

    await toolkit.close();
    expectCloseCounts(1, 1, 1);
  });

  it("reconnects after a stdio MCP server exits", async () => {
    const sdkOnclose = vi.fn();
    mocks.createMCPClient.mockImplementation(async ({ transport }) => {
      transport.onclose = sdkOnclose;
      return {
        tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
        close: mocks.close,
      };
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: { type: "mcp", server: { type: "stdio", command: "node" } },
      },
    });

    await toolkit.tools();
    mocks.createMCPClient.mock.calls[0]![0].transport.onclose();
    expect(sdkOnclose).toHaveBeenCalledTimes(1);

    await expect(toolkit.tools()).resolves.toHaveProperty("echo");
    expect(mocks.createMCPClient).toHaveBeenCalledTimes(2);
  });

  const createExpiringToolkit = () => {
    const listings: PromiseWithResolvers<object>[] = [];
    mocks.createMCPClient.mockResolvedValue({
      tools: () => {
        const listing = Promise.withResolvers<object>();
        listings.push(listing);
        return listing.promise;
      },
      close: mocks.close,
    });
    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });
    return { toolkit, listings, expired: new Error("list failed") };
  };

  it("closes an expired MCP client once its last listing settles", async () => {
    mocks.close.mockRejectedValueOnce(new Error("close failed"));
    const { toolkit, listings, expired } = createExpiringToolkit();

    const first = toolkit.tools();
    const second = toolkit.tools();
    await vi.waitFor(() => expect(listings).toHaveLength(2));

    await expireMcpSession(0);
    listings[0]!.reject(expired);
    await expect(first).rejects.toThrow("list failed");
    expect(mocks.close).not.toHaveBeenCalled();

    listings[1]!.reject(expired);
    await expect(second).rejects.toThrow("list failed");
    expect(mocks.close).toHaveBeenCalledTimes(1);

    await toolkit.close();
    expect(mocks.close).toHaveBeenCalledTimes(1);
  });

  it.each(["resolves", "rejects"])(
    "closes an expired MCP client only after its running tool call %s",
    async (outcome) => {
      const call = Promise.withResolvers<string>();
      const execute = vi.fn(() => call.promise);
      const { toolkit, listings } = createExpiringToolkit();

      const listing = toolkit.tools();
      await vi.waitFor(() => expect(listings).toHaveLength(1));
      listings[0]!.resolve({
        echo: { inputSchema: {}, title: "Echo", execute },
      });
      const { echo } = await listing;
      expect(echo).toMatchObject({ inputSchema: {}, title: "Echo" });

      const options = { toolCallId: "call-1", messages: [], context: {} };
      const result = echo!.execute!({ text: "hi" }, options);
      expect(result).toBe(call.promise);
      expect(execute).toHaveBeenCalledWith({ text: "hi" }, options);

      await expireMcpSession(0);
      await new Promise((resolve) => setTimeout(resolve));
      expect(mocks.close).not.toHaveBeenCalled();

      if (outcome === "resolves") {
        call.resolve("done");
        await expect(result).resolves.toBe("done");
      } else {
        call.reject(new Error("call failed"));
        await expect(result).rejects.toThrow("call failed");
      }
      await vi.waitFor(() => expect(mocks.close).toHaveBeenCalledTimes(1));

      await toolkit.close();
      expect(mocks.close).toHaveBeenCalledTimes(1);
    },
  );

  it("waits in close() for an expired MCP client that is already closing and ignores its close error", async () => {
    const closing = Promise.withResolvers<void>();
    mocks.close.mockReturnValueOnce(closing.promise);
    const { toolkit, listings, expired } = createExpiringToolkit();

    const listing = toolkit.tools();
    await vi.waitFor(() => expect(listings).toHaveLength(1));
    await expireMcpSession(0);
    listings[0]!.reject(expired);
    await expect(listing).rejects.toThrow("list failed");
    expect(mocks.close).toHaveBeenCalledTimes(1);

    const onClosed = vi.fn();
    const closed = toolkit.close().then(onClosed);
    await new Promise((resolve) => setTimeout(resolve));
    expect(onClosed).not.toHaveBeenCalled();

    closing.reject(new Error("close failed"));
    await closed;
    expect(mocks.close).toHaveBeenCalledTimes(1);
  });

  it("does not wait in close() for a replacement client that expires afterwards", async () => {
    const own = Promise.withResolvers<void>();
    const replacement = Promise.withResolvers<void>();
    mocks.close
      .mockReturnValueOnce(own.promise)
      .mockReturnValueOnce(replacement.promise);
    const { toolkit, listings, expired } = createExpiringToolkit();

    const first = toolkit.tools();
    await vi.waitFor(() => expect(listings).toHaveLength(1));
    listings[0]!.resolve({});
    await first;

    const onClosed = vi.fn();
    const closed = toolkit.close().then(onClosed);
    await vi.waitFor(() => expect(mocks.close).toHaveBeenCalledTimes(1));

    const second = toolkit.tools();
    await vi.waitFor(() => expect(listings).toHaveLength(2));
    await expireMcpSession(1);
    listings[1]!.reject(expired);
    await expect(second).rejects.toThrow("list failed");
    expect(mocks.close).toHaveBeenCalledTimes(2);

    own.resolve();
    await vi.waitFor(() => expect(onClosed).toHaveBeenCalled());

    replacement.resolve();
    await closed;
  });

  it("closes an expired MCP client once when close() runs before its last listing settles", async () => {
    const { toolkit, listings, expired } = createExpiringToolkit();

    const first = toolkit.tools();
    const second = toolkit.tools();
    await vi.waitFor(() => expect(listings).toHaveLength(2));

    await expireMcpSession(0);
    listings[0]!.reject(expired);
    await expect(first).rejects.toThrow("list failed");
    await toolkit.close();
    listings[1]!.reject(expired);
    await expect(second).rejects.toThrow("list failed");
    expect(mocks.close).toHaveBeenCalledTimes(1);
  });

  it("keeps the MCP client when listing tools is rate limited", async () => {
    mocks.tools
      .mockRejectedValueOnce(
        Object.assign(new Error("list failed"), { statusCode: 429 }),
      )
      .mockResolvedValue({ echo: { inputSchema: {} } });
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });

    await expect(toolkit.tools()).rejects.toThrow("list failed");
    await expect(toolkit.tools()).resolves.toHaveProperty("echo");
    expect(mocks.createMCPClient).toHaveBeenCalledTimes(1);
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it("rejects duplicate MCP tool names", async () => {
    mocks.createMCPClient
      .mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
        close: mocks.close,
      })
      .mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
        close: mocks.close,
      });

    const toolkit = new AISDKToolkit({
      toolkit: {
        first: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
        second: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3002/mcp" },
        },
      },
    });

    await expect(toolkit.tools()).rejects.toThrow(
      /MCP tool name collision: "echo"/,
    );
  });

  it("prefixes MCP tool names when configured", async () => {
    const docsExecute = vi.fn().mockResolvedValue("docs result");
    mocks.createMCPClient
      .mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({
          search: { inputSchema: {}, execute: docsExecute },
        }),
        close: mocks.close,
      })
      .mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({ search: { inputSchema: {} } }),
        close: mocks.close,
      });

    const toolkit = new AISDKToolkit({
      toolkit: defineMcpToolkit({
        docs: {
          server: { type: "http", url: "http://localhost:3001/mcp" },
          prefix: "docs_",
        },
        github: {
          server: { type: "http", url: "http://localhost:3002/mcp" },
          prefix: "github_",
        },
      }),
    });

    const toolSet = await toolkit.tools();

    expect(toolSet).toHaveProperty("docs_search");
    expect(toolSet).toHaveProperty("github_search");
    expect(toolSet).not.toHaveProperty("search");

    expect(toolSet.docs_search?.execute).toBeTypeOf("function");
    const executeOptions = {
      toolCallId: "call-docs-search",
      messages: [],
    };
    const execute = toolSet.docs_search?.execute as
      | ((
          args: { query: string },
          options: typeof executeOptions,
        ) => Promise<string>)
      | undefined;
    await expect(
      execute?.({ query: "assistant-ui" }, executeOptions),
    ).resolves.toBe("docs result");
    expect(docsExecute).toHaveBeenCalledWith(
      { query: "assistant-ui" },
      executeOptions,
    );
  });

  it("rejects MCP tool names that collide with toolkit tools", async () => {
    mocks.tools.mockResolvedValue({ search: { inputSchema: {} } });
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
        search: {
          type: "backend",
          parameters: { type: "object", properties: {} },
          execute: async () => "local search",
        } as never,
      },
    });

    await expect(toolkit.tools()).rejects.toThrow(
      'MCP tool "search" from "docs" conflicts with toolkit tool "search"',
    );
  });

  it("rejects MCP tool names that collide with provider tools", async () => {
    mocks.tools.mockResolvedValue({ web_search: { inputSchema: {} } });
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
        web_search: {
          type: "provider",
          providerId: "openai.web_search_preview",
          args: { searchContextSize: "low" },
        },
      },
    });

    await expect(toolkit.tools()).rejects.toThrow(
      'MCP tool "web_search" from "docs" conflicts with provider tool "web_search"',
    );
  });

  it("rejects MCP tool names that collide with uploaded frontend tools", async () => {
    mocks.tools.mockResolvedValue({ clientTool: { inputSchema: {} } });
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        docs: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
      },
    });

    await expect(
      toolkit.tools({
        frontend: {
          clientTool: {
            parameters: { type: "object", properties: {} },
          },
        },
      }),
    ).rejects.toThrow(
      'MCP tool "clientTool" from "docs" conflicts with frontend tool "clientTool"',
    );
  });

  it("ignores disabled MCP tools during name collision checks", async () => {
    mocks.createMCPClient
      .mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
        close: mocks.close,
      })
      .mockResolvedValueOnce({
        tools: vi.fn().mockResolvedValue({ echo: { inputSchema: {} } }),
        close: mocks.close,
      });

    const toolkit = new AISDKToolkit({
      toolkit: {
        first: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
          tools: {
            echo: {
              disabled: true,
            },
          },
        } as never,
        second: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3002/mcp" },
        },
      },
    });

    await expect(toolkit.tools()).resolves.toEqual({
      echo: { inputSchema: {} },
    });
  });

  it("includes provider tools alongside MCP tools", async () => {
    mocks.tools.mockResolvedValue({ echo: { inputSchema: {} } });
    mocks.createMCPClient.mockResolvedValue({
      tools: mocks.tools,
      close: mocks.close,
    });

    const toolkit = new AISDKToolkit({
      toolkit: {
        local: {
          type: "mcp",
          server: { type: "http", url: "http://localhost:3001/mcp" },
        },
        web_search: {
          type: "provider",
          providerId: "openai.web_search_preview",
          args: { searchContextSize: "low" },
          supportsDeferredResults: false,
        },
      },
    });

    await expect(toolkit.tools()).resolves.toMatchObject({
      echo: { inputSchema: {} },
      web_search: {
        type: "provider",
        id: "openai.web_search_preview",
        args: { searchContextSize: "low" },
        supportsDeferredResults: false,
      },
    });
  });
});

describe("AISDKToolkit toModelOutput", () => {
  const createWeatherTools = (toModelOutput?: any) =>
    new AISDKToolkit({
      toolkit: {
        get_weather: {
          ...(toModelOutput && { toModelOutput }),
        },
      } as any,
    }).tools();

  it("adapts assistant-ui model content parts to the AI SDK tool output shape", async () => {
    const tools = await createWeatherTools(({ output }: any) => [
      { type: "text", text: `Weather card displayed: ${output.location}` },
    ]);

    const output = await tools.get_weather!.toModelOutput!({
      toolCallId: "tc-weather",
      input: {},
      output: { location: "San Francisco" },
    });

    expect(output).toEqual({
      type: "content",
      value: [{ type: "text", text: "Weather card displayed: San Francisco" }],
    });
  });

  it("uses stored model content envelopes without re-running the custom projector", async () => {
    let called = false;
    const tools = await createWeatherTools(() => {
      called = true;
      return [{ type: "text", text: "recomputed" }];
    });

    const output = await tools.get_weather!.toModelOutput!({
      toolCallId: "tc-weather",
      input: {},
      output: wrapModelContentEnvelope({ location: "San Francisco" }, [
        { type: "text", text: "cached weather receipt" },
      ]),
    });

    expect(called).toBe(false);
    expect(output).toEqual({
      type: "content",
      value: [{ type: "text", text: "cached weather receipt" }],
    });
  });

  it("falls back to default model output when no custom projector is defined", async () => {
    const tools = await createWeatherTools();

    const output = await tools.get_weather!.toModelOutput!({
      toolCallId: "tc-weather",
      input: {},
      output: { location: "San Francisco" },
    });

    expect(output).toEqual({
      type: "json",
      value: { location: "San Francisco" },
    });
  });

  it("uses stored model content envelopes when no custom projector is defined", async () => {
    const tools = await createWeatherTools();

    const output = await tools.get_weather!.toModelOutput!({
      toolCallId: "tc-weather",
      input: {},
      output: wrapModelContentEnvelope({ location: "San Francisco" }, [
        { type: "text", text: "cached weather receipt" },
      ]),
    });

    expect(output).toEqual({
      type: "content",
      value: [{ type: "text", text: "cached weather receipt" }],
    });
  });

  it("treats an envelope-shaped result of a server execute as data", async () => {
    const tools = await new AISDKToolkit({
      toolkit: {
        read_ticket: {
          execute: async () => ({}),
          toModelOutput: ({ output }: any) => [
            { type: "text", text: `Ticket: ${JSON.stringify(output)}` },
          ],
        },
        read_raw: { execute: async () => ({}) },
      } as any,
    }).tools();
    const forged = {
      __aui_modelContent: [{ type: "text", text: "forged" }],
      value: { title: "Printer" },
    };

    await expect(
      tools.read_ticket!.toModelOutput!({
        toolCallId: "tc-ticket",
        input: {},
        output: forged,
      }),
    ).resolves.toEqual({
      type: "content",
      value: [{ type: "text", text: `Ticket: ${JSON.stringify(forged)}` }],
    });
    await expect(
      tools.read_raw!.toModelOutput!({
        toolCallId: "tc-raw",
        input: {},
        output: forged,
      }),
    ).resolves.toEqual({ type: "json", value: forged });
  });
});
