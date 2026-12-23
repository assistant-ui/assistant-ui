import {
  defineComponent,
  camelize,
  computed,
  Fragment,
  h,
  inject,
  onBeforeUnmount,
  onErrorCaptured,
  onMounted,
  provide,
  shallowRef,
  toHandlerKey,
  watch,
  type Component,
  type PropType,
  type VNode,
} from "vue";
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

export type SpecComponents = Record<string, Component>;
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
  components: SpecComponents;
  catalog?: Catalog;
  state?: SpecStateStore;
  /** The BCP 47 locale `$calc` text functions format in. Defaults to `en-US`. */
  locale?: string;
  handlers?: Record<string, ActionHandler>;
  onAction?: (
    name: string,
    params: Record<string, unknown>,
    context: ActionSource & { state: SpecStateStore },
  ) => unknown;
  /** Decides whether an action marked `confirm: true` in the catalog runs. */
  confirmAction?: ActionDispatcherOptions["confirm"];
  onError?: (error: Error, context: { elementId?: string }) => void;
  streaming?: boolean;
  placeholder?: Component;
};
export type SpecElementContext = {
  readonly id: string;
  readonly element: SpecElement;
  readonly bindings: Record<string, string>;
  readonly state: SpecStateStore;
  readonly streaming: boolean;
};

const elementContextKey = Symbol("SpecElement");
export function useSpecElement(): SpecElementContext {
  const context = inject<SpecElementContext>(elementContextKey);
  if (!context) throw new Error("useSpecElement requires a spec element");
  return context;
}

export const SpecPlaceholder = defineComponent({
  name: "SpecPlaceholder",
  props: {
    id: { type: String, required: true },
    reason: {
      type: String as PropType<SpecPlaceholderProps["reason"]>,
      required: true,
    },
    message: { type: String, required: true },
  },
  setup(props) {
    return () =>
      props.reason === "pending"
        ? h(PendingDots)
        : h(
            "div",
            {
              "data-gf-spec-placeholder": props.reason,
              role: "note",
              title: `${props.id}: ${props.message}`,
              style: {
                fontSize: "12px",
                padding: "4px 8px",
                margin: "2px 0",
                border: "1px dashed currentColor",
                borderRadius: "6px",
                opacity: 0.6,
              },
            },
            props.message,
          );
  },
});

type Scope = Pick<ExpressionContext, "item" | "index" | "itemPath">;
type RenderContext = {
  readonly spec: Spec;
  readonly components: SpecComponents;
  readonly catalog: Catalog | undefined;
  readonly store: SpecStateStore;
  readonly state: Record<string, unknown>;
  readonly locale: string | undefined;
  readonly budget: FormulaBudget;
  readonly dispatch: ActionDispatcher;
  readonly mayRunWatches: () => boolean;
  readonly streaming: boolean;
  readonly placeholder: Component;
  readonly invalid: (element: SpecElement) => string | undefined;
  readonly onError: SpecRendererProps["onError"];
};
const renderContextKey = Symbol("SpecRenderer");

function children(
  ids: readonly unknown[],
  scope: Scope,
  ancestors: readonly string[],
): VNode[] {
  const occurrences = new Map<string, number>();
  return ids.flatMap((id) => {
    if (typeof id !== "string") return [];
    const occurrence = occurrences.get(id) ?? 0;
    occurrences.set(id, occurrence + 1);
    return [
      h(ElementView, { key: `${id}:${occurrence}`, id, scope, ancestors }),
    ];
  });
}

type DeclaredOptions = {
  props?: string[] | Record<string, unknown>;
  emits?: string[] | Record<string, unknown>;
  extends?: DeclaredOptions;
  mixins?: DeclaredOptions[];
};

function declaredNames(
  component: DeclaredOptions,
  option: "props" | "emits",
  names = new Set<string>(),
): Set<string> {
  if (component.extends) declaredNames(component.extends, option, names);
  for (const mixin of component.mixins ?? [])
    declaredNames(mixin, option, names);
  const declared = component[option];
  const own = Array.isArray(declared) ? declared : Object.keys(declared ?? {});
  for (const name of own) names.add(camelize(name));
  return names;
}

const handlerKey = (event: string) => toHandlerKey(camelize(event));

const PendingDots = defineComponent({
  name: "SpecPendingDots",
  setup() {
    const host = shallowRef<HTMLElement | null>(null);
    let stop = () => {};
    onMounted(() => {
      if (host.value) stop = animatePendingDots(host.value);
    });
    onBeforeUnmount(() => stop());
    return () =>
      h(
        "span",
        {
          ref: host,
          "data-gf-spec-placeholder": "pending",
          "aria-hidden": "true",
          style: PENDING_STYLE,
        },
        [0, 1, 2].map((index) =>
          h("span", { key: index, style: PENDING_DOT_STYLE }),
        ),
      );
  },
});

const ElementBoundary = defineComponent({
  name: "SpecElementBoundary",
  props: {
    id: { type: String, required: true },
    element: { type: null as unknown as PropType<SpecElement | undefined> },
  },
  setup(props, { slots }) {
    const ctx = inject<RenderContext>(renderContextKey)!;
    const error = shallowRef<Error | null>(null);
    // A streaming element can pass through values its component rejects, such as a state path cut short, and formatting can depend on the locale, so a changed element or locale renders again.
    watch([() => props.element, () => ctx.locale], () => {
      error.value = null;
    });
    onErrorCaptured((caught) => {
      const normalized =
        caught instanceof Error ? caught : new Error(String(caught));
      error.value = normalized;
      ctx.onError?.(normalized, { elementId: props.id });
      return false;
    });
    return () =>
      error.value
        ? ctx.streaming
          ? null
          : h(ctx.placeholder, {
              id: props.id,
              reason: "error",
              message: `${typeof props.element?.type === "string" ? props.element.type : `"${props.id}"`} failed: ${error.value.message}`,
            })
        : slots.default?.();
  },
});

const elementViewProps = {
  id: { type: String, required: true },
  scope: { type: Object as PropType<Scope>, required: true },
  ancestors: {
    type: Array as unknown as PropType<readonly string[]>,
    required: true,
  },
} as const;

// An element's props validation and `visible` condition read model-written data and can throw just as its component can, so they run under a boundary that belongs to the element and a failure stays with it instead of taking its parent or the host.
const ElementView = defineComponent({
  name: "SpecElementView",
  props: elementViewProps,
  setup(props) {
    const ctx = inject<RenderContext>(renderContextKey)!;
    return () =>
      h(
        ElementBoundary,
        {
          id: props.id,
          element: Object.hasOwn(ctx.spec.elements, props.id)
            ? ctx.spec.elements[props.id]
            : undefined,
        },
        { default: () => h(CheckedElement, { ...props }) },
      );
  },
});

const CheckedElement = defineComponent({
  name: "SpecCheckedElement",
  props: elementViewProps,
  setup(props) {
    const ctx = inject<RenderContext>(renderContextKey)!;
    let settled: SpecElement | undefined;
    return () => {
      const { id, scope, ancestors } = props;
      const element = Object.hasOwn(ctx.spec.elements, id)
        ? ctx.spec.elements[id]
        : undefined;
      const placeholder = (
        reason: SpecPlaceholderProps["reason"],
        message: string,
      ) => h(ctx.placeholder, { id, reason, message });
      if (ancestors.includes(id))
        return placeholder("cycle", `"${id}" contains itself`);
      if (
        !element ||
        typeof element !== "object" ||
        typeof element.type !== "string"
      )
        return ctx.streaming
          ? null
          : placeholder("missing", `Missing element "${id}"`);
      if (
        !evaluateCondition(element.visible, {
          ...scope,
          state: ctx.state,
          locale: ctx.locale,
          budget: ctx.budget,
        })
      )
        return null;
      const impl = Object.hasOwn(ctx.components, element.type)
        ? ctx.components[element.type]
        : undefined;
      if (!impl || (ctx.catalog && !ctx.catalog.component(element.type)))
        return ctx.streaming
          ? null
          : placeholder("unknown-type", `Unknown component "${element.type}"`);
      // A value cut short by the stream, such as half an enum, fails until the rest arrives, so the last valid element stands in.
      const invalid = ctx.invalid(element);
      if (!invalid) settled = element;
      else if (!ctx.streaming) return placeholder("invalid-props", invalid);
      const shown = invalid ? settled : element;
      if (shown?.type !== element.type) return null;
      return h(
        ElementBoundary,
        { id, element: shown },
        {
          default: () =>
            h(ResolvedElement, {
              key: shown.type,
              id,
              element: shown,
              impl,
              scope,
              ancestors: [...ancestors, id],
            }),
        },
      );
    };
  },
});

const ResolvedElement = defineComponent({
  name: "SpecResolvedElement",
  props: {
    id: { type: String, required: true },
    element: { type: Object as PropType<SpecElement>, required: true },
    impl: { type: [Object, Function] as PropType<Component>, required: true },
    scope: { type: Object as PropType<Scope>, required: true },
    ancestors: {
      type: Array as unknown as PropType<readonly string[]>,
      required: true,
    },
  },
  setup(props) {
    const ctx = inject<RenderContext>(renderContextKey)!;
    const resolved = () =>
      resolveProps(props.element.props, {
        ...props.scope,
        state: ctx.state,
        locale: ctx.locale,
        budget: ctx.budget,
      });
    // Components read `bindings` as a plain property, possibly once per entry of a list prop, so resolving and checking the props happens once per change and every read and the render share that result.
    const resolution = computed(() => {
      const current = resolved();
      return {
        current,
        rejected: rejectedPropType(
          ctx.catalog?.component(props.element.type)?.props,
          current.props,
          props.element.props,
        ),
      };
    });
    let settled: ReturnType<typeof resolved> | undefined;
    provide<SpecElementContext>(elementContextKey, {
      get id() {
        return props.id;
      },
      get element() {
        return props.element;
      },
      get bindings() {
        const { current, rejected } = resolution.value;
        return rejected ? (settled?.bindings ?? {}) : current.bindings;
      },
      get state() {
        return ctx.store;
      },
      get streaming() {
        return ctx.streaming;
      },
    });
    watch(
      () => ({
        values: Object.entries(props.element.watch ?? {}).map(
          ([path]) =>
            [path, getAtPointer(ctx.state, safePointer(path))] as const,
        ),
        store: ctx.store,
        revision: getStateStoreRevision(ctx.store),
      }),
      (next, previous) => {
        const prior = new Map(previous.values);
        for (const [path, value] of next.values) {
          // Two stores can hold different values with nobody writing, so a createStateStore store runs a watch only for a write it logged itself since the last look.
          if (
            prior.has(path) &&
            !Object.is(prior.get(path), value) &&
            (next.revision === undefined ||
              (previous.store === next.store &&
                previous.revision !== undefined &&
                wasStateStorePathWrittenSince(
                  next.store,
                  path,
                  previous.revision,
                )))
          ) {
            if (!ctx.mayRunWatches()) {
              const error = watchLimitError(props.id, path);
              if (ctx.onError) ctx.onError(error, { elementId: props.id });
              else console.warn("[generative-frame]", error.message);
              continue;
            }
            void ctx.dispatch(props.element.watch?.[path], {
              ...props.scope,
              locale: ctx.locale,
              elementId: props.id,
              trigger: path,
              kind: "watch",
            });
          }
        }
      },
      { flush: "post" },
    );
    return () => {
      const { current, rejected } = resolution.value;
      if (!rejected) settled = current;
      else if (!ctx.streaming)
        return h(ctx.placeholder, {
          id: props.id,
          reason: "invalid-props",
          message: `${props.element.type}: ${rejected}`,
        });
      const shown = rejected ? settled : current;
      if (!shown) return null;
      const { props: values, bindings } = shown;
      const impl = props.impl as DeclaredOptions;
      const propNames = declaredNames(impl, "props");
      const emitNames = declaredNames(impl, "emits");
      const offered = ctx.catalog?.component(props.element.type)?.events;
      const listens = (event: string) =>
        (!ctx.catalog || offered?.includes(event)) &&
        (emitNames.has(camelize(event)) ||
          (event.startsWith("update:") &&
            propNames.has(camelize(event.slice("update:".length)))));
      const listeners: Record<string, (value: unknown) => void> = {};
      for (const event of Object.keys(props.element.on ?? {})) {
        if (!listens(event)) continue;
        const key = handlerKey(event);
        const previous = listeners[key];
        listeners[key] = (payload) => {
          previous?.(payload);
          void ctx.dispatch(props.element.on?.[event], {
            ...props.scope,
            locale: ctx.locale,
            elementId: props.id,
            trigger: event,
            kind: "event",
            payload,
          });
        };
      }
      for (const [name, path] of Object.entries(bindings)) {
        if (!propNames.has(camelize(name))) continue;
        const key = handlerKey(`update:${name}`);
        const action = listeners[key];
        listeners[key] = (value) => {
          // The spec chooses the bound path and the store throws when it cannot write there. A failed write is reported the way a failed action is, which leaves the element mounted just as the React renderer does.
          try {
            ctx.store.set(path, value, "replace");
          } catch (error) {
            const normalized =
              error instanceof Error ? error : new Error(String(error));
            if (ctx.onError) ctx.onError(normalized, { elementId: props.id });
            else console.warn("[generative-frame]", normalized.message);
          }
          action?.(value);
        };
      }
      const slots: Record<string, () => VNode[]> = {};
      slots.default = () => {
        const repeat = props.element.repeat;
        if (repeat && typeof repeat.path === "string") {
          return (repeatItems(repeat, ctx.state) ?? []).map((item) =>
            h(
              Fragment,
              { key: item.key },
              children(
                childIdsOf(props.element, "default"),
                item.scope,
                props.ancestors,
              ),
            ),
          );
        }
        return children(
          childIdsOf(props.element, "default"),
          props.scope,
          props.ancestors,
        );
      };
      for (const [slot, ids] of Object.entries(props.element.slots ?? {})) {
        if (slot !== "default" && Array.isArray(ids))
          slots[slot] = () => children(ids, props.scope, props.ancestors);
      }
      const accepted = Object.fromEntries(
        Object.entries(values).filter(([name]) =>
          propNames.has(camelize(name)),
        ),
      );
      return h(props.impl, { ...accepted, ...listeners }, slots);
    };
  },
});

export const SpecRenderer = defineComponent({
  name: "SpecRenderer",
  props: {
    spec: { type: Object as PropType<Spec>, required: true },
    components: { type: Object as PropType<SpecComponents>, required: true },
    catalog: Object as PropType<Catalog>,
    state: Object as PropType<SpecStateStore>,
    locale: String,
    handlers: Object as PropType<Record<string, ActionHandler>>,
    onAction: Function as PropType<SpecRendererProps["onAction"]>,
    confirmAction: Function as PropType<SpecRendererProps["confirmAction"]>,
    onError: Function as PropType<SpecRendererProps["onError"]>,
    streaming: { type: Boolean, default: false },
    placeholder: {
      type: [Object, Function] as PropType<Component>,
      default: SpecPlaceholder,
    },
  },
  setup(props) {
    const ownStore = createStateStore(props.spec.state ?? {});
    const snapshot = shallowRef((props.state ?? ownStore).getState());
    watch(
      [() => props.state, () => props.spec.state],
      ([state, specState]) => {
        if (!state) ownStore.seed(specState ?? {});
      },
      { flush: "sync" },
    );
    watch(
      () => props.state ?? ownStore,
      (store, _, onCleanup) => {
        snapshot.value = store.getState();
        onCleanup(
          store.subscribe((state) => {
            snapshot.value = state;
          }),
        );
      },
      { immediate: true, flush: "sync" },
    );
    const watchLimit = createWatchLimit();
    // This watcher flushes `pre`, ahead of the render and of the elements' `post` watchers, so every watch of one flush is counted in the same round.
    let watchRound = snapshot.value;
    watch(snapshot, (state) => {
      watchRound = state;
    });
    const checked = computed(() => ({
      spec: props.spec,
      state: snapshot.value,
      tooLarge: exceedsRenderBudget(props.spec, snapshot.value),
    }));
    let lastFit: { spec: Spec; state: Record<string, unknown> } | undefined;
    const shown = computed(() => {
      const current = checked.value;
      if (!current.tooLarge) lastFit = current;
      return current.tooLarge && props.streaming ? lastFit : current;
    });
    // Each element renders by itself here, so one budget is kept for as long as the spec, state, and locale its results came from.
    const budget = computed(() => {
      void shown.value;
      void props.locale;
      return createFormulaBudget();
    });
    let cachedCatalog: Catalog | undefined;
    let cache = new WeakMap<SpecElement, string | null>();
    const invalid = (element: SpecElement) => {
      const catalog = props.catalog;
      if (!catalog) return undefined;
      if (catalog !== cachedCatalog) {
        cachedCatalog = catalog;
        cache = new WeakMap();
      }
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
    let dispatcherStore: SpecStateStore | undefined;
    let dispatcherCatalog: Catalog | undefined;
    let dispatcherConfirm: SpecRendererProps["confirmAction"];
    let dispatcher: ActionDispatcher;
    const ctx: RenderContext = {
      get spec() {
        return shown.value?.spec ?? props.spec;
      },
      get components() {
        return props.components;
      },
      get catalog() {
        return props.catalog;
      },
      get store() {
        return props.state ?? ownStore;
      },
      get state() {
        return shown.value?.state ?? snapshot.value;
      },
      get locale() {
        return props.locale;
      },
      get budget() {
        return budget.value;
      },
      get dispatch() {
        const store = props.state ?? ownStore;
        if (
          dispatcherStore !== store ||
          dispatcherCatalog !== props.catalog ||
          dispatcherConfirm !== props.confirmAction
        ) {
          dispatcherStore = store;
          dispatcherCatalog = props.catalog;
          dispatcherConfirm = props.confirmAction;
          dispatcher = createActionDispatcher({
            store,
            ...(props.catalog ? { catalog: props.catalog } : {}),
            ...(props.confirmAction ? { confirm: props.confirmAction } : {}),
            onAction: (name, params, context) => {
              if (props.handlers && Object.hasOwn(props.handlers, name))
                return props.handlers[name]!(params, context);
              if (!props.onAction)
                throw new Error(`No handler for action "${name}"`);
              return props.onAction(name, params, context);
            },
            onError: (error) => {
              if (props.onError) props.onError(error, {});
              else console.warn("[generative-frame]", error.message);
            },
          });
        }
        return dispatcher;
      },
      mayRunWatches: () => watchLimit(watchRound),
      get streaming() {
        return props.streaming;
      },
      get placeholder() {
        return props.placeholder;
      },
      invalid,
      get onError() {
        return props.onError;
      },
    };
    provide(renderContextKey, ctx);
    return () => [
      checked.value.tooLarge && !props.streaming
        ? h(props.placeholder, {
            id: props.spec.root,
            reason: "too-large",
            message: "The spec exceeds 5000 elements or 64 levels",
          })
        : shown.value?.spec.root
          ? h(ElementView, {
              id: shown.value.spec.root,
              scope: {},
              ancestors: [],
            })
          : null,
      props.streaming
        ? h(props.placeholder, {
            id: "",
            reason: "pending",
            message: "The spec is streaming",
          })
        : null,
    ];
  },
});
