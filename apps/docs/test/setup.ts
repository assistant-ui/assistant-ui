import { vi } from "vitest";

vi.mock("@farm.js/core/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/cache")>()),
  unstable_cache: <T>(fn: T) => fn,
}));
