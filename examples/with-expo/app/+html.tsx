import {
  ScrollViewStyleReset,
  useServerDocumentContext,
} from "expo-router/html";
import type { PropsWithChildren } from "react";

const THEME_SCRIPT =
  '(function(){var theme=new URLSearchParams(location.search).get("theme");if(theme==="light"||theme==="dark"){document.documentElement.classList.add(theme);document.documentElement.style.colorScheme=theme;}})();';

export default function Root({ children }: PropsWithChildren) {
  // Expo passes the page's scripts and stylesheets as nodes to render here.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } =
    useServerDocumentContext();

  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <ScrollViewStyleReset />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
