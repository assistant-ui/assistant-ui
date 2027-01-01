import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SettingsPanel } from "./settings-panel";

afterEach(cleanup);

describe("SettingsPanel", () => {
  it.each([
    ["an editable", vi.fn()],
    ["a read-only", undefined],
  ])(
    "mirrors the knob of %s switch in right-to-left layouts",
    (_, onToggle) => {
      render(
        <SettingsPanel
          model="Sonnet"
          models={["Sonnet"]}
          systemPrompt=""
          temperature={1}
          toggles={[{ key: "tools", label: "Tool use", detail: "", on: true }]}
          {...(onToggle && { onToggle })}
        />,
      );

      const knob = screen.getByRole("switch", { name: "Tool use" })
        .firstElementChild as HTMLElement;
      expect([...knob.classList]).toEqual(
        expect.arrayContaining([
          "translate-x-4",
          "rtl:-translate-x-4",
          "[&:dir(ltr)]:translate-x-4",
        ]),
      );
    },
  );
});
