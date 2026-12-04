import {
  computed,
  defineComponent,
  h,
  type Component,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from "vue";
import {
  getMessagePartKeys,
  getDataRenderer,
  groupMessageParts,
  resolveToolUI,
} from "@assistant-ui/core/internal";
import {
  ChainOfThoughtClient,
  type ChainOfThoughtPart,
  resolveToolCallText,
  type PartMethods,
} from "@assistant-ui/core/store";
import { isDevelopment } from "@assistant-ui/core/store/internal";
import { AuiConfig, type AssistantState } from "@assistant-ui/store/client";
import { AuiProvider } from "../AuiProvider";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { PartByIndexProvider } from "./PartByIndexProvider";
import { chainOfThoughtKeysByParts, useStableKeys } from "./stableKeys";

const warnedTypes = new Set<string>();

/**
 * The value of the single `tool` prop passed to a tool UI registered in the
 * `tools` scope. React spreads the part state as individual props; in Vue any
 * prop the component does not declare falls through to `$attrs` and gets
 * stringified onto its root element, so the Vue face passes one `tool` object
 * instead, which a component always declares in full. The tools scope
 * declares renderers as React's `ToolCallMessagePartComponent`, so the Vue
 * face bridges the seam with casts at registration and render; a genuine
 * React renderer arriving through a shared toolkit type-checks at `setToolUI`
 * and then fails when invoked as a Vue component. This type is the Vue-facing
 * contract for custom components. Toolkit `renderText` descriptors resolve
 * through the neutral resolver and render string or number results directly;
 * a react-element-valued descriptor is react-only and renders nothing here.
 */
export type ToolUIProps = {
  part: Extract<AssistantState["part"], { type: "tool-call" }>;
  addResult: PartMethods["addToolResult"];
  resume: PartMethods["resumeToolCall"];
  respondToApproval: PartMethods["respondToToolApproval"];
  /** @deprecated Experimental since 2026-09-23. Not scheduled for removal; the API may change in any release. */
  unstable_recordInteraction?: PartMethods["unstable_recordInteraction"];
};

/** The value of the single `data` prop passed to a Vue data renderer. */
export type DataUIProps<T = unknown> = {
  part: Omit<Extract<AssistantState["part"], { type: "data" }>, "data"> & {
    data: T;
  };
};

type GroupComponent = Component<{ startIndex: number; endIndex: number }>;

type GroupComponents =
  | {
      ToolGroup?: GroupComponent;
      ReasoningGroup?: GroupComponent;
      ChainOfThought?: never;
    }
  | { ChainOfThought: Component; ToolGroup?: never; ReasoningGroup?: never };

/**
 * Renders the current message's content parts in order, each scoped through
 * {@link PartByIndexProvider}. A `tool-call` part first resolves a renderer
 * registered in the `tools` scope by tool name (`aui.tools.setToolUI`, or a
 * `Tools({ toolkit })` config entry) and renders it with a single `tool` prop
 * of type {@link ToolUIProps}.
 * Otherwise a slot named after the part type (`text`, `reasoning`,
 * `tool-call`, ...) renders that part; the `default` slot is the fallback for
 * types without a named slot, except text, which always renders its text
 * unless a `text` slot overrides it.
 */
export const MessagePrimitiveParts = defineComponent({
  name: "MessagePrimitiveParts",
  props: { components: Object as PropType<GroupComponents> },
  slots: Object as SlotsType<Record<string, (() => VNodeChild[]) | undefined>>,
  setup(props, { slots }) {
    const parent = useAui();
    const parts = useAuiState((s) => s.message.parts);
    const partKeys = useStableKeys(() => getMessagePartKeys(parts.value));
    const PartView = defineComponent({
      name: "MessagePartView",
      setup() {
        const aui = useAui();
        const state = useAuiState((s) => s.part);
        const toolUI = useAuiState((s) =>
          s.part.type === "tool-call"
            ? resolveToolUI(s.optional.tools, s.part)
            : null,
        );
        const toolRenderer = computed(() => toolUI.value?.render);
        const toolRenderText = computed(() => toolUI.value?.renderText);
        const dataRenderer = useAuiState((s) =>
          s.part.type === "data"
            ? getDataRenderer(s.optional.dataRenderers, s.part.name)
            : null,
        );
        return () => {
          const part = state.value;
          if (part.type === "tool-call") {
            const renderText = toolRenderText.value;
            if (renderText) {
              const resolved = resolveToolCallText(renderText, part);
              if (
                typeof resolved === "string" ||
                typeof resolved === "number"
              ) {
                return resolved;
              }
              return null;
            }
            const Render = toolRenderer.value;
            if (Render) {
              return h(Render as unknown as Component, {
                tool: {
                  part,
                  addResult: aui.part.addToolResult,
                  resume: aui.part.resumeToolCall,
                  respondToApproval: aui.part.respondToToolApproval,
                  ...(aui.part.unstable_recordInteraction && {
                    unstable_recordInteraction:
                      aui.part.unstable_recordInteraction,
                  }),
                } satisfies ToolUIProps,
              });
            }
          }
          if (part.type === "data") {
            const Render = dataRenderer.value;
            if (Render) {
              return h(Render as unknown as Component, {
                data: { part } satisfies DataUIProps,
              });
            }
          }
          if (part.type === "text") {
            const slot = slots.text;
            return slot
              ? slot()
              : h("p", { style: { whiteSpace: "pre-line" } }, part.text);
          }
          const slot = slots[part.type] ?? slots.default;
          if (slot) return slot();
          if (isDevelopment && !warnedTypes.has(part.type)) {
            warnedTypes.add(part.type);
            console.warn(
              `MessagePrimitiveParts: no slot for part type "${part.type}"; the part renders nothing. Add a #${part.type} or #default slot.`,
            );
          }
          return null;
        };
      },
    });
    const renderPart = (index: number) =>
      h(
        PartByIndexProvider,
        { index, key: partKeys.value[index]! },
        { default: () => h(PartView) },
      );
    const partTypes = useStableKeys(() => parts.value.map((part) => part.type));

    return () => {
      const components = props.components;
      if (!components)
        return partKeys.value.map((_, index) => renderPart(index));

      const ranges = groupMessageParts(
        partTypes.value,
        !!components.ChainOfThought,
        partKeys.value,
      );
      return ranges.flatMap((range) => {
        if (range.type === "single") return renderPart(range.index);
        const { startIndex, endIndex } = range;
        const key = JSON.stringify([range.type, range.idKey ?? startIndex]);
        if (range.type === "chainOfThoughtGroup") {
          const ChainOfThought = components.ChainOfThought!;
          const group = parts.value.slice(
            startIndex,
            endIndex + 1,
          ) as ChainOfThoughtPart[];
          chainOfThoughtKeysByParts.set(
            group,
            partKeys.value.slice(startIndex, endIndex + 1),
          );
          const config = AuiConfig({
            chainOfThought: ChainOfThoughtClient({
              parts: group,
              getMessagePart: ({ index }) => {
                if (index < 0 || index >= group.length) {
                  throw new Error(
                    `ChainOfThought part index ${index} is out of bounds (0..${group.length - 1})`,
                  );
                }
                return parent.message.part({ index: startIndex + index });
              },
            }),
          });
          return h(
            AuiProvider,
            { key, config, extends: parent },
            { default: () => h(ChainOfThought) },
          );
        }
        const Group =
          range.type === "toolGroup"
            ? components.ToolGroup
            : components.ReasoningGroup;
        const children = () =>
          Array.from({ length: endIndex - startIndex + 1 }, (_, i) =>
            renderPart(startIndex + i),
          );
        return Group
          ? h(Group, { key, startIndex, endIndex }, { default: children })
          : children();
      });
    };
  },
});
