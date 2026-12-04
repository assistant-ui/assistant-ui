import { describe, expect, it } from "vitest";
import {
  createHistoryWriteChain,
  createThreadHistoryWriter,
} from "./history-write-chain";

const deferred = () => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("createHistoryWriteChain", () => {
  it("starts the first write synchronously and serializes later writes for the same id", async () => {
    const writes = createHistoryWriteChain();
    const firstGate = deferred();
    const secondGate = deferred();
    const calls: string[] = [];

    const first = writes.chain("one", () => {
      calls.push("first");
      return firstGate.promise;
    });
    expect(calls).toEqual(["first"]);

    const second = writes.chain("one", () => {
      calls.push("second");
      return secondGate.promise;
    });
    const third = writes.chain("one", () => {
      calls.push("third");
      return Promise.resolve();
    });
    expect(calls).toEqual(["first"]);
    expect(writes.pending("one")).toBe(third);

    firstGate.resolve();
    await first;
    expect(calls).toEqual(["first", "second"]);
    expect(writes.pending("one")).toBe(third);

    secondGate.resolve();
    await Promise.all([second, third]);
    expect(calls).toEqual(["first", "second", "third"]);
    expect(writes.pending("one")).toBeUndefined();
  });

  it("starts writes for different ids concurrently", async () => {
    const writes = createHistoryWriteChain();
    const firstGate = deferred();
    const calls: string[] = [];

    const first = writes.chain("one", () => {
      calls.push("one");
      return firstGate.promise;
    });
    const second = writes.chain("two", () => {
      calls.push("two");
      return Promise.resolve();
    });

    expect(calls).toEqual(["one", "two"]);
    await second;
    expect(writes.pending("one")).toBe(first);
    expect(writes.pending("two")).toBeUndefined();

    firstGate.resolve();
    await first;
    expect(writes.pending("one")).toBeUndefined();
  });

  it("runs the next write after a rejection", async () => {
    const writes = createHistoryWriteChain();
    const firstGate = deferred();
    const secondGate = deferred();
    const error = new Error("write failed");
    const calls: string[] = [];

    const first = writes.chain("one", () => firstGate.promise);
    const second = writes.chain("one", () => {
      calls.push("second");
      return secondGate.promise;
    });
    firstGate.reject(error);

    await expect(first).rejects.toBe(error);
    expect(writes.pending("one")).toBe(second);
    secondGate.resolve();
    await expect(second).resolves.toBeUndefined();
    expect(calls).toEqual(["second"]);
    expect(writes.pending("one")).toBeUndefined();
  });

  it("turns a synchronous throw into a rejected promise and permits a later write", async () => {
    const writes = createHistoryWriteChain();
    const error = new Error("write failed");
    const first = writes.chain("one", () => {
      throw error;
    });
    const second = writes.chain("one", () => Promise.resolve());

    await expect(first).rejects.toBe(error);
    await expect(second).resolves.toBeUndefined();
    expect(writes.pending("one")).toBeUndefined();
  });

  it("serializes later writes after an in-flight entry moves to another id", async () => {
    const writes = createHistoryWriteChain();
    const firstGate = deferred();
    const calls: string[] = [];
    const first = writes.chain("old", () => firstGate.promise);

    expect(writes.move("old", "new")).toBe(first);
    const second = writes.chain("new", () => {
      calls.push("second");
      return Promise.resolve();
    });

    await Promise.resolve();
    expect(calls).toEqual([]);
    expect(writes.pending("old")).toBeUndefined();
    expect(writes.pending("new")).toBe(second);
    firstGate.resolve();
    await Promise.all([first, second]);
    expect(calls).toEqual(["second"]);
    expect(writes.pending("new")).toBeUndefined();
  });

  it("drops an in-flight entry moved to no id", () => {
    const writes = createHistoryWriteChain();
    const first = writes.chain("old", () => new Promise<void>(() => {}));

    expect(writes.move("old", undefined)).toBe(first);
    expect(writes.pending("old")).toBeUndefined();
    expect(writes.move("old", "new")).toBeUndefined();
  });
});

describe("createThreadHistoryWriter", () => {
  it("shares a pending append and records its id on success", async () => {
    const writer = createThreadHistoryWriter("on-success");
    const gate = deferred();
    const append = () => {
      throw new Error("duplicate append");
    };
    const first = writer.append("id", () => gate.promise)!;
    expect(writer.append("id", append)?.promise).toBe(first.promise);
    expect(writer.recorded.has("id")).toBe(false);

    gate.resolve();
    await first.promise;
    expect(writer.recorded.has("id")).toBe(true);
    expect(writer.append("id", append)).toBeUndefined();
  });

  it("records an append reused after a keep-history reset", async () => {
    const writer = createThreadHistoryWriter("on-success");
    const gate = deferred();
    let calls = 0;
    const append = () => {
      calls++;
      return gate.promise;
    };
    const first = writer.append("id", append)!;
    writer.reset("keep-history");
    const reused = writer.append("id", append)!;
    expect(reused.promise).toBe(first.promise);

    gate.resolve();
    await reused.promise;
    writer.append("id", append);
    expect(calls).toBe(1);
  });

  it("isolates a new thread from a late success for the same id", async () => {
    const writer = createThreadHistoryWriter("on-success");
    const oldGate = deferred();
    const newGate = deferred();
    const old = writer.append("id", () => oldGate.promise)!;

    writer.reset("clear-history");
    const current = writer.append("id", () => newGate.promise)!;
    oldGate.resolve();
    await old.promise;
    expect(writer.recorded.has("id")).toBe(false);
    expect(writer.writes.pending("id")).toBe(current.promise);

    newGate.resolve();
    await current.promise;
    expect(writer.recorded.has("id")).toBe(true);
  });

  it("preserves optimistic records and queued writes across a scope change", async () => {
    const writer = createThreadHistoryWriter("on-start");
    const gate = deferred();
    const old = writer.append("id", () => gate.promise)!;
    const updateGate = deferred();
    const calls: string[] = [];
    expect(writer.recorded.has("id")).toBe(true);

    writer.reset("keep-history");
    const current = writer.update("id", () => {
      calls.push("update");
      return updateGate.promise;
    });
    expect(calls).toEqual([]);
    gate.reject(new Error("old append failed"));
    await expect(old.promise).rejects.toThrow("old append failed");
    old.restorePendingParent("id", "old-parent");
    expect(writer.pendingParents.has("id")).toBe(false);
    expect(writer.recorded.has("id")).toBe(true);
    expect(calls).toEqual(["update"]);
    updateGate.resolve();
    await current.promise;
  });

  it("lets a failed optimistic append retry and defers recovery to the latest write", async () => {
    const writer = createThreadHistoryWriter("on-start");
    const gate = deferred();
    const appended = writer.append("id", () => gate.promise)!;
    const updated = writer.update("id", async () => {
      throw new Error("update failed");
    });
    gate.reject(new Error("append failed"));
    await appended.promise.catch(() =>
      appended.restorePendingParent("wire-id", "old-parent"),
    );
    expect(writer.pendingParents.has("wire-id")).toBe(false);
    await expect(updated.promise).rejects.toThrow("update failed");
    updated.restorePendingParent("wire-id", "current-parent");
    expect(writer.pendingParents.get("wire-id")).toBe("current-parent");
    expect(writer.recorded.has("id")).toBe(false);
    await writer.append("id", async () => {})!.promise;
    expect(writer.recorded.has("id")).toBe(true);
  });
});
