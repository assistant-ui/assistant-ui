// A non-empty authority that runs to the first `/` or `?` without a backslash, `@`, `#`, or whitespace: `URL` stops the host at a backslash and discards tabs and newlines, whereas React Native on iOS splits the address the RFC 3986 way and percent-encodes a `#` when it cannot parse the string, so the image could be fetched from another origin than the one that was checked.
const PLAIN_AUTHORITY = /^https?:\/\/[^/?#\\@\s]+(?:[/?]|$)/i;

export function allowedImageSrc(
  src: string | undefined,
  imageOrigins: readonly string[] | undefined,
): boolean {
  if (imageOrigins === undefined) return true;
  if (typeof src !== "string") return false;
  if (/^data:image\//i.test(src)) return true;
  if (!PLAIN_AUTHORITY.test(src)) return false;
  let origin: string;
  try {
    origin = new URL(src).origin;
  } catch {
    return false;
  }
  return imageOrigins.some((entry) => {
    try {
      return new URL(entry).origin === origin;
    } catch {
      return false;
    }
  });
}

export function imageStyle(
  size: string | number | undefined,
  round: boolean | undefined,
) {
  const numericSize = typeof size === "number" ? size : undefined;
  const style =
    numericSize === undefined
      ? undefined
      : round
        ? { width: `${numericSize}px`, height: `${numericSize}px` }
        : { maxWidth: `${numericSize}px` };
  return { numericSize, style };
}
