import { bindMessageHover } from "@assistant-ui/core/internal";
import {
  defineComponent,
  h,
  mergeProps,
  ref,
  watch,
  type SlotsType,
  type VNodeChild,
} from "vue";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";

/**
 * A wrapper element for one message. Sets `data-message-id` and tracks
 * pointer hover into `s.message.isHovering`, including an element already
 * under the pointer when it mounts.
 */
export const MessagePrimitiveRoot = defineComponent({
  name: "MessagePrimitiveRoot",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(_, { attrs, slots }) {
    const aui = useAui();
    const messageId = useAuiState((s) => s.message.id);
    const root = ref<HTMLDivElement | null>(null);
    const message = useAuiState(() => aui.message);
    watch(
      [root, message],
      ([el, message], _, onCleanup) => {
        if (el) {
          onCleanup(
            bindMessageHover(el, (value) => message.setIsHovering(value)),
          );
        }
      },
      { flush: "post" },
    );
    return () =>
      h(
        "div",
        mergeProps(attrs, {
          ref: root,
          "data-message-id": messageId.value,
        }),
        slots.default?.(),
      );
  },
});
