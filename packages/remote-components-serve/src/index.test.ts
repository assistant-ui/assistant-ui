import { describe, expect, it } from "vitest";
import {
  connectSrc,
  networkCsp,
  hasDoctype,
  hasRuntime,
  injectHead,
  normalizeHtml,
  prependHead,
  streamPrefix,
} from "./index.js";

describe("normalizeHtml", () => {
  it("adds a doctype and the runtime before the page", () => {
    const { html, headers } = normalizeHtml(
      "<html><head><title>x</title></head><body>hi</body></html>",
    );
    expect(html).toBe(
      '<!doctype html><script src="/rc-runtime.js"></script><html><head><title>x</title></head><body>hi</body></html>',
    );
    expect(headers["content-security-policy"]).toBe("connect-src https: wss:");
    expect(headers["allow-csp-from"]).toBe("*");
  });

  it("accepts fragments and pages without <head>", () => {
    expect(normalizeHtml("<p>hi</p>").html).toBe(
      '<!doctype html><script src="/rc-runtime.js"></script><p>hi</p>',
    );
    expect(
      normalizeHtml("<!DOCTYPE html><html><body>x</body></html>").html,
    ).toBe(
      '<!DOCTYPE html><script src="/rc-runtime.js"></script><html><body>x</body></html>',
    );
  });

  it("keeps a runtime tag the page has, and inlines when asked", () => {
    const own =
      '<!doctype html><head><script src="https://cdn.example/rc-runtime.js"></script></head>';
    expect(normalizeHtml(own).html).toBe(own);
    expect(normalizeHtml("<!-- <head> -->" + own).html).toBe(
      "<!doctype html><!-- <head> -->" + own,
    );
    const inl = normalizeHtml("<p>x</p>", {
      runtime: { inline: "var a='</script>'" },
    }).html;
    expect(inl).toContain(
      "<script data-rc-runtime>var a='<\\/script>'</script>",
    );
  });

  it("puts the CSP in a meta tag for header-less documents", () => {
    const { html } = normalizeHtml("<p>x</p>", {
      cspMeta: true,
      network: "none",
    });
    expect(html).toContain(
      `<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:">`,
    );
  });

  it("puts the CSP before the page's first byte", () => {
    const meta = `<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:">`;
    const runtime = '<script src="/rc-runtime.js"></script>';
    const page = '<!-- <head> --><head data-x="a>b"><title><head></title>';
    expect(normalizeHtml(page, { cspMeta: true, network: "none" }).html).toBe(
      `<!doctype html>${meta}${runtime}${page}`,
    );
  });

  it("keeps only a doctype that is the page's first token in front", () => {
    expect(prependHead("\ufeff\n<!DOCTYPE html>x", "T")).toBe(
      "\n<!DOCTYPE html>Tx",
    );
    expect(prependHead('<!doctype html "a>b">', "T")).toBe(
      '<!doctype html "a>Tb">',
    );
    expect(prependHead("<!-- c --><!doctype html>x", "T")).toBe(
      "<!doctype html>T<!-- c --><!doctype html>x",
    );
    expect(prependHead("\u00a0<!doctype html>", "T")).toBe(
      "<!doctype html>T\u00a0<!doctype html>",
    );
    expect(prependHead("<!doctype html", "T")).toBe(
      "<!doctype html>T<!doctype html",
    );
  });

  it("detects doctypes after comments", () => {
    expect(hasDoctype("<!-- hi -->\n<!DOCTYPE html>")).toBe(true);
    expect(hasDoctype("<code><!doctype html>")).toBe(false);
  });

  it("ends a comment at its first -->, like the HTML parser", () => {
    expect(hasDoctype("<!-- a --> text --> <!doctype html>")).toBe(false);
    expect(hasDoctype("\ufeff <!----><!-- b -->\n<!DOCTYPE html>")).toBe(true);
  });

  it("finds the runtime tag and the head in linear time on unclosed tags", () => {
    expect(hasRuntime("<script ".repeat(50_000))).toBe(false);
    expect(hasRuntime("<script x src='/a/rc-runtime.full.js'")).toBe(true);
    expect(hasRuntime("<scriptsrc=x src=rc-runtime.js>")).toBe(true);
    expect(hasRuntime("<script>src=rc-runtime.js")).toBe(false);
    expect(injectHead("<head ".repeat(50_000), "T")).toBe(
      "T" + "<head ".repeat(50_000),
    );
    expect(injectHead("<header><HEAD lang=en>x", "T")).toBe(
      "<header><HEAD lang=en>Tx",
    );
    expect(injectHead("<!-- c --><!doctype html><p>", "T")).toBe(
      "<!-- c --><!doctype html>T<p>",
    );
  });

  it("streams with the runtime first", () => {
    expect(streamPrefix()).toBe(
      '<!doctype html>\n<script src="/rc-runtime.js"></script>',
    );
  });
});

describe("network policy", () => {
  it("public by default; none or a host list lock it down", () => {
    expect(connectSrc()).toBe("https: wss:");
    expect(connectSrc("none")).toBe("'none'");
    expect(connectSrc(["https://a.example", "https://b.example"])).toBe(
      "https://a.example https://b.example",
    );
    expect(connectSrc(["javascript:alert(1)"])).toBe("'none'");
  });

  it("holds images and media to the page under none or a host list", () => {
    expect(networkCsp()).toBe("connect-src https: wss:");
    expect(networkCsp("none")).toBe(
      "connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:",
    );
    expect(networkCsp(["https://cdn.example", "wss://events.example"])).toBe(
      "connect-src https://cdn.example wss://events.example; img-src 'self' data: blob: https://cdn.example; media-src 'self' data: blob: https://cdn.example",
    );
    expect(
      normalizeHtml("<p>x</p>", { network: "none" }).headers,
    ).toMatchObject({
      "content-security-policy":
        "connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:",
    });
  });

  it("leaves a page's own CSP meta alone (the browser enforces both)", () => {
    const page = `<!doctype html><head><meta http-equiv="Content-Security-Policy" content="connect-src https://api.example.com"></head>`;
    const { html, headers } = normalizeHtml(page);
    expect(html).toContain('content="connect-src https://api.example.com"');
    expect(headers["content-security-policy"]).toBe("connect-src https: wss:");
  });
});

describe("frame-ancestors", () => {
  it("sets which host pages may embed the page", () => {
    expect(
      normalizeHtml("<p>x</p>", { frameAncestors: ["https://app.example"] })
        .headers["content-security-policy"],
    ).toBe("connect-src https: wss:; frame-ancestors https://app.example");
    expect(
      normalizeHtml("<p>x</p>", { frameAncestors: [] }).headers[
        "content-security-policy"
      ],
    ).toBe("connect-src https: wss:; frame-ancestors 'none'");
  });
});
