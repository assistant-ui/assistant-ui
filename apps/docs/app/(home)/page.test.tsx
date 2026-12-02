// @vitest-environment jsdom

import { existsSync } from "node:fs";
import path from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

type Tab = {
  id: string;
  caption: string;
  excerptNote?: string;
  docs: string;
  html: string;
};

vi.mock("@farm.js/core/cache", async (importOriginal) => ({
  ...(await importOriginal()),
  unstable_cache: <T,>(fn: T) => fn,
}));
vi.mock("@/lib/github", () => ({ getRepo: async () => null }));
vi.mock("@/lib/npm", () => ({ getWeeklyDownloads: async () => null }));
vi.mock("@/lib/element-source", () => ({
  highlightElementSource: async (code: string) =>
    code
      .split("\n")
      .map((line) => `<span class="line">${line}</span>`)
      .join("\n"),
}));
vi.mock("@/components/pages/home/hero", () => ({ Hero: () => null }));
vi.mock("@/components/pages/home/demo", () => ({ HomeDemo: () => null }));
vi.mock("@/components/pages/home/library-body", () => ({
  LibraryBody: ({ setupTabs }: { setupTabs: Tab[] }) => (
    <ul>
      {setupTabs.map((tab) => (
        <li key={tab.id} aria-label={tab.id} data-docs={tab.docs}>
          <p>{tab.caption}</p>
          {tab.excerptNote && <small>{tab.excerptNote}</small>}
          {tab.html}
        </li>
      ))}
    </ul>
  ),
}));

import HomePage from "./page";
import { rewriteMovedDocsPath } from "@/lib/moved-docs";

afterEach(cleanup);

const repoRoot = path.resolve(__dirname, "../../../..");

it("gives the Mastra tab its own snippet and a real docs page", async () => {
  render(await HomePage());

  const mastra = screen.getByRole("listitem", { name: "mastra" });
  const aiSdk = screen.getByRole("listitem", { name: "ai-sdk" });
  expect(mastra.textContent).not.toBe(aiSdk.textContent);
  expect(mastra.textContent).toContain(
    "api: process.env.NEXT_PUBLIC_MASTRA_URL!",
  );

  const linked = mastra.getAttribute("data-docs")!;
  const docs = (rewriteMovedDocsPath(linked) ?? linked).split("#")[0]!;
  expect(
    existsSync(path.join(repoRoot, "apps/docs/content", `${docs}.mdx`)),
  ).toBe(true);
});

it("labels only the abridged setup snippets", async () => {
  render(await HomePage());

  for (const id of ["langgraph", "custom"]) {
    expect(
      screen.getByRole("listitem", { name: id }).querySelector("small")
        ?.textContent,
    ).toMatch(/^Abridged excerpt\./);
  }
  expect(
    screen.getByRole("listitem", { name: "ai-sdk" }).querySelector("small"),
  ).toBeNull();
});

it("describes the organization that operates the site", async () => {
  const { container } = render(await HomePage());
  const schema = JSON.parse(
    container.querySelector('script[type="application/ld+json"]')!.textContent!,
  );
  expect(schema).toMatchObject({
    "@type": "Organization",
    legalName: "AgentbaseAI Inc.",
    address: { "@type": "PostalAddress" },
    contactPoint: { "@type": "ContactPoint", contactType: "sales" },
  });
});
