// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { lazy, useEffect, type ComponentType } from "react";
import {
  afterAll,
  afterEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { guardLazy } from "@/lib/lazy-component";
import { DemoVariants } from "./demo-variants";
import { ELEMENT_DEMOS } from "./element-demos";

const unmounted = vi.fn();

function Demo({ name }: { name: string }) {
  useEffect(() => () => unmounted(name), [name]);
  return <p>{name} demo</p>;
}
function Broken(): never {
  throw new Error("chunk failed to load");
}

// DemoVariants renders the real ElementDemo, with these variants in its
// registry, guarded at their definition as the real ones are.
const testDemos: Record<string, ComponentType> = {
  "loader/dots": () => <Demo name="loader/dots" />,
  "loader/loading": guardLazy(lazy(() => new Promise<never>(() => undefined))),
  "loader/broken": guardLazy(Broken),
};
Object.assign(ELEMENT_DEMOS, testDemos);
afterAll(() => {
  for (const key of Object.keys(testDemos)) delete ELEMENT_DEMOS[key];
});

afterEach(() => {
  cleanup();
});

const variant = (name: string) => screen.getByRole("button", { name });

const renderVariants = () =>
  render(
    <DemoVariants
      slug="loader"
      replay={false}
      variants={[
        { key: "dots", label: "Dots" },
        { key: "loading", label: "Loading" },
        { key: "broken", label: "Broken" },
      ]}
    />,
  );

describe("DemoVariants", () => {
  it("switches variants at once and stops the previous demo while the next one loads", () => {
    renderVariants();
    expect(screen.getByText("loader/dots demo")).toBeTruthy();

    fireEvent.click(variant("Loading"));

    expect(variant("Loading").getAttribute("aria-pressed")).toBe("true");
    expect(variant("Dots").getAttribute("aria-pressed")).toBe("false");
    expect(unmounted).toHaveBeenCalledWith("loader/dots");
    expect(screen.queryByText("loader/dots demo")).toBeNull();
  });

  it("keeps the variants working when a variant fails to load", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    onTestFinished(() => consoleError.mockRestore());
    renderVariants();

    fireEvent.click(variant("Broken"));
    expect(variant("Broken").getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(variant("Dots"));
    expect(screen.getByText("loader/dots demo")).toBeTruthy();
  });
});
