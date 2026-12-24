/**
 * The value of JSON text cut off part way, as far as it goes: open strings,
 * arrays and objects are closed, and a key or value still being written is
 * left out. Undefined when nothing parses yet.
 */
export function parsePartialJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Completed below.
  }
  const closers: string[] = [];
  let inString = false;
  let escaped = false;
  /** The longest prefix that ends where a value is complete, with the closers it needs then. */
  let safe = "";
  let safeClosers: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{") closers.push("}");
    else if (c === "[") closers.push("]");
    else if (c === "}" || c === "]") closers.pop();
    if (c === "," || c === "{" || c === "[") {
      safe = text.slice(0, c === "," ? i : i + 1);
      safeClosers = closers.slice();
    }
  }
  const attempts: string[] = [];
  // The text as it stands, with an open string closed.
  let tail = text;
  if (inString) tail += escaped ? '\\"' : '"';
  // A number cut off at its point or exponent, as far as it is one.
  else tail = tail.replace(/(\d)(?:\.|(?:\.\d+)?[eE][+-]?)$/, "$1");
  attempts.push(tail + closers.slice().reverse().join(""));
  // Up to the last complete member, when the one after it is half written.
  attempts.push(safe + safeClosers.slice().reverse().join(""));
  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt);
    } catch {
      // Try the next.
    }
  }
  return undefined;
}
