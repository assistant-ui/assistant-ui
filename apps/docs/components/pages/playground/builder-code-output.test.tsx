// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "./types";

const highlighter = vi.hoisted(() => ({ load: vi.fn(), render: vi.fn() }));

vi.mock("react-shiki", async (importOriginal) => {
  highlighter.load();
  const actual = await importOriginal<typeof import("react-shiki")>();
  return {
    ...actual,
    default: (props: import("react-shiki").ShikiHighlighterProps) => {
      highlighter.render(props);
      return <actual.default {...props} />;
    },
  };
});

afterEach(cleanup);

it("loads the builder without Shiki and highlights generated TSX and CSS on demand", async () => {
  await import("./builder-preview");
  const { BuilderCodeOutput } = await import("./builder-code-output");
  expect(highlighter.load).not.toHaveBeenCalled();

  const { container } = render(<BuilderCodeOutput config={DEFAULT_CONFIG} />);
  const sources = [...container.querySelectorAll("pre code")].map(
    (code) => code.textContent,
  );
  expect(sources[0]).toContain("import ");
  expect(sources[1]).toContain(":root");
  await act(() => vi.dynamicImportSettled());
  await waitFor(() =>
    expect(container.querySelector("pre span[style]")).not.toBeNull(),
  );
  expect(highlighter.load).toHaveBeenCalledOnce();
  for (const [index, language] of ["tsx", "css"].entries()) {
    expect(highlighter.render).toHaveBeenCalledWith(
      expect.objectContaining({
        children: sources[index],
        language,
        engine: "javascript",
        theme: { dark: "vitesse-dark", light: "vitesse-light" },
        defaultColor: "light-dark()",
      }),
    );
  }
});
