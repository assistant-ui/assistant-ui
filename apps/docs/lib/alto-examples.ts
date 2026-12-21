import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The URL of an Alto example's packed bundle, e.g. "/alto/with-article-assistant.<hash>.wbn".
 * scripts/build-alto-examples.mjs writes the names before `next dev` and
 * `next build`; undefined if it hasn't run.
 */
export function getAltoExampleSrc(name: string): string | undefined {
  try {
    const manifest = JSON.parse(
      readFileSync(join(process.cwd(), "generated/alto-examples.json"), "utf8"),
    ) as Record<string, { src: string }>;
    return manifest[name]?.src;
  } catch {
    return undefined;
  }
}
