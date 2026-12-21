// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createVirtualArchiveFromTextFiles } from "@/lib/xulux/virtual-archive";
import { XuluxFileBrowser } from "./XuluxFileBrowser";

vi.mock("react-shiki", () => ({
  default: ({ children }: { children: string }) => <pre>{children}</pre>,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("XuluxFileBrowser", () => {
  it("expands ancestor directories for a controlled nested selection", () => {
    const archive = createVirtualArchiveFromTextFiles({
      "src/app/nested/page.tsx": "export default function Page() {}",
      "README.md": "# Hello",
    });

    render(
      <XuluxFileBrowser
        archive={archive}
        selectedPath="src/app/nested/page.tsx"
      />,
    );

    expect(screen.getByRole("button", { name: "page.tsx" })).toBeTruthy();
  });

  it("disables copy for empty files and resets copied state when switching files", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const archive = createVirtualArchiveFromTextFiles({
      "app/page.tsx": "export default function Home() {}",
      "empty.txt": "",
      "README.md": "# Docs",
    });

    render(<XuluxFileBrowser archive={archive} />);

    const copyBtn = screen.getByRole("button", { name: /Copy/ });
    expect((copyBtn as HTMLButtonElement).disabled).toBe(false);

    await act(async () => {
      fireEvent.click(copyBtn);
    });
    expect(writeText).toHaveBeenCalledWith("export default function Home() {}");
    expect(copyBtn.querySelector("span.invisible")?.textContent?.trim()).toBe(
      "Copy",
    );

    fireEvent.click(screen.getByRole("button", { name: "README.md" }));
    const nextCopyBtn = screen.getByRole("button", { name: /Copy/ });
    expect(
      nextCopyBtn.querySelector("span.invisible")?.textContent?.trim(),
    ).toBe("Copied");

    fireEvent.click(screen.getByRole("button", { name: "empty.txt" }));
    const emptyCopyBtn = screen.getByRole("button", { name: /Copy/ });
    expect((emptyCopyBtn as HTMLButtonElement).disabled).toBe(true);
  });
});
