import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const imports = vi.hoisted(() => ({ diagrams: 0, maps: 0 }));

vi.mock("beautiful-mermaid", async (importOriginal) => {
  const original = await importOriginal<typeof import("beautiful-mermaid")>();
  imports.diagrams++;
  return { ...original };
});

vi.mock("./geo-map", async (importOriginal) => {
  const original = await importOriginal<typeof import("./geo-map")>();
  imports.maps++;
  return { ...original };
});

import { GenerativeMarkdown } from "./generative-markdown";

afterEach(cleanup);

it("renders Markdown without loading diagram or map modules", () => {
  render(<GenerativeMarkdown value="**Ready**" />);

  expect(screen.getByText("Ready").tagName).toBe("STRONG");
  expect(imports.maps).toBe(0);
  expect(imports.diagrams).toBe(0);
});

it("renders GFM tables, task lists, and links without a message provider", () => {
  render(
    <GenerativeMarkdown
      value={
        "| Package | Status |\n| --- | --- |\n| React | Ready |\n\n- [x] Verified\n\n[Guide](/docs)\n\n~~Old~~"
      }
    />,
  );

  expect(
    screen.getAllByRole("columnheader").map((cell) => cell.textContent),
  ).toEqual(["Package", "Status"]);
  expect(screen.getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    "React",
    "Ready",
  ]);
  const checkbox = screen.getByRole("checkbox") as HTMLInputElement;
  expect(checkbox.checked).toBe(true);
  expect(checkbox.disabled).toBe(true);
  expect(screen.getByRole("link", { name: "Guide" }).getAttribute("href")).toBe(
    "/docs",
  );
  expect(screen.getByText("Old").tagName).toBe("DEL");
});

it("keeps nested children as a missing streamed value becomes Markdown", () => {
  const { container, rerender } = render(
    <GenerativeMarkdown>
      <button type="button">Details</button>
    </GenerativeMarkdown>,
  );
  const details = screen.getByRole("button", { name: "Details" });
  expect(container.querySelector('[data-aui="markdown"]')?.textContent).toBe(
    "Details",
  );

  rerender(
    <GenerativeMarkdown value="**Hello**">
      <button type="button">Details</button>
    </GenerativeMarkdown>,
  );

  expect(screen.getByText("Hello").tagName).toBe("STRONG");
  expect(screen.getByRole("button", { name: "Details" })).toBe(details);
  expect(details.closest('[data-aui="markdown"]')).not.toBeNull();
});

it("loads an image from any origin without $imageOrigins", () => {
  const { container } = render(
    <GenerativeMarkdown value="![Chart](https://charts.example/q3.png)" />,
  );

  const image = container.querySelector("img");
  expect(image?.getAttribute("src")).toBe("https://charts.example/q3.png");
  expect(image?.getAttribute("alt")).toBe("Chart");
  expect(image?.getAttribute("referrerpolicy")).toBe("no-referrer");
});

it("loads images only from the origins in $imageOrigins", () => {
  const { container } = render(
    <GenerativeMarkdown
      $imageOrigins={["https://cdn.example.com"]}
      value={[
        "![Listed](https://cdn.example.com/a.png)",
        "![Unlisted](https://attacker.example/b.png?d=secret)",
        "![Lookalike](https://cdn.example.com.attacker.example/c.png)",
        "![Userinfo](https://cdn.example.com@attacker.example/d.png)",
        "![Scheme](http://cdn.example.com/e.png)",
        "![Protocol relative](//attacker.example/f.png)",
        "![Relative](/g.png)",
        "![Reference][late]",
        "",
        "[late]: https://attacker.example/h.png",
      ].join("\n")}
    />,
  );

  const images = Array.from(container.querySelectorAll("img"));
  expect(images.map((image) => image.getAttribute("src"))).toEqual([
    "https://cdn.example.com/a.png",
  ]);
  expect(images[0]?.getAttribute("referrerpolicy")).toBe("no-referrer");
  for (const alt of [
    "Unlisted",
    "Lookalike",
    "Userinfo",
    "Scheme",
    "Protocol relative",
    "Relative",
    "Reference",
  ]) {
    expect(container.textContent).toContain(alt);
  }
});

it("loads no image when $imageOrigins is empty", () => {
  const { container } = render(
    <GenerativeMarkdown
      $imageOrigins={[]}
      value="![Chart](https://charts.example/q3.png)"
    />,
  );

  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe("Chart");
});
