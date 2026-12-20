import { describe, expect, it } from "vitest";
import { sedSpansIn, substitutionsOf } from "./sed.ts";

/** What each span of the line covers, and the substitutions of a script. */
const read = (line: string) =>
  sedSpansIn(line).map((span) =>
    span.kind === "option"
      ? line.slice(span.start, span.end)
      : [line.slice(span.start, span.end), span.substitutions],
  );

const s = (find: string, replace: string, flags = "") => ({
  find,
  replace,
  flags,
});

describe("sedSpansIn", () => {
  it("reads sed -i's script as find and replace, its options set apart", () => {
    expect(read("sed -i 's/old/new/g' src/a.ts")).toEqual([
      "-i",
      ["'s/old/new/g'", [s("old", "new", "g")]],
    ]);
  });

  it("reads macOS's empty suffix, a .bak suffix and --in-place", () => {
    expect(read("sed -i '' 's/a/b/' f")).toEqual([
      "-i",
      "''",
      ["'s/a/b/'", [s("a", "b")]],
    ]);
    expect(read('sed -i "" -e "s/a/b/I" f')).toEqual([
      "-i",
      '""',
      "-e",
      ['"s/a/b/I"', [s("a", "b", "I")]],
    ]);
    expect(read("sed -i.bak s/a/b/ f")).toEqual([
      "-i.bak",
      ["s/a/b/", [s("a", "b")]],
    ]);
    expect(read("sed --in-place -E 's/(a)+/\\1/' f")).toEqual([
      "--in-place",
      "-E",
      ["'s/(a)+/\\1/'", [s("(a)+", "\\1")]],
    ]);
    expect(read("sed -Ei 's/a/b/' f")).toEqual([
      "-Ei",
      ["'s/a/b/'", [s("a", "b")]],
    ]);
  });

  it("reads each -e script, and several substitutions in one script", () => {
    expect(read("sed -i -e 's/a/b/' -e 's|c|d|g' f g")).toEqual([
      "-i",
      "-e",
      ["'s/a/b/'", [s("a", "b")]],
      "-e",
      ["'s|c|d|g'", [s("c", "d", "g")]],
    ]);
    expect(read("sed -i 's/a/b/g; s#c#d#' f")).toEqual([
      "-i",
      ["'s/a/b/g; s#c#d#'", [s("a", "b", "g"), s("c", "d")]],
    ]);
  });

  it("unescapes an escaped delimiter and keeps other escapes", () => {
    expect(read("sed -i 's/a\\/b/c\\/d/' f")).toEqual([
      "-i",
      ["'s/a\\/b/c\\/d/'", [s("a/b", "c/d")]],
    ]);
    expect(read("sed -i 's|a\\.b|x\\|y|' f")).toEqual([
      "-i",
      ["'s|a\\.b|x\\|y|'", [s("a\\.b", "x|y")]],
    ]);
    // A bracket expression holds the delimiter as itself.
    expect(read("sed -i 's/[/]x/y/' f")).toEqual([
      "-i",
      ["'s/[/]x/y/'", [s("[/]x", "y")]],
    ]);
  });

  it("reads the script's quoting as bash does", () => {
    expect(read('sed -i "s/it\'s/it is/" f')).toEqual([
      "-i",
      ['"s/it\'s/it is/"', [s("it's", "it is")]],
    ]);
    expect(read("sed -i 's/a b/c'\"'\"'d/' f")).toEqual([
      "-i",
      ["'s/a b/c'\"'\"'d/'", [s("a b", "c'd")]],
    ]);
    expect(read('sed -i "s/\\$HOME/~/" f')).toEqual([
      "-i",
      ['"s/\\$HOME/~/"', [s("$HOME", "~")]],
    ]);
  });

  it("finds a sed among other commands and past redirections", () => {
    const line = "cd src && sed -i 's/a/b/' x.ts 2>&1 >/dev/null; ls";
    expect(read(line)).toEqual(["-i", ["'s/a/b/'", [s("a", "b")]]]);
    expect(read("  then sed -i 's/a/b/' f &&")).toEqual([
      "-i",
      ["'s/a/b/'", [s("a", "b")]],
    ]);
  });

  it("leaves a sed that only reads as written", () => {
    expect(read("sed 's/a/b/' f")).toEqual([]);
    expect(read("sed -n '1,20p' f")).toEqual([]);
    expect(read("cat f | sed -e 's/a/b/'")).toEqual([]);
  });

  it("leaves what it can't read for sure as written", () => {
    for (const line of [
      "sed -i 'y/abc/xyz/' f",
      "sed -i '/foo/s/a/b/' f",
      "sed -i '2s/a/b/' f",
      "sed -i 's/a/b/;/x/d' f",
      "sed -i 's/a/b/p' f",
      "sed -i 's/a/b/w out' f",
      "sed -i '{s/a/b/}' f",
      "sed -i 's//b/' f",
      "sed -i 's/a/b' f",
      "sed -i 's/a/b/",
      "sed -ie 's/a/b/' f",
      "sed -n -i 's/a/b/p' f",
      "sed -i -f script.sed f",
      'sed -i "s/$old/$new/" f',
      'sed -i "s/$(cat x)/y/" f',
      "sed -i s/a*/b/ f",
      "sed -i 's/a/b/'",
      "sed -i s/{a,b}/x/ f",
      "sed -i s/a/{1..1}/ f",
      "commands=(sed -i 's/a/b/' f)",
    ])
      expect(read(line), line).toEqual([]);
  });
});

describe("substitutionsOf", () => {
  it("reads a script over several lines as unknown", () => {
    expect(substitutionsOf("s/a/b/\ns/c/d/")).toBeUndefined();
    expect(substitutionsOf("s/a/b\\\nc/")).toBeUndefined();
  });

  it("reads a [ delimiter as the delimiter", () => {
    expect(substitutionsOf("s[a[b[")).toEqual([s("a", "b")]);
  });

  it("keeps quoted braces literal", () => {
    expect(read("sed -i 's/{a,b}/x/' f")).toEqual([
      "-i",
      ["'s/{a,b}/x/'", [s("{a,b}", "x")]],
    ]);
  });

  it("reads occurrence numbers and case flags", () => {
    expect(substitutionsOf("s/a/b/2")).toEqual([s("a", "b", "2")]);
    expect(substitutionsOf("s/a/b/gI")).toEqual([s("a", "b", "gI")]);
  });
});
