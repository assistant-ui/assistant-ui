import { onScopeDispose, type Ref } from "vue";
import { acquireScrollLock } from "@assistant-ui/core/internal";

export const useScrollLock = (
  target: Ref<HTMLElement | null | undefined>,
  animationDuration: number,
) => {
  let cleanup: (() => void) | null = null;

  onScopeDispose(() => cleanup?.());

  return () => {
    cleanup?.();

    const release = acquireScrollLock(target.value);
    if (!release) {
      cleanup = null;
      return;
    }

    const timeoutId = setTimeout(() => cleanup?.(), animationDuration);

    cleanup = () => {
      clearTimeout(timeoutId);
      release();
      cleanup = null;
    };
  };
};
