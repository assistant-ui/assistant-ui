import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandTabs as BaseCommandTabs } from "./command-tabs";
import { CommandTabs as RadixCommandTabs } from "../radix/command-tabs";

const flavors = [
  ["base", BaseCommandTabs],
  ["radix", RadixCommandTabs],
] as const;

beforeEach(() => {
  vi.stubGlobal("WebAssembly", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(flavors)(
  "CommandTabs without WebAssembly (%s)",
  (_flavor, CommandTabs) => {
    it("highlights the command", async () => {
      const { container } = render(
        <CommandTabs commands={{ npm: "npm install @assistant-ui/react" }} />,
      );
      await waitFor(
        () =>
          expect(
            container.querySelector("span[style*='--shiki-dark']"),
          ).toBeTruthy(),
        { timeout: 10_000 },
      );
      expect(container.textContent).toContain(
        "npm install @assistant-ui/react",
      );
    });
  },
);
