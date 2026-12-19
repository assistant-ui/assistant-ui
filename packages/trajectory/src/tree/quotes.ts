/** A line with what its quotes hold replaced by spaces, columns kept. */
export function blankQuotes(line: string): string {
  let out = "";
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quote) {
      if (c === "\\" && quote === '"') {
        out += "  ";
        i++;
        continue;
      }
      if (c === quote) quote = "";
      out += c === quote || !quote ? c : " ";
      continue;
    }
    if (c === "\\") {
      out += c + (line[i + 1] ?? "");
      i++;
      continue;
    }
    if (c === "'" || c === '"') quote = c;
    out += c;
  }
  return out;
}
