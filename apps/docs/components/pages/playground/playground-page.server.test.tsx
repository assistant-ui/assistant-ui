import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { prerender } from "react-dom/static";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

it("puts UI Builder controls inside the initial server HTML when AI is disabled", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED", undefined);
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", undefined);
  const { default: PlaygroundPage } = await import("./playground-page");
  const { prelude } = await prerender(
    <NuqsTestingAdapter searchParams="?vp=tablet&vw=768">
      <PlaygroundPage />
    </NuqsTestingAdapter>,
  );
  const html = await new Response(prelude).text();
  const main = html.split("</main>")[0];
  expect(main).toContain('aria-label="Create Project"');
  expect(main).toContain("768px");
});
