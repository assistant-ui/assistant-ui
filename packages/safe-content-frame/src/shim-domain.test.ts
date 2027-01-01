// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const LISTED = "scf.web-sandbox.dev";
const EARLIER = "scf.auiusercontent.com";
const CHECK_ORIGIN = `https://check.${LISTED}`;
const DAY_MS = 24 * 60 * 60 * 1000;

const check = () => document.querySelector("iframe");

/** A new page: the module's memory is gone, the browser's storage is not. */
async function openPage() {
  vi.resetModules();
  const { defaultShimDomain } = await import("./shim-domain");
  return (product = "my-app") => defaultShimDomain(product);
}

function answer(
  data: unknown,
  { origin = CHECK_ORIGIN, source = check()!.contentWindow } = {},
) {
  window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
}

describe("defaultShimDomain", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it.each([
    [true, LISTED],
    [false, EARLIER],
    ["true", EARLIER],
  ])("follows the browser's answer %j to %s", async (listed, domain) => {
    const defaultShimDomain = await openPage();
    const result = defaultShimDomain();
    answer({ type: "listed", listed });

    await expect(result).resolves.toBe(domain);
    expect(check()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("asks once for frames that start together", async () => {
    const defaultShimDomain = await openPage();
    const results = [defaultShimDomain(), defaultShimDomain()];
    expect(document.querySelectorAll("iframe")).toHaveLength(1);
    answer({ type: "listed", listed: true });

    await expect(Promise.all(results)).resolves.toEqual([LISTED, LISTED]);
  });

  it("asks on the shim path of each product", async () => {
    const defaultShimDomain = await openPage();
    const first = defaultShimDomain("one");
    expect(new URL(check()!.src).pathname).toBe("/one/shim.html");
    answer({ type: "listed", listed: true });
    await first;

    const second = defaultShimDomain("two");
    expect(new URL(check()!.src).pathname).toBe("/two/shim.html");
    answer({ type: "listed", listed: false });
    await expect(second).resolves.toBe(EARLIER);
    await expect(defaultShimDomain("one")).resolves.toBe(LISTED);
  });

  it("asks while the page has no body yet", async () => {
    const body = document.body;
    body.remove();
    try {
      const result = (await openPage())();
      answer({ type: "listed", listed: true });
      await expect(result).resolves.toBe(LISTED);
    } finally {
      document.documentElement.append(body);
    }
  });

  it("falls back when the check never answers", async () => {
    const defaultShimDomain = await openPage();
    const result = defaultShimDomain();
    await vi.advanceTimersByTimeAsync(1500);

    await expect(result).resolves.toBe(EARLIER);
    expect(check()).toBeNull();
  });

  it("falls back soon after a blocked check loads an error page", async () => {
    const defaultShimDomain = await openPage();
    const result = defaultShimDomain();
    check()!.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(200);

    await expect(result).resolves.toBe(EARLIER);
  });

  it("ignores answers from anything but the check", async () => {
    const defaultShimDomain = await openPage();
    const result = defaultShimDomain();
    const yes = { type: "listed", listed: true };
    answer(yes, { origin: "https://attacker.example" });
    answer(yes, { source: window });
    await vi.advanceTimersByTimeAsync(1500);

    await expect(result).resolves.toBe(EARLIER);
  });

  it("remembers the answer for a day and then asks again", async () => {
    const first = (await openPage())();
    answer({ type: "listed", listed: false });
    await first;

    vi.setSystemTime(Date.now() + DAY_MS - 1);
    await expect((await openPage())()).resolves.toBe(EARLIER);

    vi.setSystemTime(Date.now() + 1);
    const later = (await openPage())();
    answer({ type: "listed", listed: true });
    await expect(later).resolves.toBe(LISTED);
  });

  it("works where storage is blocked", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const result = (await openPage())();
    answer({ type: "listed", listed: true });

    await expect(result).resolves.toBe(LISTED);
  });
});
