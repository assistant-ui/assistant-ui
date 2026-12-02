import { readdirSync } from "node:fs";
import { OUTPUT_FILE_TRACING_INCLUDES } from "./output-file-tracing";

// Turbopack names a route by its file's path without the extension:
// app/(catalog)/elements/(detail)/[slug]/page.tsx is
// "app/(catalog)/elements/(detail)/[slug]/page".
const routes = readdirSync("app", { recursive: true, encoding: "utf8" })
  .map((file) => file.replace(/\\/g, "/"))
  .filter((file) => /(?:^|\/)(?:page|route)\.(?:[jt]sx?|mdx?)$/.test(file))
  .map((file) => `app/${file.replace(/\.[^.]+$/, "")}`);

// Turbopack matches a key the way this does for literals, `\` escapes and a
// lone `*`, and anywhere in the route's name. Its other glob syntax is refused
// here rather than modeled.
function routeKeyPattern(key: string): RegExp {
  const literal = (char: string) => (/\w/.test(char) ? char : `\\${char}`);
  let source = "";
  for (let index = 0; index < key.length; index += 1) {
    const char = key[index]!;
    if (char === "\\") {
      index += 1;
      source += literal(key[index] ?? "");
    } else if (char === "*" && key[index + 1] !== "*") {
      source += "[^/]*";
    } else if ("*?[]{},".includes(char)) {
      throw new Error(
        `${key}: write a dynamic segment as *, not with ${char} (Turbopack reads it as glob syntax)`,
      );
    } else {
      source += literal(char);
    }
  }
  return new RegExp(source);
}

it.each(Object.keys(OUTPUT_FILE_TRACING_INCLUDES))(
  "outputFileTracingIncludes key %s matches a route",
  (key) => {
    const pattern = routeKeyPattern(key);
    expect(routes.filter((route) => pattern.test(route))).not.toEqual([]);
  },
);
