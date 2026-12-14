import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { frameCsp, prepareDocument } from "./document";

describe("network policy for remote frames", () => {
  it("leaves a public URL remote to its server's policy", () => {
    expect(frameCsp(undefined)).toBeUndefined();
    expect(frameCsp("public")).toBeUndefined();
  });

  it('holds a URL remote\'s images and media to itself under "none"', () => {
    expect(frameCsp("none")).toBe(
      "connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:",
    );
  });

  it("adds a host list to images and media", () => {
    expect(frameCsp(["https://cdn.example"])).toBe(
      "connect-src https://cdn.example; img-src 'self' data: blob: https://cdn.example; media-src 'self' data: blob: https://cdn.example",
    );
  });

  it('writes the image and media limits into a document the host shows under "none"', async () => {
    const html = await prepareDocument('<img src="https://x.example/a.png">', {
      network: "none",
    });
    expect(html).toContain(
      `<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:">`,
    );
  });
});

const parse = (html: string): Document => new JSDOM(html).window.document;
const CSP = (policy: "none" | readonly string[]) =>
  `meta[http-equiv="Content-Security-Policy"][content="${frameCsp(policy)}"]`;

describe("the policy tags in a page the host shows", () => {
  it.each([
    [
      "<head> in a leading comment",
      "<!-- <head> --><html><head></head><body>x</body></html>",
    ],
    ["an unclosed leading comment", "<!-- <head> x"],
    [
      "> in a quoted attribute on <head>",
      '<html><head data-x="a>b"><title>t</title></head><body>x</body></html>',
    ],
    [
      "> in a quoted attribute on <html>",
      "<html data-x='>'><body>x</body></html>",
    ],
    ["<head> in a script", '<script>var s = "<head>"</script><p>x</p>'],
    ["<head> in a style", "<style>/* <head> */</style><p>x</p>"],
    ["<head> in a textarea", "<textarea><head></textarea><p>x</p>"],
    ["<head> in a title", "<title><head></title><p>x</p>"],
    [
      "uppercase tags with whitespace",
      "<HTML\n lang=en><HEAD\tclass=a><TITLE>t</TITLE></HEAD><BODY>x",
    ],
    ["no <head>", "<html><body>x</body></html>"],
    ["no <html> or <head>", "<p>x</p>"],
    ["a BOM and a doctype", "\ufeff<!DOCTYPE html><html><head></head><body>x"],
    ["a BOM and no doctype", "\ufeff<p>x</p>"],
    ["a comment before the doctype", "<!-- <head> --><!doctype html><p>x</p>"],
    [
      "a > in a quoted doctype identifier",
      '<!DOCTYPE html PUBLIC "a>"><head></head><p>x</p>',
    ],
  ])("puts the CSP first in <head> despite %s", async (_, page) => {
    for (const network of ["none", ["https://api.example"]] as const) {
      const doc = parse(await prepareDocument(page, { network }));
      expect(doc.head.firstElementChild?.matches(CSP(network))).toBe(true);
      expect(doc.compatMode).toBe("CSS1Compat");
    }
  });

  it("keeps the page's <html> attributes and its own, tighter CSP", async () => {
    const doc = parse(
      await prepareDocument(
        '<!doctype html><html lang="en"><head><meta http-equiv="Content-Security-Policy" content="img-src \'none\'"></head><body>x',
        { network: "none" },
      ),
    );
    expect(doc.documentElement.lang).toBe("en");
    const metas = doc.head.querySelectorAll(
      'meta[http-equiv="Content-Security-Policy"]',
    );
    expect([...metas].map((m) => m.getAttribute("content"))).toEqual([
      frameCsp("none"),
      "img-src 'none'",
    ]);
  });

  it("resolves the page against the widget server, not a <base> of its own", async () => {
    const doc = parse(
      await prepareDocument(
        '<!-- <head> --><head><base href="https://other.example/"></head><img src="a.png">',
        { base: "https://w.example/c/" },
      ),
    );
    expect(doc.baseURI).toBe("https://w.example/c/");
    expect(doc.querySelector("img")?.src).toBe("https://w.example/c/a.png");
  });

  it("inlines the runtime even when the page loads it by URL", async () => {
    const doc = parse(
      await prepareDocument(
        '<head><script src="https://cdn.example/rc-runtime.js"></script></head>',
      ),
    );
    expect(
      [...doc.head.children].map((e) => e.getAttribute("src") ?? e.tagName),
    ).toEqual(["META", "SCRIPT", "https://cdn.example/rc-runtime.js"]);
  });
});
