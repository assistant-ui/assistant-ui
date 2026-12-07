// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { lazy, useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ unmounted: vi.fn() }));

vi.mock("./element-demos", () => {
  function Demo({ name }: { name: string }) {
    useEffect(() => () => mocks.unmounted(name), [name]);
    return <p>{name} demo</p>;
  }
  const Loading = lazy(() => new Promise<never>(() => undefined));
  return {
    ElementDemo: ({ demo }: { demo: string }) =>
      demo === "loader/loading" ? <Loading /> : <Demo name={demo} />,
  };
});

const { DemoVariants } = await import("./demo-variants");

afterEach(() => {
  cleanup();
});

const variant = (name: string) => screen.getByRole("button", { name });

describe("DemoVariants", () => {
  it("switches variants at once and stops the previous demo while the next one loads", () => {
    render(
      <DemoVariants
        slug="loader"
        replay={false}
        variants={[
          { key: "dots", label: "Dots" },
          { key: "loading", label: "Loading" },
        ]}
      />,
    );
    expect(screen.getByText("loader/dots demo")).toBeTruthy();

    fireEvent.click(variant("Loading"));

    expect(variant("Loading").getAttribute("aria-pressed")).toBe("true");
    expect(variant("Dots").getAttribute("aria-pressed")).toBe("false");
    expect(mocks.unmounted).toHaveBeenCalledWith("loader/dots");
    expect(screen.queryByText("loader/dots demo")).toBeNull();
  });
});
