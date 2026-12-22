/**
 * Upper bound on how many objects and arrays may be nested inside a JSON
 * value taken from a stream. `JSON.parse` has no such bound, while the code
 * that later serializes, compares and renders the value is recursive, so a
 * few kilobytes of brackets would exhaust its stack.
 */
export const MAX_JSON_DEPTH = 512;

export class JsonDepthError extends Error {
  constructor() {
    super(
      `Stream chunk exceeds the maximum JSON nesting depth (${MAX_JSON_DEPTH})`,
    );
  }
}

export type JsonTextDepth = {
  depth: number;
  inString: boolean;
  escaped: boolean;
};

/** A frame can split a string escape or contain an entire nested argument as text. */
export const advanceJsonDepth = (
  text: string,
  previous?: JsonTextDepth,
): JsonTextDepth => {
  let { depth = 0, inString = false, escaped = false } = previous ?? {};
  const structural = /["\\{}[\]]/g;
  if (escaped && text.length > 0) {
    structural.lastIndex = 1;
    escaped = false;
  }
  while (structural.test(text)) {
    const char = text[structural.lastIndex - 1];
    if (char === '"') inString = !inString;
    else if (inString) {
      if (char === "\\") {
        escaped = structural.lastIndex === text.length;
        structural.lastIndex++;
      }
    } else if (char === "{" || char === "[") {
      if (++depth > MAX_JSON_DEPTH) throw new JsonDepthError();
    } else if (char === "}" || char === "]") {
      depth = Math.max(0, depth - 1);
    }
  }
  return { depth, inString, escaped };
};

/** Iterative on purpose: it has to survive the values it turns away. */
export const exceedsJsonDepth = (
  value: unknown,
  maxDepth: number = MAX_JSON_DEPTH,
): boolean => {
  let level = [value];
  for (let depth = 0; level.length > 0; depth++) {
    const next: unknown[] = [];
    for (const item of level) {
      if (typeof item !== "object" || item === null) continue;
      if (depth >= maxDepth) return true;
      for (const child of Array.isArray(item) ? item : Object.values(item)) {
        if (typeof child === "object" && child !== null) next.push(child);
      }
    }
    level = next;
  }
  return false;
};

/**
 * Throws so that the stream fails rather than losing the chunk: this is a
 * limit, as for an over-long line, not a malformed frame, and the chunk could
 * carry a tool result or an approval.
 */
export const assertJsonDepth = (value: unknown, parentDepth = 0): void => {
  const remaining = MAX_JSON_DEPTH - parentDepth;
  if (remaining < 0 || exceedsJsonDepth(value, remaining)) {
    throw new JsonDepthError();
  }
};
