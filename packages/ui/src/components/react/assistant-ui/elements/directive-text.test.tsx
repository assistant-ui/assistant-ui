import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { createDirectiveText } from "./directive-text";

const mention = (type: string) => ({
  parse: () => [{ kind: "mention" as const, type, label: "Search", id: "s" }],
});

const options = {
  iconMap: { tool: () => <svg data-testid="tool-icon" /> },
  fallbackIcon: () => <svg data-testid="fallback-icon" />,
};

afterEach(cleanup);

describe("createDirectiveText", () => {
  it("renders the icon mapped to the directive type", () => {
    const Text = createDirectiveText(mention("tool"), options);
    const { queryByTestId } = render(<Text text=":tool[Search]" />);

    expect(queryByTestId("tool-icon")).not.toBeNull();
    expect(queryByTestId("fallback-icon")).toBeNull();
  });

  it.each([
    "unlisted",
    "constructor",
    "__proto__",
    "toString",
    "valueOf",
    "hasOwnProperty",
  ])("renders the fallback icon for the unmapped type %s", (type) => {
    const Text = createDirectiveText(mention(type), options);
    const { container, queryByTestId } = render(
      <Text text={`:${type}[Search]`} />,
    );

    expect(queryByTestId("fallback-icon")).not.toBeNull();
    expect(container.textContent).toBe("Search");
  });

  it("renders no icon for an unmapped type without a fallback icon", () => {
    const Text = createDirectiveText(mention("constructor"), {
      iconMap: options.iconMap,
    });
    const { container } = render(<Text text=":constructor[Search]" />);

    expect(container.querySelector("svg")).toBeNull();
    expect(container.textContent).toBe("Search");
  });
});
