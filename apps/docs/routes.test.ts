import { readFileSync, readdirSync } from "node:fs";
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
  const registry = readFileSync(
    path.join(import.meta.dirname, "routes.ts"),
    "utf8",
  );

  it("finds the route handlers outside app/api", () => {
    expect(routeModules.length).toBeGreaterThan(0);
  });

  it.each(routeModules)("registers app/%s in routes.ts", (file) => {
    expect(registry).toContain(`from "./app/${file.replace(/\.tsx?$/, "")}"`);
  });

  it.each(routeModules)(
    "app/%s exports only methods routes.ts passes on",
    (file) => {
      expect(readFileSync(path.join(app, file), "utf8")).not.toMatch(
        /export\s+(?:async\s+function|function|const)\s+(?:PUT|PATCH|DELETE|OPTIONS)\b/,
      );
    },
  );
});
