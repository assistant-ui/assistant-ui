import { createThreadEscapeController } from "@assistant-ui/core/internal";
import {
  defineComponent,
  h,
  mergeProps,
  onMounted,
  onScopeDispose,
  ref,
  type SlotsType,
  type VNodeChild,
} from "vue";
import { useAui } from "../useAui";

/**
 * A wrapper element for the thread. While mounted, an unhandled Escape inside
 * this thread or outside every thread root stops its active speech synthesis
 * run; Escape inside another thread or during IME composition is ignored.
 */
export const ThreadPrimitiveRoot = defineComponent({
  name: "ThreadPrimitiveRoot",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(_, { attrs, slots }) {
    const aui = useAui();
    const root = ref<HTMLDivElement | null>(null);
    const { handleRootKeyDown, handleDocumentKeyDown } =
      createThreadEscapeController(aui, () => root.value);
    onMounted(() => {
      document.addEventListener("keydown", handleDocumentKeyDown);
    });
    onScopeDispose(() => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
    });
    return () =>
      h(
        "div",
        mergeProps(attrs, {
          "data-aui-thread-root": "",
          onKeydown: handleRootKeyDown,
          ref: root,
        }),
        slots.default?.(),
      );
  },
});
