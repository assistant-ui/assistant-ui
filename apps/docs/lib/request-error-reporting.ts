import type {
  FarmPlugin,
  FarmPluginRuntimeErrorEvent,
} from "@farm.js/core/plugin";

export const requestErrorReporting = {
  name: "docs:request-error-reporting",
  runtime: {
    async error({ error, request, route, kind }: FarmPluginRuntimeErrorEvent) {
      const { captureRequestError } = await import("./posthog-server");
      const pathname = new URL(request.url).pathname;
      await captureRequestError(
        error,
        {
          path: pathname,
          method: request.method,
          headers: Object.fromEntries(request.headers),
        },
        {
          routerKind: "Farm",
          routePath: route?.pattern ?? pathname,
          routeType: kind === "api" ? "route" : kind,
        },
      );
    },
  },
} satisfies FarmPlugin;
