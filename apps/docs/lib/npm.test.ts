import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFarmDataCache } from "@farm.js/core/cache";
vi.unmock("@farm.js/core/cache");

import {
  NPM_REVALIDATE,
  getDownloadsRange,
  getLastWeek,
  getWeeklyDownloads,
} from "./npm";

const fetchMock = vi.fn();

const respond = (body: unknown, ok = true, status = 200) =>
  fetchMock.mockImplementation(
    async () =>
      new Response(JSON.stringify(body), { status: ok ? 200 : status }),
  );

const range = (revalidate?: number) =>
  getDownloadsRange(
    "@assistant-ui/react",
    "2026-08-01",
    "2026-08-31",
    revalidate,
  );

describe("npm", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    getFarmDataCache().clear();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    getFarmDataCache().clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads a range and carries its revalidation to the data cache", async () => {
    respond({ downloads: [{ day: "2026-08-01", downloads: 7 }] });

    await expect(range()).resolves.toEqual([
      { day: "2026-08-01", downloads: 7 },
    ]);
    await range();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + NPM_REVALIDATE.WARM * 1000 + 1);
    await range();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps settled history for the longer revalidation period", async () => {
    respond({ downloads: [] });
    await range(NPM_REVALIDATE.COLD);
    vi.setSystemTime(Date.now() + NPM_REVALIDATE.WARM * 1000 + 1);
    await range(NPM_REVALIDATE.COLD);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + NPM_REVALIDATE.COLD * 1000);
    await range(NPM_REVALIDATE.COLD);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("bypasses the cache at revalidate zero", async () => {
    respond({ downloads: [] });
    await range(0);
    await range(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ cache: "no-store" });
  });

  it("does not cache a refused read", async () => {
    respond(null, false, 429);
    await expect(range()).resolves.toBeNull();
    respond({ downloads: [{ day: "2026-08-01", downloads: 7 }] });
    await expect(range()).resolves.toEqual([
      { day: "2026-08-01", downloads: 7 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reads a refused request as no data, quietly", async () => {
    respond(null, false, 429);

    await expect(range()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("says when npm answers with an error", async () => {
    respond(null, false, 503);

    await expect(range()).resolves.toBeNull();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("503"));
  });

  it("reads a week npm has no record of as none, quietly", async () => {
    respond(null, false, 404);

    await expect(getLastWeek("tw-shimmer")).resolves.toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("reads a package npm has no downloads for as an empty range", async () => {
    respond(null, false, 404);

    await expect(range()).resolves.toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("reads the week npm names alongside its count", async () => {
    respond({ downloads: 926_410, start: "2026-09-02", end: "2026-09-08" });

    await expect(getLastWeek("@assistant-ui/react")).resolves.toEqual({
      downloads: 926_410,
      start: "2026-09-02",
      end: "2026-09-08",
    });
  });

  it("keeps the count when npm names no window", async () => {
    respond({ downloads: 926_410 });

    await expect(getWeeklyDownloads("@assistant-ui/react")).resolves.toBe(
      926_410,
    );
  });

  it("drops a window npm cannot have meant", async () => {
    respond({ downloads: 926_410, start: "2026-09-02", end: "not-a-day" });

    await expect(getLastWeek("@assistant-ui/react")).resolves.toEqual({
      downloads: 926_410,
      start: "2026-09-02",
      end: null,
    });
  });

  it("names the error when the request never lands", async () => {
    fetchMock.mockRejectedValue(new Error("socket hang up"));

    await expect(getWeeklyDownloads("@assistant-ui/react")).resolves.toBeNull();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("/downloads/point/last-week/@assistant-ui/react"),
      expect.any(Error),
    );
  });
});
