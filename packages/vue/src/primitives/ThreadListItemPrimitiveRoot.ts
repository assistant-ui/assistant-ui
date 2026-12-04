import {
  defineComponent,
  h,
  mergeProps,
  type SlotsType,
  type VNodeChild,
} from "vue";
import { nextEnabledTrigger } from "@assistant-ui/core/internal";
import { useAuiState } from "../useAuiState";
import {
  provideThreadListItemFocus,
  useThreadListCollection,
} from "./threadListFocusGroup";

export const ThreadListItemPrimitiveRoot = defineComponent({
  name: "ThreadListItemPrimitiveRoot",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(_, { attrs, slots }) {
    const active = useAuiState(
      (s) => s.threads.mainThreadId === s.threadListItem.id,
    );
    const focus = provideThreadListItemFocus();
    const collection = useThreadListCollection();
    const onKeydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      const trigger = focus.trigger.value;
      if (
        !trigger ||
        event.target !== trigger ||
        (event.key !== "ArrowDown" && event.key !== "ArrowUp")
      ) {
        return;
      }
      if (!collection) return;
      const next = nextEnabledTrigger(
        collection.getTriggers(),
        trigger,
        event.key,
      );
      if (!next) return;
      next.focus();
      event.preventDefault();
    };
    return () =>
      h(
        "div",
        mergeProps(attrs, {
          ...(active.value && {
            "data-active": "true",
            "aria-current": "true",
          }),
          onKeydown,
        }),
        slots.default?.(),
      );
  },
});
