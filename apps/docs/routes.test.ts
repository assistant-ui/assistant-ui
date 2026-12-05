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
