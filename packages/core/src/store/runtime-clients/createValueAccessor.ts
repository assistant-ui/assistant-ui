// Module scope prevents value-returning getters from putting render state into the caller's V8 closure context.
export function createValueAccessor<T>(value: T) {
  return () => value;
}
