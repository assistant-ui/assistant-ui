import { copyFile, mkdir, readdir, rm, stat, utimes } from "node:fs/promises";
import path from "node:path";

/**
 * Highlighted code blocks the page check reuses across builds. Vercel's build
 * cache restores node_modules, so the next build's check starts from these.
 */
export const CODE_HIGHLIGHT_STORE = path.join(
  process.cwd(),
  "node_modules/.cache/docs-code",
);

const MAX_UNUSED_MS = 30 * 24 * 60 * 60 * 1000;

async function listEntries(dir: string) {
  try {
    const files = await readdir(dir, { recursive: true });
    return files.filter((file) => file.endsWith(".json"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

/**
 * Adds the highlights a build used to the store, marks them used, and drops
 * entries no build has used for 30 days.
 */
export async function saveCodeHighlights(
  cacheDir: string,
  storeDir: string,
  now = new Date(),
) {
  const used = await listEntries(cacheDir);
  await Promise.all(
    used.map(async (entry) => {
      const target = path.join(storeDir, entry);
      try {
        await utimes(target, now, now);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        await mkdir(path.dirname(target), { recursive: true });
        await copyFile(path.join(cacheDir, entry), target);
        await utimes(target, now, now);
      }
    }),
  );
  const cutoff = now.getTime() - MAX_UNUSED_MS;
  const stored = await listEntries(storeDir);
  await Promise.all(
    stored.map(async (entry) => {
      const file = path.join(storeDir, entry);
      if ((await stat(file)).mtimeMs < cutoff) await rm(file);
    }),
  );
  return { used: used.length, stored: stored.length };
}
