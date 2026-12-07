// @vitest-environment jsdom

import { globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render } from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { guardLazy, lazyComponent } from "./lazy-component";

afterEach(cleanup);

it("renders the loaded component with its props", async () => {
  const Greeting = lazyComponent(async () => ({ name }: { name: string }) => (
    <p>hello {name}</p>
  ));
  const { findByText } = render(
    <Suspense fallback={null}>
      <Greeting name="docs" />
    </Suspense>,
  );
  expect(await findByText("hello docs")).not.toBeNull();
});

it("exports a function component rather than a lazy object", () => {
  // A client reference resolves through a lazy on the client; React rejects
  // a lazy that resolves to another lazy.
  const Component = lazyComponent(async () => () => null);
  expect(typeof Component).toBe("function");
});

it("contains a chunk that fails to load to the component", async () => {
  const Broken = lazyComponent<object>(() =>
    Promise.reject(new Error("chunk failed")),
  );
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const { findByText, queryByText } = render(
    <Suspense fallback={null}>
      <p>page</p>
      <Broken />
    </Suspense>,
  );
  expect(await findByText("page")).not.toBeNull();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(queryByText("page")).not.toBeNull();
});

it("renders the fallback, from the props, when a guarded component fails", async () => {
  const Broken = guardLazy(
    ({ name }: { name: string }): never => {
      throw new Error(`chunk for ${name} failed`);
    },
    ({ name }) => <p>{name} could not load</p>,
  );
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const { findByText } = render(<Broken name="chart" />);
  expect(await findByText("chart could not load")).not.toBeNull();
});

// The rule the helpers exist for: a lazily loaded component is guarded where
// it is defined, so every place that renders it is safe.
const docsRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
// lib/dynamic is the loader itself, as next/dynamic was, and its own lazy()
// is what callers guard; build output holds copies of the sources.
const sources = globSync("**/*.{ts,tsx}", {
  cwd: docsRoot,
  exclude: [
    "node_modules/**",
    ".farm/**",
    ".vercel/**",
    ".source/**",
    "generated/**",
    "lib/dynamic.tsx",
  ],
}).map((file) => ({
  file,
  // Without comments that start a line: a `lazy(` in prose is not a call,
  // and a "/*" inside a string (a glob) must not hide the code after it.
  source: readFileSync(join(docsRoot, file), "utf8").replace(
    /^\s*\{?\/\*[^]*?\*\/|^\s*\/\/.*$/gm,
    "",
  ),
}));

it("wraps every React.lazy and lib/dynamic call in guardLazy", () => {
  const unguarded = sources.flatMap(({ file, source }) =>
    [...source.matchAll(/\b(?:lazy|dynamic)\(/g)]
      .filter((call) => !/\bguardLazy\(\s*$/.test(source.slice(0, call.index)))
      .map((call) => `${file}: ${call[0]}`),
  );
  expect(unguarded).toEqual([]);
});

// Each dynamic( loader is an import() written in the call itself, so the
// chunk a component loads is named where it is defined.
it("writes each lib/dynamic loader as a literal import()", () => {
  const indirect = sources.flatMap(({ file, source }) =>
    [...source.matchAll(/\bdynamic\((?!\s*\(\)\s*=>\s*import\()/g)].map(
      (call) => `${file}: ${source.slice(call.index, call.index + 40)}`,
    ),
  );
  expect(indirect).toEqual([]);
});

it("imports lazy and dynamic under their own names", () => {
  const aliased = sources
    .filter(({ source }) =>
      /\blazy\s+as\b|import\s+(?!dynamic\s)[^;]*?from\s*["'](?:@\/lib\/dynamic|next\/dynamic)["']/.test(
        source,
      ),
    )
    .map(({ file }) => file);
  expect(aliased).toEqual([]);
});
