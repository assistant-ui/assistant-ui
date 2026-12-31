import {
  defineComponent,
  h,
  mergeProps,
  shallowRef,
  type SlotsType,
} from "vue";
import { flushTapSync } from "@assistant-ui/tap";
import { composerInputDisabled } from "@assistant-ui/core/store/internal";
import { isCompositionKey } from "@assistant-ui/core/internal";
import { isAttrDisabled } from "./attrDisabled";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { useComposerSendState } from "./useComposerSendState";

/**
 * A textarea bound to the composer text, disabled while the thread is
 * disabled. Enter submits (Shift+Enter inserts a newline, IME composition is
 * ignored) unless `submitOnEnter` is false; an Enter that cannot send falls
 * through to a newline, and a fallthrough keydown listener can veto the
 * submit with `preventDefault`. While the composer is not editing (an edit
 * composer before `beginEdit`), the value stays controlled to the empty
 * composer text.
 */
export const ComposerPrimitiveInput = defineComponent({
  name: "ComposerPrimitiveInput",
  inheritAttrs: false,
  props: {
    submitOnEnter: {
      type: Boolean,
      default: true,
    },
  },
  slots: Object as SlotsType<Record<string, never>>,
  setup(props, { attrs }) {
    const aui = useAui();
    const text = useAuiState((s) =>
      s.composer.isEditing ? s.composer.text : "",
    );
    const threadDisabled = useAuiState(composerInputDisabled);
    const { disabled, send } = useComposerSendState();

    // Text corrected back to its rendered value triggers no render, so the DOM keeps what was typed.
    const valueSyncs = shallowRef(0);
    const syncValue = () => {
      valueSyncs.value++;
    };

    const onInput = (event: Event) => {
      const target = event.target as HTMLTextAreaElement;
      if (!aui.composer.getState().isEditing) {
        target.value = text.value;
        return;
      }
      flushTapSync(() =>
        aui.composer.setText(target.value, { origin: "user" }),
      );
      if (!(event as InputEvent).isComposing) syncValue();
    };
    const onKeydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !props.submitOnEnter) return;
      if (event.key !== "Enter" || event.shiftKey || isCompositionKey(event))
        return;
      if (disabled.value || threadDisabled.value || isAttrDisabled(attrs))
        return;
      event.preventDefault();
      send();
    };

    return () => {
      void valueSyncs.value;
      return h(
        "textarea",
        mergeProps({ name: "input", dir: "auto" }, attrs, {
          value: text.value,
          disabled: threadDisabled.value || isAttrDisabled(attrs),
          onInput,
          onCompositionend: syncValue,
          onKeydown,
        }),
      );
    };
  },
});
