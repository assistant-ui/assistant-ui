import { afterEach, expect, it, vi } from "vitest";
// Imported up front: loading the module's dependency tree is slow on a busy
// machine, and the test itself only waits on the KaTeX import it mocks.
import { loadKatexPlugins } from "./markdown-text";

const katex = vi.hoisted(() => ({ fail: true }));
const rehypeKatex = () => {};

vi.mock("rehype-katex", async (importOriginal) => {
  if (katex.fail) throw new Error("chunk failed");
  return { ...(await importOriginal<object>()), default: rehypeKatex };
});

afterEach(() => {
  vi.resetModules();
});

it("retries the KaTeX import after a failed load", async () => {
  // vitest wraps the factory's error and keeps it as the cause.
  await expect(loadKatexPlugins()).rejects.toMatchObject({
    cause: new Error("chunk failed"),
  });
  katex.fail = false;
  vi.resetModules();
  await expect(loadKatexPlugins()).resolves.toEqual([rehypeKatex]);
});
