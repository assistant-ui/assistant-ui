import { expect, it, vi } from "vitest";
import { createTapRoot } from "../core/createTapRoot";
import { useContextProvider } from "../core/context";

// React without createContext, as React 19's react-server build is (a
// Server Components runtime such as a Next.js route handler).
vi.mock("react", async (importOriginal) => {
  const { createContext: _, ...react } = (
    await importOriginal<{ default: Record<string, unknown> }>()
  ).default;
  return { ...react, default: react };
});

it("makes a context tap reads where React has no createContext", async () => {
  const { createContext, use, useContext } = await import("./index");
  const context = createContext("default");
  const root = createTapRoot(function Root() {
    return {
      fallback: useContext(context),
      provided: useContextProvider(context, "provided", () => use(context)),
    };
  });

  expect(root.getValue()).toEqual({
    fallback: "default",
    provided: "provided",
  });
  root.unmount();
});
