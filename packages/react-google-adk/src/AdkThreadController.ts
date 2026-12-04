import { collectStagedRunMessages } from "@assistant-ui/core/internal";
import {
  createAdkThreadState,
  reduceAdkThreadState,
  type AdkThreadAction,
} from "./adkThreadState";
import type { AdkMessage } from "./types";

export class AdkThreadController {
  private state = createAdkThreadState();
  private readonly listeners = new Set<() => void>();

  public getState = () => this.state;

  public getStagedMessageCount = () => this.state.stagedEntries.size;

  public getStagedRun = (
    parentId: string | null,
    messages: AdkMessage[] = this.state.messages,
  ) =>
    collectStagedRunMessages(messages, parentId, (id) =>
      this.state.stagedEntries.get(id),
    );

  public subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  public dispatch = (action: AdkThreadAction) => {
    const nextState = reduceAdkThreadState(this.state, action);
    if (nextState === this.state) return this.state;
    this.state = nextState;
    for (const listener of this.listeners) listener();
    return this.state;
  };
}
