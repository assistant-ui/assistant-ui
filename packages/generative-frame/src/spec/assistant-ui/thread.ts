import {
  hasLaterToolCallInMessage,
  toolCalls,
  type MessageLike,
} from "../../assistant-ui/tool-calls";
import type { ActionHandler } from "../actions";
import type { Catalog } from "../catalog";
import { formulaValueReads } from "../calc";
import { conditionGuards, templateStatePaths } from "../expressions";
import { escapePointerToken, getAtPointer } from "../pointer";
import type { SpecPromptOptions } from "../prompt";
import {
  createSpecTools,
  reportSpecIssues,
  SPEC_TOOL_RESULTS_RULE,
  specGuidanceModule,
  type RenderSpecInput,
} from "../render-spec";
import type { SpecStateWrite } from "../state";
import { parseSpecStream } from "../stream";
import { childIdsOf, safePointer } from "../tree";
import type { Spec, SpecElement } from "../types";
import type { SpecIssue } from "../validate";

/** The arguments of a `render_spec` call, which stream in. */
export type SpecArgs = Partial<RenderSpecInput>;

/** The interactions a host records on a tool call, as its `unstable_interactions` prop holds them. */
export type InteractionLog = {
  readonly entries: readonly (
    | {
        readonly type: "action";
        readonly payload: Readonly<Record<string, unknown>>;
      }
    | { readonly type: "human-response"; readonly payload: unknown }
  )[];
};

/**
 * The state writes saved on a `render_spec` call: the newest `setState` interaction recorded for that call. An entry whose `writes` is not a list marks a save that failed, so the call starts from the model's state rather than from an older snapshot.
 */
export function savedWrites(
  log: InteractionLog | undefined,
  toolCallId: string,
): SpecStateWrite[] {
  const entries = log?.entries ?? [];
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index]!;
    if (
      entry.type !== "action" ||
      entry.payload["type"] !== "setState" ||
      entry.payload["toolCallId"] !== toolCallId
    )
      continue;
    const writes = entry.payload["writes"];
    if (!Array.isArray(writes)) return [];
    return writes.filter(
      (write): write is SpecStateWrite =>
        Array.isArray(write) &&
        typeof write[0] === "string" &&
        (write.length === 2 ||
          (write.length === 3 && write[2] === "replace") ||
          (write.length === 4 &&
            (write[2] === "add" || write[2] === "replace") &&
            Array.isArray(write[3]) &&
            write[3].every((path: unknown) => typeof path === "string"))),
    );
  }
  return [];
}

const WIDGET_TOOLS = new Set([
  "read_me",
  "show_widget",
  "edit_widget",
  "preview_widget",
  "render_spec",
]);

// Each call mounts every result before it, so one decoded value per result text serves all the calls, where a value per call would hold a long result as many times as there are calls. The key is the text rather than the message that carries it, since a running thread swaps its messages for new ones with each update. Only the calls that mount a value hold it, so it is collected with the last of them, and the next call to mount drops its entry.
const decodedResults = new Map<string, WeakRef<object>>();

/** Results of the tool calls before this one, by tool name and newest first, leaving out the widget toolkit's own tools. Tool names are keys every model can see, unlike call ids, which some formats never show, and counting back from this call keeps an index stable when a host prunes older history. */
export function resolveToolResults(
  messages: readonly MessageLike[],
  toolCallId: string,
): Record<string, unknown[]> {
  for (const [text, decoded] of decodedResults)
    if (!decoded.deref()) decodedResults.delete(text);
  const results: Record<string, unknown[]> = Object.create(null);
  for (const call of toolCalls(messages)) {
    if (call.id === toolCallId) break;
    if (WIDGET_TOOLS.has(call.name)) continue;
    (results[call.name] ??= []).unshift(decodeResult(call.result));
  }
  return results;
}

/** A string result that holds a JSON object or array is decoded, since the model read that string as the structure. */
function decodeResult(result: unknown): unknown {
  if (typeof result !== "string") return result;
  const decoded = decodedResults.get(result)?.deref();
  if (decoded) return decoded;
  try {
    const value: unknown = JSON.parse(result);
    if (typeof value !== "object" || value === null) return result;
    decodedResults.set(result, new WeakRef(value));
    return value;
  } catch {
    return result;
  }
}

/** A `spec` argument as the renderers read it, with `elements` an object even while the argument is still streaming in. */
export const specFromArgs = (spec: object): Spec => {
  const value = { state: {}, ...spec } as Spec;
  return typeof value.elements === "object" && value.elements !== null
    ? value
    : { ...value, elements: {} };
};

/** What each call's arguments last produced, with the spec they started from, so that a call's patches are parsed once for a thread instead of again by every later call that shares its title and rebuilds the spec from the first call on. */
const specsAfterCalls = new WeakMap<
  object,
  { base: Spec | undefined; source: object | string; spec: Spec }
>();

/** The spec a title has once a `render_spec` call with these arguments is applied onto the spec the title had before it. */
function specAfterCall(
  args: Record<string, unknown>,
  base: Spec | undefined,
): Spec | undefined {
  const { spec: whole, patches } = args;
  const source =
    whole && typeof whole === "object"
      ? whole
      : typeof patches === "string"
        ? patches
        : undefined;
  if (source === undefined) return base;
  const known = specsAfterCalls.get(args);
  if (known?.source === source && known.base === base) return known.spec;
  const spec =
    typeof source === "string"
      ? parseSpecStream(source, base ? { initial: base } : {}).spec
      : specFromArgs(source);
  specsAfterCalls.set(args, { base, source, spec });
  return spec;
}

/**
 * The spec a `render_spec` call's patches apply onto: the result of the
 * earlier `render_spec` calls with the same title in the thread.
 */
export function resolveSpecBase(
  messages: readonly MessageLike[],
  toolCallId: string,
  title: string,
): Spec | undefined {
  let spec: Spec | undefined;
  for (const call of toolCalls(messages)) {
    if (call.id === toolCallId) return spec;
    if (call.name !== "render_spec" || call.args["title"] !== title) continue;
    spec = specAfterCall(call.args, spec);
  }
  return spec;
}

/** Whether a later `render_spec` call in the same message has this call's title. That call shows the spec this one's patches lead to, so this one shows nothing rather than a second copy. */
export function supersededInMessage(
  messages: readonly MessageLike[],
  toolCallId: string,
  title: string,
): boolean {
  return hasLaterToolCallInMessage(
    messages,
    toolCallId,
    title,
    (call) => call.name === "render_spec",
  );
}

function priorSpecCalls(
  messages: readonly MessageLike[],
  toolCallId: string,
  title: string,
): number {
  let count = 0;
  for (const call of toolCalls(messages)) {
    if (call.id === toolCallId) break;
    if (call.name === "render_spec" && call.args["title"] === title) count++;
  }
  return count;
}

type SpecHistory = {
  base(title: string): { spec: Spec | undefined; version: number };
  toolResults: Record<string, unknown[]> | undefined;
};

/** What a mounted call registers for `execute`: the spec each title held before it in its own thread, how many calls built it, and the earlier results it mounts under `/tools`. */
export const callHistory = (
  messages: readonly MessageLike[],
  toolCallId: string,
  toolResults: Record<string, unknown[]> | undefined,
): SpecHistory => ({
  base: (title) => ({
    spec: resolveSpecBase(messages, toolCallId, title),
    version: priorSpecCalls(messages, toolCallId, title),
  }),
  toolResults,
});

const readsTools = (pointer: string) =>
  pointer === "/tools" || pointer.startsWith("/tools/");

/** Collects the state paths a value shows, leaving out reads in a branch that only renders while that path has a value: the `$then` of a `$cond` that tests it, and the `?` branch of a `$calc` condition on it. */
function collectShown(
  value: unknown,
  guarded: ReadonlySet<string>,
  shown: string[],
): void {
  if (Array.isArray(value)) {
    for (const item of value) collectShown(item, guarded, shown);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  const record = value as Record<string, unknown>;
  if ("$cond" in record) {
    const tested = conditionGuards(record["$cond"]).map(safePointer);
    collectShown(record["$then"], new Set([...guarded, ...tested]), shown);
    collectShown(record["$else"], guarded, shown);
    return;
  }
  for (const [key, child] of Object.entries(record)) {
    if (typeof child !== "string") {
      collectShown(child, guarded, shown);
      continue;
    }
    const paths =
      key === "$state" || key === "$bindState"
        ? [child]
        : key === "$template"
          ? templateStatePaths(child)
          : key === "$calc"
            ? formulaValueReads(child)
            : [];
    for (const path of paths) {
      const pointer = safePointer(path);
      if (!guarded.has(pointer)) shown.push(pointer);
    }
  }
}

type RenderedElement = {
  element: SpecElement;
  /** The paths the `visible` condition of this element itself guards. */
  guards: ReadonlySet<string>;
  /** The ids its children and slots render, one per link. */
  children: readonly string[];
};

/** The elements a spec can render, keyed by id: reachable from the root through children and slots, leaving out one hidden with `visible: false` along with what it holds, and the repeated children of a `/tools` path the results hold no array at. An element is listed once, no matter how many parents name it. */
function renderedElements(
  spec: Spec,
  state: unknown,
): Map<string, RenderedElement> {
  const elements = spec.elements ?? {};
  const rendered = new Map<string, RenderedElement>();
  const pending: string[] = typeof spec.root === "string" ? [spec.root] : [];
  while (pending.length > 0) {
    const id = pending.pop()!;
    if (rendered.has(id) || !Object.hasOwn(elements, id)) continue;
    const element = elements[id];
    if (typeof element !== "object" || element === null) continue;
    if (element.visible === false) continue;
    const children: string[] = [];
    rendered.set(id, {
      element,
      guards: new Set(conditionGuards(element.visible).map(safePointer)),
      children,
    });
    const repeat =
      typeof element.repeat?.path === "string"
        ? safePointer(element.repeat.path)
        : undefined;
    const repeatsNothing =
      repeat !== undefined &&
      readsTools(repeat) &&
      !Array.isArray(getAtPointer(state, repeat));
    for (const slot of ["default", ...Object.keys(element.slots ?? {})]) {
      if (slot === "default" && repeatsNothing) continue;
      for (const child of childIdsOf(element, slot)) {
        if (typeof child !== "string") continue;
        children.push(child);
        pending.push(child);
      }
    }
  }
  return rendered;
}

/** The rendered elements that at least one way down from the root reaches without a `visible` condition guarding `pointer`, on the element or on an ancestor. Walking per state path keeps it to one visit per element: a walk that carried the guards down would visit an element once per set of guards its parents hand it, and that number can double with each layer. */
function renderedUnguarded(
  rendered: ReadonlyMap<string, RenderedElement>,
  root: string,
  pointer: string,
): Set<string> {
  const reached = new Set<string>();
  const pending = [root];
  while (pending.length > 0) {
    const id = pending.pop()!;
    const entry = rendered.get(id);
    if (!entry || reached.has(id) || entry.guards.has(pointer)) continue;
    reached.add(id);
    for (const child of entry.children) pending.push(child);
  }
  return reached;
}

/** The parent-child links all the walks of one {@link missingToolResults} check may follow together. Each guarded path has a walk to itself, so a large spec with many such paths would otherwise cost the two multiplied. */
const GUARD_WALK_LINKS = 1_000_000;

/** Each place a spec shows state under `/tools` that the mounted results do not have, as a warning, since the model may have read the value from output the thread does not store or may mean a field that is absent. A read that only renders while its path has a value, under a `visible` condition or `$cond` test on it, is left out. An element several parents hold is left out only when every way to it guards the path, and a guarded path is left out once the walks have followed {@link GUARD_WALK_LINKS} links. */
function missingToolResults(
  spec: Spec,
  toolResults: Record<string, unknown[]>,
): SpecIssue[] {
  const issues: SpecIssue[] = [];
  const state = { tools: toolResults };
  const rendered = renderedElements(spec, state);
  // Every path that the `visible` condition of some element guards.
  const guarded = new Set<string>();
  // Per missing path, the elements showing it without guarding it themselves.
  const missing = new Map<string, string[]>();
  // The most a single walk follows: the root, and each link one time.
  let links = 1;
  for (const [id, { element, guards, children }] of rendered) {
    links += children.length;
    for (const pointer of guards) guarded.add(pointer);
    const shown: string[] = [];
    collectShown([element.props, element.on, element.watch], guards, shown);
    if (typeof element.repeat?.path === "string") {
      const pointer = safePointer(element.repeat.path);
      if (!guards.has(pointer)) shown.push(pointer);
    }
    for (const pointer of new Set(shown)) {
      if (!readsTools(pointer)) continue;
      if (getAtPointer(state, pointer) !== undefined) continue;
      const ids = missing.get(pointer);
      if (ids) ids.push(id);
      else missing.set(pointer, [id]);
    }
  }
  let walks = Math.floor(GUARD_WALK_LINKS / links);
  for (const [pointer, ids] of missing) {
    // Only a path some element guards takes a walk, and its result goes before the next path's walk, so one set of elements is held at a time.
    let reached: ReadonlySet<string> | undefined;
    if (guarded.has(pointer)) {
      if (walks-- <= 0) continue;
      reached = renderedUnguarded(rendered, spec.root, pointer);
    }
    for (const id of ids) {
      if (reached && !reached.has(id)) continue;
      issues.push({
        code: "missing-tool-result",
        severity: "warning",
        elementId: id,
        path: `/elements/${escapePointerToken(id)}`,
        message: `"${id}" shows \`${pointer}\`, which the earlier tool results do not have, so it shows nothing there. If you read that value from the tool's output, write it into the spec instead.`,
      });
    }
  }
  return issues;
}

/** The app's rules and where earlier tool results are, which `render_spec`'s description and the `spec` module both carry. */
const toolkitRules = (
  specPrompt: Omit<SpecPromptOptions, "mode"> | undefined,
) => [...(specPrompt?.customRules ?? []), SPEC_TOOL_RESULTS_RULE];

/**
 * The `render_spec` tool a toolkit shares across its calls. Each mounted call
 * registers its {@link callHistory} in `histories` under its tool call id, so
 * `execute` patches the base that call's own thread held, even after a reload
 * or in another thread.
 */
export function createSpecCalls(
  catalog: Catalog,
  specPrompt: Omit<SpecPromptOptions, "mode"> | undefined,
) {
  const specs = new Map<string, { spec: Spec; version: number }>();
  const tools = createSpecTools(catalog, {
    specs,
    customRules: toolkitRules(specPrompt),
  });
  const histories = new Map<string, SpecHistory>();
  const execute = async (
    input: RenderSpecInput,
    call: { toolCallId: string },
  ) => {
    const history = histories.get(call.toolCallId);
    if (history) {
      const { spec, version } = history.base(input.title);
      if (spec) specs.set(input.title, { spec, version });
      else specs.delete(input.title);
    }
    const running = tools.render_spec.execute(input);
    // `execute` stores this call's spec before it returns, so the spec is read before an overlapping call with the same title stores its own.
    const spec = specs.get(input.title)?.spec;
    const result = await running;
    // The results are mounted only while the spec writes no `tools` of its own.
    if (!history?.toolResults || !spec || spec.state?.["tools"] !== undefined)
      return result;
    const missing = missingToolResults(spec, history.toolResults);
    if (missing.length === 0) return result;
    return { ...result, ...reportSpecIssues([...result.issues, ...missing]) };
  };
  return { tools, histories, execute };
}

/** The `spec` module of `read_me`: the catalog guidance with the built-in actions every assistant-ui toolkit handles, the app's rules, and where earlier tool results are. */
export const specModules = (
  catalog: Catalog,
  specPrompt: Omit<SpecPromptOptions, "mode"> | undefined,
  host: { clipboard: boolean },
) => [
  specGuidanceModule(catalog, {
    ...specPrompt,
    hostApi: {
      prompt: true,
      modelContext: true,
      clipboard: host.clipboard,
      ...specPrompt?.hostApi,
    },
    customRules: toolkitRules(specPrompt),
  }),
];

/** Writes to the browser's clipboard, rejecting where the Clipboard API is missing. */
export const writeClipboard = (text: string): Promise<void> =>
  typeof navigator !== "undefined" && navigator.clipboard
    ? navigator.clipboard.writeText(text)
    : Promise.reject(new Error("Clipboard API is unavailable"));

/** The built-in `copyText` handler. A copy that does not happen fails, so the rest of the list, such as a confirmation, does not run. */
export const copyTextHandler =
  (write: (text: string) => Promise<void>): ActionHandler =>
  (params, source) => {
    if (source.kind === "watch") {
      throw new Error(
        "copyText runs only from an event a component emits, never from `watch`",
      );
    }
    const text = params["text"];
    if (typeof text !== "string") {
      throw new Error("copyText needs a string `text`");
    }
    return write(text);
  };
