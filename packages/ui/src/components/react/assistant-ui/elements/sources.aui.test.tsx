import { createRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { duckDuckGoFaviconUrl, SourceIcon, Sources } from "./sources.aui";

const imageDescriptors = {
  complete: Object.getOwnPropertyDescriptor(
    HTMLImageElement.prototype,
    "complete",
  )!,
  naturalWidth: Object.getOwnPropertyDescriptor(
    HTMLImageElement.prototype,
    "naturalWidth",
  )!,
};

const stubImage = (complete: boolean, naturalWidth: number) => {
  Object.defineProperties(HTMLImageElement.prototype, {
    complete: { configurable: true, get: () => complete },
    naturalWidth: { configurable: true, get: () => naturalWidth },
  });
};

afterEach(() => {
  cleanup();
  Object.defineProperties(HTMLImageElement.prototype, imageDescriptors);
});

const faviconUrl = (domain: string) => `/favicons/${domain}.ico`;

const renderIcon = () =>
  render(
    <SourceIcon url="https://example.com/reference" faviconUrl={faviconUrl} />,
  );

describe("SourceIcon", () => {
  it("shows the domain initial and loads no image without a faviconUrl", () => {
    stubImage(false, 0);

    const { container } = render(
      <SourceIcon url="https://example.com/reference" />,
    );

    expect(screen.getByText("E")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("loads the favicon the resolver returns", () => {
    stubImage(false, 0);

    const { container } = render(
      <SourceIcon
        url="https://example.com/reference"
        faviconUrl={duckDuckGoFaviconUrl}
      />,
    );

    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "https://icons.duckduckgo.com/ip3/example.com.ico",
    );
  });

  it("falls back to the domain initial when the image failed before mount", () => {
    stubImage(true, 0);

    const { container } = renderIcon();

    expect(screen.getByText("E")).toBeTruthy();
    expect(container.querySelector('[data-slot="source-icon"]')).toBeNull();
  });

  it("keeps the image while it is still loading", () => {
    stubImage(false, 0);

    const { container } = renderIcon();

    expect(container.querySelector('[data-slot="source-icon"]')).toBeTruthy();
    expect(
      container.querySelector('[data-slot="source-icon-fallback"]'),
    ).toBeNull();
  });

  it("keeps an image that loaded", () => {
    stubImage(true, 16);

    const { container } = renderIcon();

    expect(container.querySelector('[data-slot="source-icon"]')).toBeTruthy();
    expect(
      container.querySelector('[data-slot="source-icon-fallback"]'),
    ).toBeNull();
  });

  it("falls back when a loading image errors after mount", () => {
    stubImage(false, 0);

    const { container } = renderIcon();
    const image = container.querySelector('[data-slot="source-icon"]')!;
    fireEvent.error(image);

    expect(screen.getByText("E")).toBeTruthy();
  });

  it("detects the failure even when the caller passes a ref", () => {
    stubImage(true, 0);
    const callerRef = vi.fn();

    render(
      <SourceIcon
        url="https://example.com/reference"
        faviconUrl={faviconUrl}
        ref={callerRef}
      />,
    );

    expect(screen.getByText("E")).toBeTruthy();
    expect(callerRef).toHaveBeenCalledWith(
      screen.getByText("E") as HTMLSpanElement,
    );
  });

  it("forwards the image and fallback through the caller ref", () => {
    stubImage(false, 0);
    const ref = createRef<HTMLSpanElement>();
    const { container, unmount } = render(
      <SourceIcon
        url="https://example.com/reference"
        faviconUrl={faviconUrl}
        ref={ref}
      />,
    );
    const image = container.querySelector('[data-slot="source-icon"]')!;
    expect(ref.current).toBe(image);
    fireEvent.error(image);
    expect(ref.current).toBe(screen.getByText("E"));
    unmount();
    expect(ref.current).toBeNull();
  });
});

describe("Sources", () => {
  it("only links source URLs safeHref accepts", () => {
    render(
      <>
        <Sources
          type="source"
          sourceType="url"
          id="unsafe"
          url="javascript:alert(1)"
          title="Unsafe source"
          status={{ type: "complete" }}
        />
        <Sources
          type="source"
          sourceType="url"
          id="safe"
          url="https://example.com/reference"
          title="Safe source"
          status={{ type: "complete" }}
        />
      </>,
    );

    const unsafeSource = screen
      .getByText("Unsafe source")
      .closest('[data-slot="source"]');
    expect(unsafeSource?.tagName).toBe("SPAN");
    expect(unsafeSource?.getAttribute("href")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Safe source" }).getAttribute("href"),
    ).toBe("https://example.com/reference");
  });

  it("falls back to the raw url text when no title or domain can be shown", () => {
    render(
      <Sources
        type="source"
        sourceType="url"
        id="bare"
        url="example.com/report"
        title=""
        status={{ type: "complete" }}
      />,
    );

    expect(screen.getByText("example.com/report")).toBeTruthy();
  });

  it.each(["", " \t "])(
    "drops the title slot of a document titled %j so the badge adds no gap",
    (title) => {
      const { container } = render(
        <Sources
          type="source"
          sourceType="document"
          id="doc"
          title={title}
          mediaType="application/pdf"
          status={{ type: "complete" }}
        />,
      );

      const source = container.querySelector('[data-slot="source"]')!;
      expect(
        [...source.children].map((child) => child.getAttribute("data-slot")),
      ).toEqual(["source-document-icon"]);
    },
  );

  it("names a URL source by its domain when the title contains only whitespace", () => {
    render(
      <Sources
        type="source"
        sourceType="url"
        id="link"
        url="https://example.com/report"
        title="   "
        status={{ type: "complete" }}
      />,
    );

    expect(screen.getByRole("link", { name: "example.com" })).toBeTruthy();
  });

  it("titles a document source when it has a title", () => {
    render(
      <Sources
        type="source"
        sourceType="document"
        id="doc"
        title="Q3 report"
        mediaType="application/pdf"
        status={{ type: "complete" }}
      />,
    );

    expect(screen.getByText("Q3 report").getAttribute("data-slot")).toBe(
      "source-title",
    );
  });
});
