import {
  defineComponent,
  h,
  mergeProps,
  onScopeDispose,
  type SlotsType,
  type VNodeChild,
} from "vue";
import { flushTapSync } from "@assistant-ui/tap";
import {
  actionBarCopyDisabled,
  actionBarEditDisabled,
  actionBarReloadDisabled,
  createCopyFeedbackSession,
  defaultCopyToClipboard,
} from "@assistant-ui/core/store/internal";
import { isAttrDisabled } from "./attrDisabled";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";

/** A button that begins editing the current message. Disabled while editing. */
export const ActionBarPrimitiveEdit = defineComponent({
  name: "ActionBarPrimitiveEdit",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(_, { attrs, slots }) {
    const aui = useAui();
    const disabled = useAuiState(actionBarEditDisabled);
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || disabled.value || isAttrDisabled(attrs))
        return;
      aui.composer.beginEdit();
    };
    return () =>
      h(
        "button",
        mergeProps(attrs, {
          type: "button",
          disabled: disabled.value || isAttrDisabled(attrs),
          onClick,
        }),
        slots.default?.(),
      );
  },
});

/**
 * A button that regenerates the current assistant message. Disabled while a
 * run is in flight, the thread is disabled, or the message is not an
 * assistant message.
 */
export const ActionBarPrimitiveReload = defineComponent({
  name: "ActionBarPrimitiveReload",
  inheritAttrs: false,
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(_, { attrs, slots }) {
    const aui = useAui();
    const disabled = useAuiState(actionBarReloadDisabled);
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || disabled.value || isAttrDisabled(attrs))
        return;
      aui.message.reload();
    };
    return () =>
      h(
        "button",
        mergeProps(attrs, {
          type: "button",
          disabled: disabled.value || isAttrDisabled(attrs),
          onClick,
        }),
        slots.default?.(),
      );
  },
});

/**
 * A button that copies the current message (or, while editing, the edit
 * composer text). `data-copied` is present for `copiedDuration` milliseconds
 * after a successful copy. Disabled while an assistant message is still
 * running or the message has no text.
 */
export const ActionBarPrimitiveCopy = defineComponent({
  name: "ActionBarPrimitiveCopy",
  inheritAttrs: false,
  props: {
    copiedDuration: {
      type: Number,
      default: 3000,
    },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(props, { attrs, slots }) {
    const aui = useAui();
    const disabled = useAuiState(actionBarCopyDisabled);
    const isCopied = useAuiState((s) => s.message.isCopied);

    const session = createCopyFeedbackSession(
      () => aui.message.getState().id,
      flushTapSync,
    );
    onScopeDispose(session.dispose);

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || disabled.value || isAttrDisabled(attrs))
        return;
      session.copy({
        message: aui.message,
        composer: aui.composer.getState(),
        get copiedDuration() {
          return props.copiedDuration;
        },
        copyToClipboard: defaultCopyToClipboard,
      });
    };

    return () =>
      h(
        "button",
        mergeProps(attrs, {
          type: "button",
          disabled: disabled.value || isAttrDisabled(attrs),
          ...(isCopied.value && { "data-copied": "" }),
          onClick,
        }),
        slots.default?.(),
      );
  },
});
