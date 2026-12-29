import { createComponent, merge, omit } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { flushTapSync } from "@assistant-ui/tap";
import { isCompositionKey } from "@assistant-ui/core/internal";
import {
  composerInputDisabled,
  composerSendDisabled,
} from "@assistant-ui/core/store/internal";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { callEventHandler } from "./callEventHandler";

/**
 * A textarea bound to the composer text, disabled while the thread is disabled. Enter submits unless Shift is held, IME composition is active, or `submitOnEnter` is false; an Enter that cannot send falls through to a newline. A caller `onInput` runs before the composer reads the value; a caller `onKeyDown` runs first and can stop the send with `preventDefault`. While the composer is not editing, the value stays controlled to empty text.
 */
export const ComposerPrimitiveInput = (
  props: JSX.TextareaHTMLAttributes<HTMLTextAreaElement> & {
    submitOnEnter?: boolean;
  },
): JSX.Element => {
  const rest = omit(props, "submitOnEnter", "onInput", "onKeyDown");
  const aui = useAui();
  const text = useAuiState((s) =>
    s.composer.isEditing ? s.composer.text : "",
  );
  const inputDisabled = useAuiState(composerInputDisabled);
  const sendDisabled = useAuiState(composerSendDisabled);

  return createComponent(
    Dynamic,
    merge(rest, {
      component: "textarea",
      get name() {
        return rest.name ?? "input";
      },
      get dir() {
        return rest.dir ?? "auto";
      },
      get value() {
        return text();
      },
      get disabled() {
        return inputDisabled() || rest.disabled;
      },
      onInput: (
        event: InputEvent & {
          currentTarget: HTMLTextAreaElement;
          target: HTMLTextAreaElement;
        },
      ) => {
        callEventHandler<HTMLTextAreaElement, typeof event>(
          props.onInput,
          event,
        );
        const target = event.currentTarget;
        if (!aui.composer.getState().isEditing) {
          target.value = text();
          return;
        }
        flushTapSync(() =>
          aui.composer.setText(target.value, { origin: "user" }),
        );
      },
      onKeyDown: (
        event: KeyboardEvent & {
          currentTarget: HTMLTextAreaElement;
          target: Element;
        },
      ) => {
        callEventHandler(props.onKeyDown, event);
        if (event.defaultPrevented || props.submitOnEnter === false) return;
        if (event.key !== "Enter" || event.shiftKey || isCompositionKey(event))
          return;
        if (sendDisabled() || inputDisabled() || rest.disabled) return;
        event.preventDefault();
        aui.composer.send();
      },
    }),
  );
};
