import { describe, expect, it } from "vitest";
import { expectMarkdownHeaders } from "@/test/markdown-response";
import { pricingPlans } from "../pricing/pricing-data";
import { GET } from "./route";

describe("GET", () => {
  it("returns pricing markdown", async () => {
    const response = await GET();
    const body = await response.text();
    expect(body).toContain("## The library");
    expect(body).toContain("## assistant-cloud");
    const sections = body.split(/^## /m);
    for (const plan of pricingPlans) {
      const lines = sections
        .find((section) => section.startsWith(`${plan.name}\n`))
        ?.split("\n");
      expect(lines, plan.name).toContain(
        `Price: ${plan.price}${plan.period ?? ""}`,
      );
      expect(lines, plan.name).toContain(`URL: ${plan.href}`);
    }

    expectMarkdownHeaders(response);
  });
});
