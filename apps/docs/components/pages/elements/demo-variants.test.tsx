// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { lazy, useEffect } from "react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

const mocks = vi.hoisted(() => ({ unmounted: vi.fn() }));

vi.mock("./element-demos", () => {
  function Demo({ name }: { name: string }) {
    useEffect(() => () => mocks.unmounted(name), [name]);
    return <p>{name} demo</p>;
  }
  const Loading = lazy(() => new Promise<never>(() => undefined));
  function Broken(): never {
    throw new Error("chunk failed to load");
  }
  return {
    ElementDemo: ({ demo }: { demo: string }) =>
      demo === "loader/loading" ? (
        <Loading />
      ) : demo === "loader/broken" ? (
        <Broken />
      ) : (
        <Demo name={demo} />
      ),
  };
});

const { DemoVariants } = await import("./demo-variants");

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
    expect(mocks.unmounted).toHaveBeenCalledWith("loader/dots");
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
