import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import dynamic from "./dynamic";

const load = async () => ({ default: () => <p>sample</p> });

const preloads = (html: string) =>
  [...html.matchAll(/<link [^>]*rel="(?:module)?preload"[^>]*>/g)].map(
    ([tag]) => tag,
  );

const renderDocument = (Component: () => React.ReactNode) =>
  renderToString(
    <html lang="en">
      <head />
      <body>
        <Component />
      </body>
    </html>,
  );

describe("dynamic", () => {
  it("preloads a server-rendered component's files at low priority in the head", () => {
    const Sample = dynamic.preloading(["chunks/sample-h1.js", "_react-h2.js"])(
      load,
    );
    const html = renderDocument(() => (
      <>
        <Sample />
        <Sample />
      </>
    ));
    expect(preloads(html)).toEqual([
      '<link rel="preload" href="/chunks/sample-h1.js" as="script" crossorigin="" fetchPriority="low"/>',
      '<link rel="preload" href="/_react-h2.js" as="script" crossorigin="" fetchPriority="low"/>',
    ]);
    expect(html.indexOf('rel="preload"')).toBeLessThan(html.indexOf("</head>"));
  });

  it("preloads nothing with ssr: false, where the server renders the fallback", () => {
    const Sample = dynamic.preloading(["chunks/sample-h1.js"])(load, {
      ssr: false,
      loading: () => <span>loading</span>,
    });
    const html = renderDocument(() => <Sample />);
    expect(preloads(html)).toEqual([]);
    expect(html).toContain("<span>loading</span>");
  });

  it("preloads nothing for a component the server build didn't rewrite", () => {
    const Sample = dynamic(load);
    expect(preloads(renderDocument(() => <Sample />))).toEqual([]);
  });
});
