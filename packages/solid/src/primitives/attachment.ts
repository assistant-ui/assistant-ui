import { createComponent, merge, omit } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { callEventHandler } from "./callEventHandler";

/** A wrapper element scoped to the current attachment. */
export const AttachmentPrimitiveRoot = (
  props: JSX.HTMLAttributes<HTMLDivElement>,
): JSX.Element => {
  return createComponent(Dynamic, merge(props, { component: "div" }));
};

/** Renders the current attachment's file name as raw text. */
export const AttachmentPrimitiveName = (props: {
  children?: JSX.Element;
}): JSX.Element => {
  const name = useAuiState((s) => s.attachment.name);
  return (() => props.children ?? name()) as unknown as JSX.Element;
};

/**
 * Renders a short label for the current attachment: the file extension when
 * the name has one, otherwise the attachment type.
 */
export const AttachmentPrimitiveThumb = (
  props: JSX.HTMLAttributes<HTMLDivElement>,
): JSX.Element => {
  const rest = omit(props, "children");
  const label = useAuiState((s) => {
    const name = s.attachment.name;
    const dot = name.lastIndexOf(".");
    return dot > 0 && dot < name.length - 1
      ? `.${name.slice(dot + 1)}`
      : s.attachment.type;
  });
  return createComponent(
    Dynamic,
    merge(rest, {
      component: "div",
      get children() {
        return props.children ?? label();
      },
    }),
  );
};

/** A button that removes the current attachment. */
export const AttachmentPrimitiveRemove = (
  props: JSX.ButtonHTMLAttributes<HTMLButtonElement>,
): JSX.Element => {
  const rest = omit(props, "onClick");
  const aui = useAui();
  return createComponent(
    Dynamic,
    merge(rest, {
      component: "button",
      type: "button" as const,
      onClick: (
        event: MouseEvent & {
          currentTarget: HTMLButtonElement;
          target: Element;
        },
      ) => {
        callEventHandler(props.onClick, event);
        if (event.defaultPrevented || rest.disabled) return;
        void aui.attachment.remove();
      },
    }),
  );
};
