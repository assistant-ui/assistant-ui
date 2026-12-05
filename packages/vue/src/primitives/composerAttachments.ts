import {
  defineComponent,
  h,
  mergeProps,
  onScopeDispose,
  ref,
  watch,
  type SlotsType,
  type VNodeChild,
} from "vue";
import { isAttrDisabled } from "./attrDisabled";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { AttachmentByIndexProvider } from "./AttachmentByIndexProvider";
import { composerAddAttachmentDisabled } from "@assistant-ui/core/store/internal";
import {
  createComposerFileDragSession,
  openComposerFilePicker,
  getAttachmentKeys,
} from "@assistant-ui/core/internal";
import { useStableKeys } from "./stableKeys";

/**
 * Renders the composer's pending attachments in order, each scoped through
 * {@link AttachmentByIndexProvider}; the `default` slot renders each
 * attachment.
 */
export const ComposerPrimitiveAttachments = defineComponent({
  name: "ComposerPrimitiveAttachments",
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(_, { slots }) {
    const attachments = useAuiState((s) => s.composer.attachments);
    const attachmentKeys = useStableKeys(() =>
      getAttachmentKeys(attachments.value),
    );
    return () =>
      attachmentKeys.value.map((key, index) =>
        h(
          AttachmentByIndexProvider,
          { source: "composer", index, key },
          { default: () => slots.default?.() },
        ),
      );
  },
});

/**
 * A button that opens a file picker and adds the selected files to the
 * composer. Disabled while the thread is disabled, the composer is not
 * editable, or the runtime reports no attachment support. The picker's accept
 * filter follows the composer's `attachmentAccept`.
 */
export const ComposerPrimitiveAddAttachment = defineComponent({
  name: "ComposerPrimitiveAddAttachment",
  inheritAttrs: false,
  props: {
    multiple: {
      type: Boolean,
      default: true,
    },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(props, { attrs, slots }) {
    const aui = useAui();
    const threadId = useAuiState((s) => s.optional.threads?.mainThreadId);
    let scopeGeneration = 0;
    watch(threadId, () => scopeGeneration++, { flush: "sync" });
    onScopeDispose(() => scopeGeneration++);
    const disabled = useAuiState(
      (s) =>
        composerAddAttachmentDisabled(s) || !s.thread.capabilities.attachments,
    );
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || disabled.value || isAttrDisabled(attrs))
        return;

      openComposerFilePicker({
        accept: aui.composer.getState().attachmentAccept,
        multiple: props.multiple,
        getScopeGeneration: () => scopeGeneration,
        addAttachment: (file) => aui.composer.addAttachment(file),
      });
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
 * A drop target that adds dropped files to the composer. `data-dragging` is
 * present while a file drag hovers the element. File drags are claimed via
 * `preventDefault` even when the runtime does not support attachments, since
 * an unprevented file drop navigates the tab to the file.
 */
export const ComposerPrimitiveAttachmentDropzone = defineComponent({
  name: "ComposerPrimitiveAttachmentDropzone",
  inheritAttrs: false,
  props: {
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild[] }>,
  setup(props, { attrs, slots }) {
    const aui = useAui();
    const isDragging = ref(false);
    const threadDisabled = useAuiState((s) => s.thread.isDisabled);

    watch(
      () => props.disabled || threadDisabled.value,
      (disabled) => {
        if (disabled) isDragging.value = false;
      },
    );

    const session = createComposerFileDragSession({
      canAttach: () =>
        !threadDisabled.value && aui.thread.getState().capabilities.attachments,
      setDragging: (dragging) => {
        isDragging.value = dragging;
      },
      addAttachment: (file) => aui.composer.addAttachment(file),
    });

    return () =>
      h(
        "div",
        mergeProps(attrs, {
          ...(!props.disabled &&
            !threadDisabled.value &&
            isDragging.value && { "data-dragging": "true" }),
          ...(!props.disabled && {
            onDragenterCapture: session.over,
            onDragoverCapture: session.over,
            onDragleaveCapture: session.leave,
            onDropCapture: session.drop,
          }),
        }),
        slots.default?.(),
      );
  },
});
