// A cap counts UTF-16 code units, so it can land between the two halves of a
// surrogate pair; cutting there leaves a lone surrogate that renders as U+FFFD.
export const sliceAtCodePoint = (value: string, cap: number): string => {
  if (cap <= 0) return "";
  if (value.length <= cap) return value;
  const last = value.charCodeAt(cap - 1);
  const next = value.charCodeAt(cap);
  return value.slice(
    0,
    last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff
      ? cap - 1
      : cap,
  );
};
