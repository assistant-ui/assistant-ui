import {
  Component,
  createContext,
  Fragment,
  useContext,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from "react";
import {
  createActionDispatcher,
  type ActionDispatcher,
  type ActionDispatcherOptions,
  type ActionHandler,
  type ActionSource,
} from "../actions";
import { createFormulaBudget, type FormulaBudget } from "../calc";
import type { Catalog } from "../catalog";
import {
  evaluateCondition,
  resolveProps,
  type ExpressionContext,
} from "../expressions";
import {
  animatePendingDots,
  PENDING_DOT_STYLE,
  PENDING_STYLE,
} from "../pending";
import { getAtPointer } from "../pointer";
import { rejectedPropType } from "../resolved";
import {
  createStateStore,
  getStateStoreRevision,
  wasStateStorePathWrittenSince,
  type SpecStateStore,
} from "../state";
import {
  childIdsOf,
  exceedsRenderBudget,
  repeatItems,
  safePointer,
} from "../tree";
import type { Spec, SpecElement } from "../types";
import { createWatchLimit, watchLimitError } from "../watch";

/** What a component implementation receives for one element. */
export type SpecComponentProps<
  P extends Record<string, unknown> = Record<string, unknown>,
> = {
  id: string;
  element: SpecElement;
  /** Props with expressions resolved against current state. */
  props: P;
  /** The rendered default slot. */
  children: ReactNode;
  /** Rendered named slots. */
  slots: Record<string, ReactNode>;
  /** Runs the actions the element binds to `event` in `on`. */
  emit(event: string, payload?: unknown): void;
  /** Writes a value back to the state a prop is bound to with `$bindState`/`$bindItem`. */
  setProp(name: string, value: unknown): void;
  /** State paths of bound props. */
  bindings: Record<string, string>;
  state: SpecStateStore;
  /** True while the spec is still streaming. */
  streaming: boolean;
};

// Props are checked against the catalog before rendering, so implementations
// may declare their own prop types.
// oxlint-disable-next-line typescript/no-explicit-any
export type SpecComponents = Record<
  string,
  ComponentType<SpecComponentProps<any>>
>;

export type SpecPlaceholderProps = {
  id: string;
  reason:
    | "missing"
    | "pending"
    | "unknown-type"
    | "invalid-props"
    | "too-large"
    | "cycle"
    | "error";
  message: string;
};

export type SpecRendererProps = {
  spec: Spec;
  /** Implementations by component type. */
  components: SpecComponents;
  /** Validates props before rendering; invalid elements render a placeholder. */
  catalog?: Catalog;
  /** An external store; otherwise one is created and seeded from `spec.state`. */
  state?: SpecStateStore;
  /** The BCP 47 locale `$calc` text functions format in. Defaults to `en-US`. */
  locale?: string | undefined;
  /** Handlers by action name. */
  handlers?: Record<string, ActionHandler>;
  /** Called for catalog actions without a handler. */
  onAction?: (
    name: string,
    params: Record<string, unknown>,
    context: ActionSource & { state: SpecStateStore },
  ) => unknown;
  /** Decides whether an action marked `confirm: true` in the catalog runs. */
  confirmAction?: ActionDispatcherOptions["confirm"];
  onError?: (error: Error, context: { elementId?: string }) => void;
  /** The spec is still streaming: missing elements take no space, an element with invalid props keeps its last valid render, and one pending placeholder follows the spec. */
  streaming?: boolean;
  placeholder?: ComponentType<SpecPlaceholderProps>;
};

type RenderContext = {
  spec: Spec;
  components: SpecComponents;
  catalog: Catalog | undefined;
  store: SpecStateStore;
  state: Record<string, unknown>;
  locale: string | undefined;
  budget: FormulaBudget;
  revision: number | undefined;
  dispatch: ActionDispatcher;
  mayRunWatches: (round: unknown) => boolean;
  streaming: boolean;
  placeholder: ComponentType<SpecPlaceholderProps>;
  invalid: (element: SpecElement) => string | undefined;
  onError: SpecRendererProps["onError"];
};

const SpecContext = createContext<RenderContext | null>(null);

type Scope = Pick<ExpressionContext, "item" | "index" | "itemPath">;

function PendingDots() {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(
    () => (host.current ? animatePendingDots(host.current) : undefined),
    [],
  );
  return (
    <span
      ref={host}
      data-gf-spec-placeholder="pending"
      aria-hidden="true"
      style={PENDING_STYLE}
    >
      <span style={PENDING_DOT_STYLE} />
      <span style={PENDING_DOT_STYLE} />
      <span style={PENDING_DOT_STYLE} />
    </span>
  );
}

/** A small, unobtrusive stand-in for elements that cannot render. */
export function SpecPlaceholder({ id, reason, message }: SpecPlaceholderProps) {
  if (reason === "pending") return <PendingDots />;
  return (
    <div
      data-gf-spec-placeholder={reason}
      role="note"
      title={`${id}: ${message}`}
      style={{
        fontSize: 12,
        padding: "4px 8px",
        margin: "2px 0",
        border: "1px dashed currentColor",
        borderRadius: 6,
        opacity: 0.6,
      }}
    >
      {message}
    </div>
  );
}

type ElementBoundaryProps = {
  id: string;
  element: SpecElement | undefined;
  locale: string | undefined;
  children: ReactNode;
  onError: (error: Error) => void;
  fallback: (error: Error) => ReactNode;
};

type ElementBoundaryState = {
  error: Error | null;
  element: SpecElement | undefined;
  locale: string | undefined;
};

class ElementBoundary extends Component<
  ElementBoundaryProps,
  ElementBoundaryState
> {
  override state: ElementBoundaryState = {
    error: null,
    element: this.props.element,
    locale: this.props.locale,
  };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  // A streaming element can pass through values its component rejects, such as a state path cut short, and formatting can depend on the locale, so a changed element or locale renders again.
  static getDerivedStateFromProps(
    props: ElementBoundaryProps,
    state: ElementBoundaryState,
  ): Partial<ElementBoundaryState> | null {
    return props.element === state.element && props.locale === state.locale
      ? null
      : { error: null, element: props.element, locale: props.locale };
  }
  override componentDidCatch(error: Error, _info: ErrorInfo) {
    this.props.onError(error);
  }
  override render() {
    return this.state.error
      ? this.props.fallback(this.state.error)
      : this.props.children;
  }
}

function useLastCommitted<T>(value: T | undefined) {
  const last = useRef<T | undefined>(undefined);
  useInsertionEffect(() => {
    if (value !== undefined) last.current = value;
  });
  return last.current;
}

function renderChildren(
  ids: readonly unknown[],
  scope: Scope,
  ancestors: readonly string[],
) {
  const occurrences = new Map<string, number>();
  return ids.map((childId) => {
    if (typeof childId !== "string") return null;
    const occurrence = occurrences.get(childId) ?? 0;
    occurrences.set(childId, occurrence + 1);
    return (
      <ElementView
        key={`${childId}:${occurrence}`}
        id={childId}
        scope={scope}
        ancestors={ancestors}
      />
    );
  });
}

type ElementViewProps = {
  id: string;
  scope: Scope;
  ancestors: readonly string[];
};

// An element's props validation and `visible` condition read model-written data and can throw just as its component can, so they run under a boundary that belongs to the element and a failure stays with it instead of taking its parent or the host.
function ElementView(props: ElementViewProps) {
  const { id } = props;
  const ctx = useContext(SpecContext)!;
  const Placeholder = ctx.placeholder;
  const element = Object.hasOwn(ctx.spec.elements, id)
    ? ctx.spec.elements[id]
    : undefined;
  return (
    <ElementBoundary
      id={id}
      element={element}
      locale={ctx.locale}
      onError={(error) => ctx.onError?.(error, { elementId: id })}
      fallback={(error) =>
        ctx.streaming ? null : (
          <Placeholder
            id={id}
            reason="error"
            message={`${typeof element?.type === "string" ? element.type : `"${id}"`} failed: ${error.message}`}
          />
        )
      }
    >
      <CheckedElement {...props} />
    </ElementBoundary>
  );
}

function CheckedElement({ id, scope, ancestors }: ElementViewProps) {
  const ctx = useContext(SpecContext)!;
  const Placeholder = ctx.placeholder;
  const element = Object.hasOwn(ctx.spec.elements, id)
    ? ctx.spec.elements[id]
    : undefined;
  const usable =
    element && typeof element === "object" && typeof element.type === "string"
      ? element
      : undefined;
  // A value cut short by the stream, such as half an enum, fails until the rest arrives, so the last valid element stands in.
  const invalid = usable && ctx.invalid(usable);
  const settled = useLastCommitted(invalid ? undefined : usable);

  if (ancestors.includes(id)) {
    return (
      <Placeholder id={id} reason="cycle" message={`"${id}" contains itself`} />
    );
  }
  if (
    !element ||
    typeof element !== "object" ||
    typeof element.type !== "string"
  ) {
    if (ctx.streaming) return null;
    return (
      <Placeholder
        id={id}
        reason="missing"
        message={`Missing element "${id}"`}
      />
    );
  }
  if (
    !evaluateCondition(element.visible, {
      ...scope,
      state: ctx.state,
      locale: ctx.locale,
      budget: ctx.budget,
    })
  )
    return null;

  const Impl = Object.hasOwn(ctx.components, element.type)
    ? ctx.components[element.type]
    : undefined;
  if (!Impl || (ctx.catalog && !ctx.catalog.component(element.type))) {
    if (ctx.streaming) return null;
    return (
      <Placeholder
        id={id}
        reason="unknown-type"
        message={`Unknown component "${element.type}"`}
      />
    );
  }
  if (invalid && !ctx.streaming) {
    return <Placeholder id={id} reason="invalid-props" message={invalid} />;
  }
  const shown = invalid ? settled : element;
  if (shown?.type !== element.type) return null;

  return (
    <ElementBoundary
      id={id}
      element={shown}
      locale={ctx.locale}
      onError={(error) => ctx.onError?.(error, { elementId: id })}
      fallback={(error) =>
        ctx.streaming ? null : (
          <Placeholder
            id={id}
            reason="error"
            message={`${shown.type} failed: ${error.message}`}
          />
        )
      }
    >
      <ResolvedElement
        key={shown.type}
        id={id}
        element={shown}
        Impl={Impl}
        scope={scope}
        ancestors={[...ancestors, id]}
      />
    </ElementBoundary>
  );
}

function ResolvedElement({
  id,
  element,
  Impl,
  scope,
  ancestors,
}: {
  id: string;
  element: SpecElement;
  Impl: ComponentType<SpecComponentProps>;
  scope: Scope;
  ancestors: readonly string[];
}) {
  const ctx = useContext(SpecContext)!;
  const resolved = resolveProps(element.props, {
    ...scope,
    state: ctx.state,
    locale: ctx.locale,
    budget: ctx.budget,
  });
  const rejected = rejectedPropType(
    ctx.catalog?.component(element.type)?.props,
    resolved.props,
    element.props,
  );
  const settled = useLastCommitted(rejected ? undefined : resolved);
  const shown = rejected ? settled : resolved;

  const latest = useRef({ element, scope, ctx, bindings: shown?.bindings });
  useInsertionEffect(() => {
    latest.current = { element, scope, ctx, bindings: shown?.bindings };
  });

  const previousWatch = useRef<{
    values: Map<string, unknown>;
    store: SpecStateStore;
    revision: number | undefined;
  } | null>(null);
  useEffect(() => {
    const previous = previousWatch.current;
    const next = new Map<string, unknown>();
    const store = ctx.store;
    const revision = ctx.revision;
    for (const path of Object.keys(element.watch ?? {})) {
      const value = getAtPointer(ctx.state, safePointer(path));
      next.set(path, value);
      // Two stores can hold different values with nobody writing, so a createStateStore store runs a watch only for a write it logged itself since the last look.
      if (
        previous?.values.has(path) &&
        !Object.is(previous.values.get(path), value) &&
        (revision === undefined ||
          (previous.store === store &&
            previous.revision !== undefined &&
            wasStateStorePathWrittenSince(store, path, previous.revision)))
      ) {
        if (!ctx.mayRunWatches(ctx.state)) {
          const error = watchLimitError(id, path);
          if (ctx.onError) ctx.onError(error, { elementId: id });
          else console.warn("[generative-frame]", error.message);
          continue;
        }
        void ctx.dispatch(element.watch![path], {
          ...scope,
          locale: ctx.locale,
          elementId: id,
          trigger: path,
          kind: "watch",
        });
      }
    }
    previousWatch.current = { values: next, store, revision };
  });

  const api = useMemo(
    () => ({
      emit(event: string, payload?: unknown) {
        const {
          element: current,
          scope: currentScope,
          ctx: currentCtx,
        } = latest.current;
        const bound = current.on?.[event];
        if (!bound) return;
        if (
          currentCtx.catalog &&
          !currentCtx.catalog.component(current.type)?.events?.includes(event)
        )
          return;
        void currentCtx.dispatch(bound, {
          ...currentScope,
          locale: currentCtx.locale,
          elementId: id,
          trigger: event,
          kind: "event",
          payload,
        });
      },
      setProp(name: string, value: unknown) {
        const { bindings, ctx: currentCtx } = latest.current;
        const path = bindings?.[name];
        if (path === undefined) return;
        // The spec chooses the bound path and the store throws when it cannot write there. This runs inside component event handlers, outside every error boundary, so a failed write is reported the way a failed action is.
        try {
          currentCtx.store.set(path, value, "replace");
        } catch (error) {
          const normalized =
            error instanceof Error ? error : new Error(String(error));
          if (currentCtx.onError)
            currentCtx.onError(normalized, { elementId: id });
          else console.warn("[generative-frame]", normalized.message);
        }
      },
    }),
    [id],
  );

  let children: ReactNode;
  if (element.repeat && typeof element.repeat.path === "string") {
    const items = repeatItems(element.repeat, ctx.state);
    children = items
      ? items.map((item) => (
          <Fragment key={item.key}>
            {renderChildren(
              childIdsOf(element, "default"),
              item.scope,
              ancestors,
            )}
          </Fragment>
        ))
      : null;
  } else {
    children = renderChildren(childIdsOf(element, "default"), scope, ancestors);
  }

  const slots: Record<string, ReactNode> = {};
  for (const [slot, ids] of Object.entries(element.slots ?? {})) {
    if (slot !== "default" && Array.isArray(ids))
      slots[slot] = renderChildren(ids, scope, ancestors);
  }

  if (rejected && !ctx.streaming) {
    const Placeholder = ctx.placeholder;
    return (
      <Placeholder
        id={id}
        reason="invalid-props"
        message={`${element.type}: ${rejected}`}
      />
    );
  }
  if (!shown) return null;
  const { props, bindings } = shown;

  return (
    <Impl
      id={id}
      element={element}
      props={props}
      bindings={bindings}
      slots={slots}
      emit={api.emit}
      setProp={api.setProp}
      state={ctx.store}
      streaming={ctx.streaming}
    >
      {children}
    </Impl>
  );
}

/**
 * Renders a spec with trusted host components. It renders whatever has
 * streamed so far, followed by one pending placeholder while it streams.
 * Unknown types, invalid props, cycles, and components that throw render a
 * small placeholder instead of breaking the tree; while the spec streams, all
 * but cycles wait instead, and an element with invalid props keeps its last
 * valid render.
 */
export function SpecRenderer({
  spec,
  components,
  catalog,
  state,
  locale,
  handlers,
  onAction,
  confirmAction,
  onError,
  streaming = false,
  placeholder = SpecPlaceholder,
}: SpecRendererProps) {
  const [emptyState] = useState<Record<string, unknown>>(() => ({}));
  const [ownStore] = useState(() => createStateStore(spec.state ?? emptyState));
  const store = state ?? ownStore;
  const [mayRunWatches] = useState(createWatchLimit);

  const specState = spec.state;
  useEffect(() => {
    if (!state) ownStore.seed(specState ?? emptyState);
  }, [state, ownStore, specState, emptyState]);

  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getState,
    store.getState,
  );
  const tooLarge = useMemo(
    () => exceedsRenderBudget(spec, snapshot),
    [spec, snapshot],
  );
  const revision = getStateStoreRevision(store);
  const lastFit = useLastCommitted(
    tooLarge ? undefined : { spec, snapshot, revision },
  );
  const shown = tooLarge && streaming ? lastFit : { spec, snapshot, revision };

  const callbacks = useRef({ handlers, onAction, onError });
  useInsertionEffect(() => {
    callbacks.current = { handlers, onAction, onError };
  });

  const dispatch = useMemo(
    () =>
      createActionDispatcher({
        store,
        ...(catalog ? { catalog } : {}),
        ...(confirmAction ? { confirm: confirmAction } : {}),
        onAction: (name, params, context) => {
          const { handlers: byName, onAction: fallback } = callbacks.current;
          if (byName && Object.hasOwn(byName, name))
            return byName[name]!(params, context);
          if (!fallback) throw new Error(`No handler for action "${name}"`);
          return fallback(name, params, context);
        },
        onError: (error) => {
          if (callbacks.current.onError) callbacks.current.onError(error, {});
          else console.warn("[generative-frame]", error.message);
        },
      }),
    [store, catalog, confirmAction],
  );

  const invalid = useMemo(() => {
    const cache = new WeakMap<SpecElement, string | null>();
    return (element: SpecElement) => {
      if (!catalog) return undefined;
      let message = cache.get(element);
      if (message === undefined) {
        const issues = catalog.validateProps(element.type, element.props);
        message = issues.length
          ? `${element.type}: ${issues
              .slice(0, 2)
              .map(
                (issue) =>
                  `${issue.path === "/" ? "props" : issue.path.slice(1)} ${issue.message}`,
              )
              .join("; ")}`
          : null;
        cache.set(element, message);
      }
      return message ?? undefined;
    };
  }, [catalog]);

  const ctx: RenderContext = {
    spec: shown?.spec ?? spec,
    components,
    catalog,
    store,
    state: shown?.snapshot ?? snapshot,
    locale,
    budget: createFormulaBudget(),
    revision: shown ? shown.revision : revision,
    dispatch,
    mayRunWatches,
    streaming,
    placeholder,
    invalid,
    onError,
  };

  const Placeholder = placeholder;
  return (
    <SpecContext.Provider value={ctx}>
      {tooLarge && !streaming ? (
        <Placeholder
          id={spec.root}
          reason="too-large"
          message="The spec exceeds 5000 elements or 64 levels"
        />
      ) : shown?.spec.root ? (
        <ElementView id={shown.spec.root} scope={{}} ancestors={[]} />
      ) : null}
      {streaming ? (
        <Placeholder id="" reason="pending" message="The spec is streaming" />
      ) : null}
    </SpecContext.Provider>
  );
}
