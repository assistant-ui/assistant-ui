import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Root from "../app/+html";

// The real module loads native modules that Node cannot resolve.
vi.mock("expo-router/html", () => ({
  ScrollViewStyleReset: () => null,
  useServerDocumentContext: () => ({
    htmlAttributes: { dir: "rtl" },
    bodyAttributes: { className: "from-expo" },
    headNodes: <link rel="stylesheet" href="/app.css" />,
    bodyNodes: <script src="/entry.js" defer />,
  }),
}));

it("renders the nodes and attributes Expo passes to the page", () => {
  const html = renderToStaticMarkup(
    <Root>
      <div id="root" />
    </Root>,
  );

  expect(html).toMatch(/<html [^>]*dir="rtl"/);
  expect(html).toContain('<body class="from-expo">');
  expect(html).toMatch(/<head>.*href="\/app\.css".*<\/head>/);
  expect(html).toMatch(/<div id="root"><\/div><script src="\/entry\.js"/);
});
