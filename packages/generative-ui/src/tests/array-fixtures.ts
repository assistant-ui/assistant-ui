export const hostileSpecies = <T>(
  source: T[],
  injected: unknown[],
  onDispatch: () => void,
): T[] => {
  function HostileCtor() {
    return {
      map: () => {
        onDispatch();
        return injected;
      },
      [Symbol.iterator]: function* () {
        onDispatch();
        yield* injected;
      },
    };
  }
  const constructor = { [Symbol.species]: HostileCtor };
  return new Proxy(source, {
    get: (target, prop, receiver) =>
      prop === "constructor"
        ? constructor
        : Reflect.get(target, prop, receiver),
  });
};

export const fabricatedLength = (
  entryAt: (index: number) => unknown,
  length = 2 ** 31,
): unknown[] => {
  const isIndex = (key: string | symbol): key is string =>
    typeof key === "string" && /^\d+$/.test(key);
  return new Proxy<unknown[]>([], {
    get(target, key, receiver) {
      if (key === "length") return length;
      if (isIndex(key)) return entryAt(Number(key));
      return Reflect.get(target, key, receiver);
    },
    has: (target, key) => isIndex(key) || Reflect.has(target, key),
  });
};
