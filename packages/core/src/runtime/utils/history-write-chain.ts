export const createHistoryWriteChain = () => {
  const writes = new Map<string, Promise<void>>();

  const track = (id: string, write: Promise<void>) => {
    writes.set(id, write);
    const settle = () => {
      if (writes.get(id) === write) writes.delete(id);
    };
    void write.then(settle, settle);
  };

  return {
    pending: (id: string) => writes.get(id),
    chain: (id: string, write: () => Promise<void>): Promise<void> => {
      const pending = writes.get(id);
      let next: Promise<void>;
      if (pending) {
        next = pending.then(write, write);
      } else {
        try {
          next = Promise.resolve(write());
        } catch (error) {
          next = Promise.reject(error);
        }
      }
      track(id, next);
      return next;
    },
    move: (oldId: string, newId: string | undefined) => {
      const pending = writes.get(oldId);
      if (!pending) return undefined;
      writes.delete(oldId);
      if (newId !== undefined) track(newId, pending);
      return pending;
    },
  };
};

export const createThreadHistoryWriter = (
  recordAppend: "on-start" | "on-success",
) => {
  let chain = createHistoryWriteChain();
  let generation = 0;
  const recorded = new Set<string>();
  const pendingParents = new Map<string, string | null>();

  const track = (
    id: string,
    start: () => Promise<void>,
    record?: typeof recordAppend,
  ) => {
    const owner = generation;
    if (record === "on-start") recorded.add(id);
    const promise = start();
    if (record === "on-start") {
      void promise.catch(() => {
        if (generation === owner) recorded.delete(id);
      });
    } else if (record === "on-success") {
      void promise.then(
        () => {
          if (generation === owner) recorded.add(id);
        },
        () => {},
      );
    }
    return {
      promise,
      restorePendingParent: (messageId: string, parentId: string | null) => {
        const pending = chain.pending(id);
        if (
          generation === owner &&
          (pending === undefined || pending === promise)
        ) {
          pendingParents.set(messageId, parentId);
        }
      },
    };
  };

  return {
    recorded,
    pendingParents,
    get writes() {
      return chain;
    },
    reset: (mode: "keep-history" | "clear-history") => {
      generation++;
      if (mode === "clear-history") {
        chain = createHistoryWriteChain();
        recorded.clear();
        pendingParents.clear();
      }
    },
    append: (id: string, append: () => Promise<void>) => {
      if (recorded.has(id)) return;
      if (recordAppend === "on-success") {
        const pending = chain.pending(id);
        if (pending) return track(id, () => pending);
      }
      return track(id, () => chain.chain(id, append), recordAppend);
    },
    update: (id: string, update: () => Promise<void>) =>
      track(id, () => chain.chain(id, update), "on-success"),
  };
};
