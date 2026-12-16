import { PluginManager } from "@farm.js/core/plugin";
import { expect, it, vi } from "vitest";
import runtime from "../farm.runtime";
import { captureRequestError } from "./posthog-server";

vi.mock("./posthog-server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./posthog-server")>()),
  captureRequestError: vi.fn(),
}));

it.each(["throw", "handled"] as const)(
  "reports a %s request error through Farm with its route and privacy headers",
  async (mode) => {
    const manager = new PluginManager({
      config: {},
      isDev: false,
      isProd: true,
    });
    manager.addPlugins(runtime.plugins);
    const error = new Error("Request failed.");
    const request = new Request(
      "https://www.assistant-ui.com/api/chat?prompt=private",
      {
        method: "POST",
        headers: { "sec-gpc": "1", "x-vercel-ip-country": "DE" },
      },
    );
    try {
      const operation = manager.runRuntimeRequest(
        request,
        async (_request, scope) => {
          if (mode === "throw") throw error;
          await scope.reportError(error);
          return new Response("Failed", { status: 500 });
        },
        {
          kind: "api",
          route: { pathname: "/api/chat", pattern: "/api/[slug]" },
        },
      );
      if (mode === "throw") await expect(operation).rejects.toBe(error);
      else expect((await operation).status).toBe(500);
      expect(captureRequestError).toHaveBeenCalledExactlyOnceWith(
        error,
        {
          path: "/api/chat",
          method: "POST",
          headers: { "sec-gpc": "1", "x-vercel-ip-country": "DE" },
        },
        {
          routerKind: "Farm",
          routePath: "/api/[slug]",
          routeType: "route",
        },
      );
    } finally {
      await manager.closeRuntime();
    }
  },
);

it("does not report a successful response", async () => {
  const manager = new PluginManager({ config: {}, isDev: false, isProd: true });
  manager.addPlugins(runtime.plugins);
  try {
    const response = await manager.runRuntimeRequest(
      new Request("https://www.assistant-ui.com/docs"),
      () => new Response("Docs"),
    );
    expect(await response.text()).toBe("Docs");
    expect(captureRequestError).not.toHaveBeenCalled();
  } finally {
    await manager.closeRuntime();
  }
});
