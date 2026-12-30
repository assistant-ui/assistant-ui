import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { useCallbackRef } from "../useCallbackRef";

afterEach(cleanup);

describe("useCallbackRef", () => {
  it("keeps the component identity while rendering the latest callback", () => {
    let current: unknown;
    const Harness = ({ label }: { label: string }) => {
      const Wrapped = useCallbackRef(() => (
        <span data-testid="out">{label}</span>
      ));
      current = Wrapped;
      return <Wrapped />;
    };

    const { rerender } = render(<Harness label="a" />);
    const initial = current;
    expect(initial).toBeTypeOf("function");
    expect(screen.getByTestId("out").textContent).toBe("a");

    rerender(<Harness label="b" />);
    expect(current).toBe(initial);
    expect(screen.getByTestId("out").textContent).toBe("b");
  });
});
