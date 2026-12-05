"use client";

import { Primitive } from "../../utils/Primitive";
import { createThreadEscapeController } from "@assistant-ui/core/internal";
import {
  type ComponentRef,
  forwardRef,
  type ComponentPropsWithoutRef,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useAui } from "@assistant-ui/store";
import { useComposedRefs } from "radix-ui/internal";
import { ThreadRootElementContext } from "./ThreadRootElementContext";

export namespace ThreadPrimitiveRoot {
  export type Element = ComponentRef<typeof Primitive.div>;
  /**
   * Props for the ThreadPrimitive.Root component.
   * Accepts all standard div element props.
   */
  export type Props = ComponentPropsWithoutRef<typeof Primitive.div>;
}

/**
 * The root container component for a thread.
 *
 * This component serves as the foundational wrapper for all thread-related components.
 * It provides the basic structure and context needed for thread functionality.
 *
 * While this component is mounted, an unhandled Escape keydown inside this thread stops its
 * active speech, even if the action bar that started it is no longer mounted. Escape outside
 * every thread retains the document-level fallback.
 *
 * @example
 * ```tsx
 * <ThreadPrimitive.Root>
 *   <ThreadPrimitive.Viewport>
 *     <ThreadPrimitive.Messages>
 *       {() => <MyMessage />}
 *     </ThreadPrimitive.Messages>
 *   </ThreadPrimitive.Viewport>
 * </ThreadPrimitive.Root>
 * ```
 */
export const ThreadPrimitiveRoot = forwardRef<
  ThreadPrimitiveRoot.Element,
  ThreadPrimitiveRoot.Props
>((props, ref) => {
  const aui = useAui();
  const rootRef = useRef<ThreadPrimitiveRoot.Element>(null);
  const composedRef = useComposedRefs(ref, rootRef);
  const { handleRootKeyDown, handleDocumentKeyDown } = useMemo(
    () => createThreadEscapeController(aui, () => rootRef.current),
    [aui],
  );

  useEffect(() => {
    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => document.removeEventListener("keydown", handleDocumentKeyDown);
  }, [handleDocumentKeyDown]);

  return (
    <ThreadRootElementContext.Provider value={rootRef}>
      <Primitive.div
        {...props}
        data-aui-thread-root=""
        ref={composedRef}
        onKeyDown={(event) => {
          handleRootKeyDown(event.nativeEvent);
          props.onKeyDown?.(event);
        }}
      />
    </ThreadRootElementContext.Provider>
  );
});

ThreadPrimitiveRoot.displayName = "ThreadPrimitive.Root";
