// Plain assignment to `__proto__` would replace the prototype instead of adding an own property.
export const setOwnProperty = (
  target: Record<string, unknown>,
  key: string,
  value: unknown,
) => {
  if (key === "__proto__") {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  } else {
    target[key] = value;
  }
};
