// @vitest-environment jsdom

import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TextMessagePartProvider } from "../../context/providers/TextMessagePartProvider";
import { MessagePartPrimitiveText } from "./MessagePartText";

describe("MessagePartPrimitive.Text", () => {
  it("renders text in the supplied element and composes its props and refs", () => {
    const ref = createRef<HTMLSpanElement>();
    const targetRef = createRef<HTMLElement>();
    const { rerender } = render(
      <TextMessagePartProvider text="Hello">
        <MessagePartPrimitiveText
          smooth={false}
          render={<mark ref={targetRef} className="target" />}
          className="text"
          ref={ref}
        />
      </TextMessagePartProvider>,
    );

    const text = screen.getByText("Hello");
    expect(text.tagName).toBe("MARK");
    expect(text.classList.contains("target")).toBe(true);
    expect(text.classList.contains("text")).toBe(true);
    expect(text.getAttribute("data-status")).toBe("complete");
    expect(text.hasAttribute("render")).toBe(false);
    expect(ref.current).toBe(text);
    expect(targetRef.current).toBe(text);

    rerender(
      <TextMessagePartProvider text="Hello again" isRunning>
        <MessagePartPrimitiveText smooth={false} render={<mark />} />
      </TextMessagePartProvider>,
    );

    const updated = screen.getByText("Hello again");
    expect(updated.tagName).toBe("MARK");
    expect(updated.getAttribute("data-status")).toBe("running");
  });

  it("keeps the default span and explicit component behavior", () => {
    const spanRef = createRef<HTMLSpanElement>();
    const componentRef = createRef<HTMLElement>();
    render(
      <TextMessagePartProvider text="Hello">
        <MessagePartPrimitiveText ref={spanRef} />
        <MessagePartPrimitiveText component="p" ref={componentRef} />
        <MessagePartPrimitiveText component="p" render={<mark />} />
        <MessagePartPrimitiveText component="p" render={undefined} />
      </TextMessagePartProvider>,
    );

    expect(spanRef.current?.tagName).toBe("SPAN");
    expect(spanRef.current?.getAttribute("data-status")).toBe("complete");
    expect(componentRef.current?.tagName).toBe("P");
    expect(screen.getAllByText("Hello").map((text) => text.tagName)).toEqual([
      "SPAN",
      "P",
      "MARK",
      "P",
    ]);
    expect(
      screen.getByText("Hello", { selector: "mark" }).hasAttribute("render"),
    ).toBe(false);
  });

  it("defaults to automatic direction and lets the caller override it", () => {
    render(
      <TextMessagePartProvider text="Hello">
        <MessagePartPrimitiveText smooth={false} />
        <MessagePartPrimitiveText smooth={false} dir="ltr" />
        <MessagePartPrimitiveText smooth={false} dir={undefined} />
        <MessagePartPrimitiveText smooth={false} dir={null} />
      </TextMessagePartProvider>,
    );

    const [automatic, explicit, forwarded, inherited] =
      screen.getAllByText("Hello");
    expect(automatic?.getAttribute("dir")).toBe("auto");
    expect(explicit?.getAttribute("dir")).toBe("ltr");
    expect(forwarded?.getAttribute("dir")).toBe("auto");
    // `dir={null}` leaves direction to an ancestor (e.g. a `dir="auto"`
    // block, whose scan skips descendants carrying their own `dir`).
    expect(inherited?.hasAttribute("dir")).toBe(false);
  });
});
