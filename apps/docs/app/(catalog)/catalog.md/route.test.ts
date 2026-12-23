import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/catalog", async (importOriginal) => {
  const catalog = await importOriginal<typeof import("@/lib/catalog")>();
  const item = catalog.CATALOG_ITEMS[0]!;
  return {
    ...catalog,
    CATALOG_ITEMS: [
      ...catalog.CATALOG_ITEMS,
      { ...item, slug: "visible-addon" },
      { ...item, slug: "hidden-addon", hidden: true },
    ],
  };
});

const get = async () => {
  vi.resetModules();
  const { GET } = await import("./route");
  return GET();
};

afterEach(() => {
  vi.resetModules();
});

describe("catalog markdown route", () => {
  it("lists every product", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("Slug: cloud");
    expect(body).toContain("Specify an action for each tool");
    expect(body).toContain("Works out of the box:");
    expect(body).toContain("/install.md?items=");
    expect(body).not.toMatch(/\b(?:cart|shop|checkout)\b/i);
  });

  it("omits hidden entries from the auxiliary listing", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("- visible-addon:");
    expect(body).not.toContain("hidden-addon");
  });
});
