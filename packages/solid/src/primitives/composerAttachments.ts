import {
  createComponent,
  createEffect,
  flush,
  createSignal,
  For,
  merge,
  onCleanup,
  omit,
} from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { getAttachmentKeys } from "@assistant-ui/core/internal";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { AttachmentByIndexProvider } from "./AttachmentByIndexProvider";
import { callEventHandler } from "./callEventHandler";

/**
 * Renders the composer's pending attachments in order, each scoped through
 * {@link AttachmentByIndexProvider}; the children render once per
 * attachment.
 */
export const ComposerPrimitiveAttachments = (props: {
  children?: JSX.Element;
}): JSX.Element => {
  const keys = useAuiState((s) => getAttachmentKeys(s.composer.attachments));
  return For<readonly string[], JSX.Element>({
    get each() {
      return keys();
    },
    children: (_key, index) =>
      createComponent(AttachmentByIndexProvider, {
        source: "composer",
        get index() {
          return index();
        },
        get children() {
          return props.children;
        },
      }),
  });
};

/**
 * A button that opens a file picker and adds the selected files to the
 * composer. Disabled while the thread is disabled, the composer is not
 * editable, or the runtime reports no attachment support. The picker's accept
 * filter follows the composer's `attachmentAccept`.
 */
export const ComposerPrimitiveAddAttachment = (
  props: JSX.ButtonHTMLAttributes<HTMLButtonElement> & { multiple?: boolean },
): JSX.Element => {
  const rest = omit(props, "multiple", "onClick");
  const aui = useAui();
  const threadId = useAuiState((s) => s.optional.threads?.mainThreadId);
  const disabled = useAuiState(
    (s) =>
      s.thread.isDisabled ||
      !s.composer.isEditing ||
      !s.thread.capabilities.attachments,
  );
  let generation = 0;
  const pickers = new Set<HTMLInputElement>();
  createEffect(threadId, () => {
    generation++;
  });
  onCleanup(() => {
    generation++;
    pickers.forEach((input) => input.remove());
  });
  return createComponent(
    Dynamic,
    merge(rest, {
      component: "button",
      type: "button" as const,
      get disabled() {
        return disabled() || rest.disabled;
      },
      onClick: (
        event: MouseEvent & {
          currentTarget: HTMLButtonElement;
          target: Element;
        },
      ) => {
        callEventHandler(props.onClick, event);
        if (event.defaultPrevented || disabled() || rest.disabled) return;
        const pickerGeneration = generation;
        const input = document.createElement("input");
        pickers.add(input);
        const remove = () => {
          input.remove();
          pickers.delete(input);
        };
        input.type = "file";
        input.multiple = props.multiple ?? true;
        input.hidden = true;
        const accept = aui.composer.getState().attachmentAccept;
        if (accept !== "*") input.accept = accept;
        document.body.appendChild(input);
        input.onchange = () => {
          if (input.files && generation === pickerGeneration) {
            for (const file of Array.from(input.files))
              aui.composer.addAttachment(file).catch(() => {});
          }
          remove();
        };
        input.oncancel = remove;
        input.click();
      },
    }),
  );
};

/**
 * A drop target that adds dropped files to the composer. `data-dragging` is
 * present while a file drag hovers the element. File drags are claimed via
 * `preventDefault` even when the runtime does not support attachments, since
 * an unprevented file drop navigates the tab to the file.
 */
export const ComposerPrimitiveAttachmentDropzone = (
  props: JSX.HTMLAttributes<HTMLDivElement> & {
    disabled?: boolean;
    "data-dragging"?: string;
  } & {
    [
      K in `oncapture:${"dragenter" | "dragover" | "dragleave" | "drop"}`
    ]?: JSX.EventHandler<HTMLDivElement, DragEvent>;
  },
): JSX.Element => {
  const rest = omit(
    props,
    "ref",
    "disabled",
    "oncapture:dragenter",
    "oncapture:dragover",
    "oncapture:dragleave",
    "oncapture:drop",
    "data-dragging",
  );
  const aui = useAui();
  const [dragging, setDragging] = createSignal(false);
  const supported = useAuiState(
    (s) => !s.thread.isDisabled && s.thread.capabilities.attachments,
  );
  createEffect(
    () => props.disabled || !supported(),
    (disabled) => {
      if (disabled) setDragging(false);
    },
  );
  type Drag = DragEvent & { currentTarget: HTMLDivElement; target: Element };
  const isFileDrag = (event: Drag) =>
    event.dataTransfer?.types.includes("Files") === true;
  const hover = (
    handler: JSX.EventHandlerUnion<HTMLDivElement, DragEvent> | undefined,
    event: Drag,
  ) => {
    callEventHandler(handler, event);
    if (event.defaultPrevented || props.disabled || !isFileDrag(event)) return;
    event.preventDefault();
    if (!supported()) {
      event.dataTransfer!.dropEffect = "none";
      return;
    }
    setDragging(true);
  };
  const handlers = {
    dragenter: (event: Drag) => hover(props["oncapture:dragenter"], event),
    dragover: (event: Drag) => hover(props["oncapture:dragover"], event),
    dragleave: (event: Drag) => {
      callEventHandler(props["oncapture:dragleave"], event);
      if (props.disabled || !isFileDrag(event)) return;
      if (
        event.relatedTarget &&
        event.currentTarget.contains(event.relatedTarget as Node)
      )
        return;
      setDragging(false);
    },
    drop: (event: Drag) => {
      callEventHandler(props["oncapture:drop"], event);
      if (props.disabled || !isFileDrag(event)) return;
      setDragging(false);
      if (event.defaultPrevented) return;
      event.preventDefault();
      if (!supported()) return;
      for (const file of Array.from(event.dataTransfer?.files ?? []))
        aui.composer.addAttachment(file).catch(() => {});
    },
  };
  const listenerController = new AbortController();
  onCleanup(() => listenerController.abort());
  return createComponent(
    Dynamic,
    merge(rest, {
      component: "div",
      get "data-dragging"() {
        return !props.disabled && supported() && dragging()
          ? "true"
          : props["data-dragging"];
      },
      ref: [
        props.ref,
        (element: HTMLDivElement) => {
          for (const type of [
            "dragenter",
            "dragover",
            "dragleave",
            "drop",
          ] as const) {
            element.addEventListener(
              type,
              (event) => flush(() => handlers[type](event as Drag)),
              { capture: true, signal: listenerController.signal },
            );
          }
        },
      ],
    }),
  );
};
