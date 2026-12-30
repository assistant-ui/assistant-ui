import { useMemo } from "react";
import { useAuiState } from "@assistant-ui/store";
import { MarkdownText, type MarkdownTextProps } from "./MarkdownText";

type MarkdownTextPrimitiveProps = Omit<MarkdownTextProps, "text"> & {
  /** Transform the text before rendering. */
  preprocess?: ((text: string) => string) | undefined;
};

/**
 * Auto-wired markdown text primitive that reads text from the runtime context.
 * Use this inside `MessagePrimitive.Parts` as the `Text` component.
 *
 * @example
 * ```tsx
 * <MessagePrimitive.Parts>
 *   {({ part }) => {
 *     if (part.type === "text") return <MarkdownTextPrimitive />;
 *     return null;
 *   }}
 * </MessagePrimitive.Parts>
 * ```
 *
 * For use with `MessageContent`'s `renderText` callback (which does not
 * have a part scope), use `MarkdownText` directly and pass `text` as a prop.
 */
function MarkdownTextPrimitive({
  preprocess,
  ...props
}: MarkdownTextPrimitiveProps) {
  const rawText = useAuiState((s) => {
    if (s.part.type !== "text" && s.part.type !== "reasoning") return "";
    return s.part.text;
  });

  const text = useMemo(
    () => (preprocess ? preprocess(rawText) : rawText),
    [rawText, preprocess],
  );

  return <MarkdownText text={text} {...props} />;
}

MarkdownTextPrimitive.displayName = "MarkdownTextPrimitive";

export { MarkdownTextPrimitive };
export type { MarkdownTextPrimitiveProps };
