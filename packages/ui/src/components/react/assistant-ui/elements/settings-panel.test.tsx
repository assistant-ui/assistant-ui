import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SettingsPanel } from "./settings-panel";

afterEach(cleanup);

describe("SettingsPanel", () => {
  it.each([
    ["an editable", vi.fn()],
    ["a read-only", undefined],
  ])("moves the knob of %s switch from the reading start", (_, onToggle) => {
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
    // A start margin follows the closest direction; a translate does not.
    expect(knob.classList).toContain("ms-4");
    expect(knob.className).not.toContain("translate-x");
  });
});
