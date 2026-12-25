import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Primitive, renderSlot, withRenderProp } from "./Primitive";

describe("Primitive", () => {
  it.each(["button", "input"] as const)(
    "renders %s, or the render element in its place",
    (node) => {
      const Comp = Primitive[node];

      expect(renderToStaticMarkup(<Comp />)).toMatch(
        new RegExp(`^<${node}[\\s/>]`),
      );
      expect(
        renderToStaticMarkup(<Comp render={<i data-test="yes" />} />),
      ).toMatch(/^<i [^>]*data-test="yes"[^>]*><\/i>$/);
    },
  );

  it("render produces same markup as asChild", () => {
    expect(
      renderToStaticMarkup(
        <Primitive.div render={<i className="child" />} className="parent">
          text
        </Primitive.div>,
      ),
    ).toBe(
      renderToStaticMarkup(
        <Primitive.div asChild className="parent">
          <i className="child">text</i>
        </Primitive.div>,
      ),
    );
  });

  describe("render prop edge cases", () => {
    it("preserves a useful displayName on wrapped components", () => {
      const Wrapped = withRenderProp(Primitive.div);

      expect(Wrapped.displayName).toBe("Primitive.div");
    });

    it("uses render element's own children as fallback", () => {
      const html = renderToStaticMarkup(
        <Primitive.span render={<em>Fallback</em>} />,
      );
      expect(html).toBe("<em>Fallback</em>");
    });

    it("outer children override render element's children", () => {
      const html = renderToStaticMarkup(
        <Primitive.span render={<em>Original</em>}>Override</Primitive.span>,
      );
      expect(html).toBe("<em>Override</em>");
    });

    it("passes multiple children into the render element", () => {
      const html = renderToStaticMarkup(
        <Primitive.div render={<section />}>
          <p>A</p>
          <p>B</p>
        </Primitive.div>,
      );
      expect(html).toContain("<section");
      expect(html).toContain("<p>A</p>");
      expect(html).toContain("<p>B</p>");
    });
  });
});

describe("renderSlot", () => {
  it("lets supplied children replace the render element's own", () => {
    expect(
      renderToStaticMarkup(renderSlot(<em>Original</em>, "Override", {})),
    ).toBe("<em>Override</em>");
  });

  it("falls back to the render element's own children", () => {
    expect(
      renderToStaticMarkup(renderSlot(<em>Fallback</em>, undefined, {})),
    ).toBe("<em>Fallback</em>");
  });

  it("treats null children as supplied rather than absent", () => {
    expect(renderToStaticMarkup(renderSlot(<em>Fallback</em>, null, {}))).toBe(
      "<em></em>",
    );
  });

  it("merges call-site props into the render element", () => {
    const html = renderToStaticMarkup(
      renderSlot(<em className="child" id="kept" />, "text", {
        className: "parent",
        id: "dropped",
      }),
    );

    expect(html).toContain('id="kept"');
    expect(html).toContain("parent");
    expect(html).toContain("child");
  });

  it("applies the same precedence as withRenderProp", () => {
    expect(
      renderToStaticMarkup(
        renderSlot(<em>Fallback</em>, undefined, { className: "parent" }),
      ),
    ).toBe(
      renderToStaticMarkup(
        <Primitive.span className="parent" render={<em>Fallback</em>} />,
      ),
    );
  });
});
