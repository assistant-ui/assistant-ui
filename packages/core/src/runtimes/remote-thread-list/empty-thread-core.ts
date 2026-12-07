import type { Unsubscribe } from "../../types/unsubscribe";
import type { ThreadRuntimeCore } from "../../runtime/interfaces/thread-runtime-core";
import {
  InertThreadRuntimeCore,
  createInertComposer,
} from "../inert/InertThreadRuntimeCore";

// Created where it is thrown, so the stack shows the call that was made before the thread's runtime mounted.
const createEmptyThreadError = () =>
  new Error(
    "This is the empty thread, the placeholder assistant-ui shows for a thread whose runtime has not mounted: while the thread list loads, while a thread you opened is still mounting, and for a listed thread that is not open. It cannot run actions. If the thread is loading or mounting, this call came too early, often from the first render or an effect that runs on mount: call the method from an event handler, or wait until `useAuiState((s) => s.thread.isLoading)` is false. If the thread is not open, switch to it first.",
  );

class EmptyThreadRuntimeCore extends InertThreadRuntimeCore {
  protected get error() {
    return createEmptyThreadError();
  }

  messages = [] as never[];

  composer = createInertComposer(createEmptyThreadError, true);

  isLoading = true;

  getMessageById() {
    return undefined;
  }

  getBranches() {
    return [];
  }

  export() {
    return { messages: [] };
  }

  override subscribe(): Unsubscribe {
    return () => {};
  }

  override waitForUpdate(): Promise<void> {
    return Promise.reject(createEmptyThreadError());
  }
}

export const EMPTY_THREAD_CORE: ThreadRuntimeCore =
  new EmptyThreadRuntimeCore();
