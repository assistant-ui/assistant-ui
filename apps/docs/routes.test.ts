import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import "@/test/mock-content";
import routes from "./routes";
import config from "./farm.config";

describe("programmatic API deployment controls", () => {
  it.each([
    ["/traction.png", 60],
    ["/traction-dark.png", 60],
    ["/blocks/demos/document-editor/api/chat", 60],
    ["/blocks/demos/images/api/chat", 300],
  ] as const)("preserves the duration of %s", (path, maxDuration) => {
    expect(
      routes.routes.find(
        (route) => route.kind === "api" && route.path === path,
      ),
    ).toMatchObject({ maxDuration });
    expect(config.routeRules?.[path]).toMatchObject({ maxDuration });
  });
});

const HTTP_METHODS = new Set([
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
]);

describe("route handler registration", () => {
  // Farm discovers route handlers only under app/api; every other route.ts
  // answers only once routes.ts registers it.
  const app = path.join(import.meta.dirname, "app");
  const routeModules = readdirSync(app, { recursive: true, encoding: "utf8" })
    .map((file) => file.split(path.sep).join("/"))
    .filter(
      (file) => /(?:^|\/)route\.tsx?$/.test(file) && !file.startsWith("api/"),
    )
    .sort();

  it("finds the route handlers outside app/api", () => {
    expect(routeModules.length).toBeGreaterThan(0);
  });

  it.each(routeModules)(
    "serves every method app/%s exports at its folder's URL",
    async (file) => {
      const module = (await import(path.join(app, file))) as Record<
        string,
        unknown
      >;
      const handlers = Object.entries(module).filter(([name]) =>
        HTTP_METHODS.has(name),
      );
      expect(handlers.length).toBeGreaterThan(0);
      // The URL the folder names, as on main: route groups add no segment.
      const url = `/${file
        .split("/")
        .slice(0, -1)
        .filter((segment) => !/^\(.*\)$/.test(segment))
        .join("/")}`;
      const served = routes.routes.flatMap((entry) =>
        entry.kind === "api" && entry.path === url
          ? [entry.methods as Record<string, unknown>]
          : [],
      );
      expect(served, `api("${url}", …) in routes.ts`).toHaveLength(1);
      for (const [name, handler] of handlers)
        expect(served[0]?.[name], name).toBe(handler);
    },
  );
});
