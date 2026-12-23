import {
  createJsonParserBackend,
  type JsonParserBackend,
} from "./json-parser-backend";
import {
  getPartialJsonObjectMeta,
  parsePartialJsonObject,
} from "./parse-partial-json-object";
import type { ReadonlyJSONObject, ReadonlyJSONValue } from "./json-value";

type JSONPath = (string | number)[];
type MutableJSONObject = Record<string, ReadonlyJSONValue>;
type MutableJSONContainer = MutableJSONObject | ReadonlyJSONValue[];

type ObjectFrame = {
  kind: "object";
  path: JSONPath;
  state: "first-key-or-end" | "key" | "colon" | "value" | "comma-or-end";
  key?: string | undefined;
};

type ArrayFrame = {
  kind: "array";
  path: JSONPath;
  state: "first-value-or-end" | "value" | "comma-or-end";
  index: number;
};

type Frame = ObjectFrame | ArrayFrame;

type TextChunk = {
  length: number;
  previous: TextChunk | undefined;
  value: string;
};

type StringToken =
  | {
      kind: "string";
      role: "key";
      value: string;
      escape: "none" | "single" | "unicode";
      unicode: string;
    }
  | {
      kind: "string";
      role: "value";
      path: JSONPath;
      value: string;
      escape: "none" | "single" | "unicode";
      unicode: string;
    };

type NumberState =
  | "sign"
  | "zero"
  | "integer"
  | "point"
  | "fraction"
  | "exponent"
  | "exponent-sign"
  | "exponent-digits";

type NumberToken = {
  kind: "number";
  path: JSONPath;
  value: string;
  state: NumberState;
  /** How many leading characters of `value` the last write converted. */
  written: number;
};

type LiteralToken = {
  kind: "literal";
  value: "true" | "false" | "null";
  offset: number;
};

type Token = StringToken | NumberToken | LiteralToken;

// For each state, the count of characters at the end of the token that are
// not yet part of a complete JSON number. Zero means the token is complete.
const NUMBER_INCOMPLETE_SUFFIX: Record<NumberState, number> = {
  sign: 1,
  zero: 0,
  integer: 0,
  point: 1,
  fraction: 0,
  exponent: 1,
  "exponent-sign": 2,
  "exponent-digits": 0,
};

// A conversion reads the whole token, so a number still streaming past this
// length is converted again only after it has doubled in length. That keeps
// the total work linear when a long number arrives in many small deltas.
const MAX_EAGER_NUMBER_LENGTH = 1024;

type PendingWrite = {
  previous: PendingWrite | undefined;
  path: JSONPath;
  value: ReadonlyJSONValue;
};

type SnapshotCost = {
  textLength: number;
  cost: number;
};

/**
 * Publishing a snapshot copies the whole argument tree, so the previous
 * snapshot stays current until the text has grown by one character for every
 * SNAPSHOT_COST_PER_CHARACTER units that snapshot cost. Copying is then bounded
 * per received character, and a small tree still publishes on every delta.
 */
const SNAPSHOT_COST_PER_CHARACTER = 256;
/** Copy costs, measured in units of one array entry. */
const OBJECT_ENTRY_COST = 8;
const CONTAINER_COST = 4;

const JSON_WHITESPACE = /^[\t\n\r ]$/;
const HEX_DIGIT = /^[0-9a-fA-F]$/;
const SINGLE_ESCAPES: Record<string, string> = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
};

const nextNumberState = (
  state: NumberState,
  char: string,
): NumberState | undefined => {
  const isDigit = char >= "0" && char <= "9";
  const isExponent = char === "e" || char === "E";
  switch (state) {
    case "sign":
      return char === "0" ? "zero" : isDigit ? "integer" : undefined;
    case "zero":
      return char === "." ? "point" : isExponent ? "exponent" : undefined;
    case "integer":
      if (isDigit) return "integer";
      return char === "." ? "point" : isExponent ? "exponent" : undefined;
    case "point":
      return isDigit ? "fraction" : undefined;
    case "fraction":
      return isDigit ? "fraction" : isExponent ? "exponent" : undefined;
    case "exponent":
      if (char === "+" || char === "-") return "exponent-sign";
      return isDigit ? "exponent-digits" : undefined;
    case "exponent-sign":
    case "exponent-digits":
      return isDigit ? "exponent-digits" : undefined;
  }
};

const isContainer = (value: unknown): value is MutableJSONContainer =>
  typeof value === "object" && value !== null;

const setValue = (
  target: MutableJSONContainer,
  key: string | number,
  value: ReadonlyJSONValue,
) => {
  if (
    key === "__proto__" ||
    (key === "constructor" &&
      isContainer(value) &&
      Object.hasOwn(value, "prototype"))
  )
    throw new Error("Unsafe argument key");
  (target as Record<string | number, ReadonlyJSONValue>)[key] = value;
};

const cloneContainer = (value: MutableJSONContainer): MutableJSONContainer => {
  if (Array.isArray(value)) return [...value];
  const copy: MutableJSONObject = {};
  for (const key of Object.keys(value)) {
    setValue(copy, key, value[key]!);
  }
  return copy;
};

const writeAtPath = (
  root: MutableJSONObject,
  path: JSONPath,
  value: ReadonlyJSONValue,
  ownedContainers: Set<MutableJSONContainer>,
): MutableJSONObject => {
  const update = (
    container: MutableJSONContainer,
    depth: number,
  ): MutableJSONContainer => {
    const target = ownedContainers.has(container)
      ? container
      : cloneContainer(container);
    ownedContainers.add(target);
    const key = path[depth]!;

    if (depth === path.length - 1) {
      setValue(target, key, value);
      if (isContainer(value)) ownedContainers.add(value);
      return target;
    }

    const child = target[key as keyof typeof target];
    if (!isContainer(child)) throw new Error("Invalid incremental JSON path");
    setValue(target, key, update(child, depth + 1));
    return target;
  };

  return update(root, 0) as MutableJSONObject;
};

const createArgsSnapshot = (
  root: MutableJSONObject,
  state: "complete" | "partial",
  partialPath: JSONPath,
): ReadonlyJSONObject => {
  const result = parsePartialJsonObject("")! as MutableJSONObject;
  for (const key of Object.keys(root)) {
    setValue(result, key, root[key]!);
  }

  const meta = getPartialJsonObjectMeta(result)!;
  meta.state = state;
  meta.partialPath = partialPath.map(String);
  return result;
};

/** Replaces every nested container by a copy, in place, and returns what that cost. */
const materializeArgsSnapshot = (args: ReadonlyJSONObject): number => {
  let cost = 0;
  const pending: MutableJSONContainer[] = [args];
  while (pending.length > 0) {
    const container = pending.pop()!;
    const isArray = Array.isArray(container);
    const keys = isArray ? container.keys() : Object.keys(container);
    for (const key of keys) {
      cost += isArray ? 1 : OBJECT_ENTRY_COST;
      const value = container[key as keyof typeof container];
      if (!isContainer(value)) continue;
      cost += CONTAINER_COST;
      const copy = cloneContainer(value);
      setValue(container, key, copy);
      pending.push(copy);
    }
  }
  return cost;
};

export class IncrementalJsonObjectParser {
  private backend: JsonParserBackend | undefined;
  private text: TextChunk | undefined;
  private mode: "start" | "parsing" | "complete" | "fallback" = "start";
  private root: MutableJSONObject = {};
  /** Values parsed after `root` was built, newest first; a snapshot writes them into it. */
  private pendingWrites: PendingWrite | undefined;
  private frames: Frame[] = [];
  private token: Token | undefined;
  /** Arguments last published by this parser or by a parser it was appended from. */
  private args: ReadonlyJSONObject;
  /** Undefined while parsed values are waiting for `currentArgs` to publish them. */
  private publishedArgs: ReadonlyJSONObject | undefined;
  /** Defined once `args` is a snapshot of the parsed values. */
  private snapshotCost: SnapshotCost | undefined;
  /** Whether the last snapshot kept the previous `args` to stay within the copy budget. */
  private heldBack = false;

  private constructor(fallback: ReadonlyJSONObject) {
    this.args = fallback;
    this.publishedArgs = fallback;
  }

  static from(
    text = "",
    fallback: ReadonlyJSONObject = parsePartialJsonObject("")!,
  ) {
    return IncrementalJsonObjectParser.create(text, fallback, true);
  }

  private static create(
    text: string,
    fallback: ReadonlyJSONObject,
    allowBackend: boolean,
  ) {
    const parser = new IncrementalJsonObjectParser(fallback);
    if (text.length !== 0) {
      parser.text = { length: text.length, previous: undefined, value: text };
    }
    const complete = text.trimEnd().endsWith("}")
      ? parsePartialJsonObject(text)
      : undefined;
    if (complete && getPartialJsonObjectMeta(complete)?.state === "complete") {
      parser.args = complete;
      parser.publishedArgs = complete;
      parser.mode = "complete";
      return parser;
    }
    if (allowBackend) {
      try {
        parser.backend = createJsonParserBackend({
          text,
          fallback,
          createSnapshot: (value, state, partialPath) => {
            const args = createArgsSnapshot(value, state, [...partialPath]);
            materializeArgsSnapshot(args);
            return args;
          },
        });
        if (parser.backend) {
          parser.publishedArgs = parser.backend.currentArgs;
          return parser;
        }
      } catch {
        parser.backend = undefined;
      }
    }
    parser.consumeDelta(text);
    parser.settle(() => fallback);
    return parser;
  }

  get currentTextLength() {
    return this.text?.length ?? 0;
  }

  get currentArgs() {
    if (this.publishedArgs === undefined) {
      this.args = this.snapshot();
      this.publishedArgs = this.args;
    }
    return this.publishedArgs;
  }

  /** Like `currentArgs`, but publishes every parsed value even past the copy budget: for the last arguments a stream reports. */
  get finalArgs() {
    const args = this.currentArgs;
    if (!this.heldBack) return args;
    this.args = this.snapshot(true);
    this.publishedArgs = this.args;
    return this.args;
  }

  append(delta: string) {
    if (delta.length === 0) return this;
    if (this.backend) {
      let backend: JsonParserBackend | undefined;
      let args: ReadonlyJSONObject | undefined;
      try {
        backend = this.backend.append(delta);
        args = backend?.currentArgs;
      } catch {
        backend = undefined;
      }
      if (!backend)
        return IncrementalJsonObjectParser.create(
          this.accumulatedText() + delta,
          this.currentArgs,
          false,
        );
      const parser = new IncrementalJsonObjectParser(this.args);
      parser.backend = backend;
      parser.publishedArgs = args;
      parser.text = {
        length: this.currentTextLength + delta.length,
        previous: this.text,
        value: delta,
      };
      return parser;
    }
    if (this.currentTextLength === 0)
      return IncrementalJsonObjectParser.create(delta, this.args, false);
    if (this.mode === "complete") {
      const parser = IncrementalJsonObjectParser.create(
        this.accumulatedText() + delta,
        this.args,
        false,
      );
      if (parser.publishedArgs === this.args) {
        parser.args = this.currentArgs;
        parser.publishedArgs = parser.args;
      }
      return parser;
    }

    const parser = this.clone();
    parser.consumeDelta(delta);
    parser.text = {
      length: (this.text?.length ?? 0) + delta.length,
      previous: this.text,
      value: delta,
    };
    parser.settle(() => this.currentArgs);
    return parser;
  }

  private clone() {
    const parser = new IncrementalJsonObjectParser(this.args);
    parser.text = this.text;
    parser.mode = this.mode;
    parser.root = this.root;
    parser.pendingWrites = this.pendingWrites;
    parser.snapshotCost = this.snapshotCost;
    // Paths are never changed in place (a child gets a new array), so they are shared rather than copied, which would cost the depth squared per delta.
    parser.frames = this.frames.map((frame) => ({ ...frame }));
    parser.token = this.token ? { ...this.token } : undefined;
    return parser;
  }

  /** Publishes at once what needs no snapshot; parsed values are left for `currentArgs`. */
  private settle(fallback: () => ReadonlyJSONObject) {
    if (this.mode === "parsing" || this.mode === "complete") {
      this.publishedArgs = undefined;
      return;
    }
    this.args =
      (this.mode === "fallback"
        ? parsePartialJsonObject(this.accumulatedText())
        : undefined) ?? fallback();
    this.publishedArgs = this.args;
  }

  private snapshot(force = false): ReadonlyJSONObject {
    const last = this.snapshotCost;
    this.heldBack =
      !force &&
      last !== undefined &&
      this.mode !== "complete" &&
      (this.currentTextLength - last.textLength) * SNAPSHOT_COST_PER_CHARACTER <
        last.cost;
    if (this.heldBack) return this.args;

    const writes: PendingWrite[] = [];
    for (let write = this.pendingWrites; write; write = write.previous) {
      writes.push(write);
    }
    try {
      const ownedContainers = new Set<MutableJSONContainer>();
      let root = this.root;
      for (let index = writes.length - 1; index >= 0; index--) {
        const { path, value } = writes[index]!;
        root = writeAtPath(
          root,
          path,
          // Parsers that share this write each fill their own copy of it.
          isContainer(value) ? cloneContainer(value) : value,
          ownedContainers,
        );
      }
      this.root = root;
      this.pendingWrites = undefined;
    } catch {
      this.mode = "fallback";
      return parsePartialJsonObject(this.accumulatedText()) ?? this.args;
    }

    const args = createArgsSnapshot(
      this.root,
      this.mode === "complete" ? "complete" : "partial",
      this.partialPath(),
    );
    this.snapshotCost = {
      textLength: this.currentTextLength,
      cost: materializeArgsSnapshot(args),
    };
    return args;
  }

  private accumulatedText() {
    const chunks: string[] = [];
    for (let chunk = this.text; chunk; chunk = chunk.previous) {
      chunks.push(chunk.value);
    }
    return chunks.reverse().join("");
  }

  private partialPath(): JSONPath {
    if (this.mode === "complete") return [];
    if (
      this.token &&
      (this.token.kind === "number" ||
        (this.token.kind === "string" && this.token.role === "value"))
    ) {
      return this.token.path;
    }
    return this.frames.at(-1)?.path ?? [];
  }

  private isFallback() {
    return this.mode === "fallback";
  }

  private consumeDelta(delta: string) {
    if (this.isFallback()) return;

    for (const char of delta) {
      this.consumeCharacter(char);
      if (this.isFallback()) break;
    }

    if (
      !this.isFallback() &&
      this.token?.kind === "string" &&
      this.token.role === "value"
    ) {
      this.writeValue(this.token.path, this.token.value);
    } else if (!this.isFallback() && this.token?.kind === "number") {
      this.writeNumber(this.token, true);
    }
  }

  private consumeCharacter(char: string) {
    let reconsume = true;
    while (reconsume && this.mode !== "fallback") {
      reconsume = false;

      if (this.token) {
        reconsume = this.consumeToken(char);
        continue;
      }

      if (this.mode === "complete") {
        if (!JSON_WHITESPACE.test(char)) this.mode = "fallback";
        continue;
      }

      if (this.mode === "start") {
        if (JSON_WHITESPACE.test(char)) continue;
        if (char !== "{") {
          this.mode = "fallback";
          continue;
        }
        this.mode = "parsing";
        this.frames.push({
          kind: "object",
          path: [],
          state: "first-key-or-end",
        });
        continue;
      }

      const frame = this.frames.at(-1);
      if (!frame) {
        this.mode = "fallback";
        continue;
      }

      if (frame.kind === "object") {
        this.consumeObjectCharacter(frame, char);
      } else {
        this.consumeArrayCharacter(frame, char);
      }
    }
  }

  private consumeObjectCharacter(frame: ObjectFrame, char: string) {
    if (JSON_WHITESPACE.test(char)) return;

    switch (frame.state) {
      case "first-key-or-end":
        if (char === "}") this.closeContainer();
        else if (char === '"') {
          frame.state = "key";
          this.startKeyString();
        } else this.mode = "fallback";
        break;
      case "key":
        if (char === '"') this.startKeyString();
        else this.mode = "fallback";
        break;
      case "colon":
        if (char === ":") frame.state = "value";
        else this.mode = "fallback";
        break;
      case "value":
        this.startValue(char, [...frame.path, frame.key!]);
        break;
      case "comma-or-end":
        if (char === ",") {
          frame.state = "key";
          frame.key = undefined;
        } else if (char === "}") this.closeContainer();
        else this.mode = "fallback";
        break;
    }
  }

  private consumeArrayCharacter(frame: ArrayFrame, char: string) {
    if (JSON_WHITESPACE.test(char)) return;

    switch (frame.state) {
      case "first-value-or-end":
        if (char === "]") this.closeContainer();
        else {
          frame.state = "value";
          this.startValue(char, [...frame.path, frame.index]);
        }
        break;
      case "value":
        this.startValue(char, [...frame.path, frame.index]);
        break;
      case "comma-or-end":
        if (char === ",") {
          frame.index += 1;
          frame.state = "value";
        } else if (char === "]") this.closeContainer();
        else this.mode = "fallback";
        break;
    }
  }

  private startValue(char: string, path: JSONPath) {
    if (char === "{") {
      this.writeValue(path, {});
      this.frames.push({
        kind: "object",
        path,
        state: "first-key-or-end",
      });
    } else if (char === "[") {
      this.writeValue(path, []);
      this.frames.push({
        kind: "array",
        path,
        state: "first-value-or-end",
        index: 0,
      });
    } else if (char === '"') {
      this.writeValue(path, "");
      this.startValueString(path);
    } else if (char === "t" || char === "f" || char === "n") {
      const value = char === "t" ? "true" : char === "f" ? "false" : "null";
      this.writeValue(
        path,
        value === "true" ? true : value === "false" ? false : null,
      );
      this.token = { kind: "literal", value, offset: 1 };
    } else if (char === "-" || (char >= "0" && char <= "9")) {
      this.token = {
        kind: "number",
        path,
        value: char,
        state: char === "-" ? "sign" : char === "0" ? "zero" : "integer",
        written: 0,
      };
    } else {
      this.mode = "fallback";
    }
  }

  private startKeyString() {
    this.token = {
      kind: "string",
      role: "key",
      value: "",
      escape: "none",
      unicode: "",
    };
  }

  private startValueString(path: JSONPath) {
    this.token = {
      kind: "string",
      role: "value",
      path,
      value: "",
      escape: "none",
      unicode: "",
    };
  }

  private consumeToken(char: string): boolean {
    const token = this.token!;
    if (token.kind === "string") return this.consumeString(token, char);
    if (token.kind === "number") return this.consumeNumber(token, char);
    return this.consumeLiteral(token, char);
  }

  private consumeString(token: StringToken, char: string): boolean {
    if (token.escape === "unicode") {
      if (!HEX_DIGIT.test(char)) {
        this.mode = "fallback";
        return false;
      }
      token.unicode += char;
      if (token.unicode.length === 4) {
        token.value += String.fromCharCode(Number.parseInt(token.unicode, 16));
        token.escape = "none";
        token.unicode = "";
      }
      return false;
    }

    if (token.escape === "single") {
      if (char === "u") {
        token.escape = "unicode";
        return false;
      }
      const decoded = SINGLE_ESCAPES[char];
      if (decoded === undefined) this.mode = "fallback";
      else {
        token.value += decoded;
        token.escape = "none";
      }
      return false;
    }

    if (char === "\\") {
      token.escape = "single";
      return false;
    }
    if (char.charCodeAt(0) < 0x20) {
      this.mode = "fallback";
      return false;
    }
    if (char !== '"') {
      token.value += char;
      return false;
    }

    this.token = undefined;
    if (token.role === "key") {
      const frame = this.frames.at(-1);
      if (!frame || frame.kind !== "object") {
        this.mode = "fallback";
        return false;
      }
      if (
        token.value === "__proto__" ||
        (token.value === "prototype" && frame.path.at(-1) === "constructor")
      ) {
        this.mode = "fallback";
        return false;
      }
      frame.key = token.value;
      frame.state = "colon";
    } else {
      this.writeValue(token.path, token.value);
      this.finishValue();
    }
    return false;
  }

  private consumeNumber(token: NumberToken, char: string): boolean {
    const state = nextNumberState(token.state, char);
    if (state) {
      token.value += char;
      token.state = state;
      return false;
    }

    // A character that cannot follow a complete number is reconsumed by the
    // enclosing frame, which rejects it.
    if (NUMBER_INCOMPLETE_SUFFIX[token.state] !== 0) {
      this.mode = "fallback";
      return false;
    }
    this.writeNumber(token);
    this.token = undefined;
    this.finishValue();
    return true;
  }

  private writeNumber(token: NumberToken, partial = false) {
    const length = token.value.length - NUMBER_INCOMPLETE_SUFFIX[token.state];
    if (length === token.written) return;
    if (
      partial &&
      length > MAX_EAGER_NUMBER_LENGTH &&
      length < 2 * token.written
    )
      return;
    token.written = length;
    this.writeValue(token.path, Number(token.value.slice(0, length)));
  }

  private consumeLiteral(token: LiteralToken, char: string): boolean {
    if (char !== token.value[token.offset]) {
      this.mode = "fallback";
      return false;
    }
    token.offset += 1;
    if (token.offset === token.value.length) {
      this.token = undefined;
      this.finishValue();
    }
    return false;
  }

  private finishValue() {
    const frame = this.frames.at(-1);
    if (!frame || frame.state !== "value") {
      this.mode = "fallback";
      return;
    }
    frame.state = "comma-or-end";
  }

  private closeContainer() {
    this.frames.pop();
    if (this.frames.length === 0) {
      this.mode = "complete";
    } else {
      this.finishValue();
    }
  }

  private writeValue(path: JSONPath, value: ReadonlyJSONValue) {
    this.pendingWrites = { previous: this.pendingWrites, path, value };
  }
}
