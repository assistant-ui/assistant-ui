import type { AbstractAgent } from "@ag-ui/client";
import type { ThreadAssistantMessage } from "@assistant-ui/core";
import {
  RunAggregator,
  type RunAggregatorOptions,
} from "./adapter/run-aggregator";
import type { AgUiEvent } from "./types";

export class AgUiRun {
  readonly agent: AbstractAgent;
  readonly abortController = new AbortController();
  readonly aggregator: RunAggregator;
  readonly heldMessages = new Map<string, Set<string>>();
  readonly snapshotResultIds = new Set<string>();
  readonly subagentIds = new Set<string>();
  readonly importedRunAssistants = new Set<string>();
  readonly retainedSnapshots = new Map<
    string,
    { message: ThreadAssistantMessage; toolCallIds: ReadonlySet<string> }
  >();
  frameOwnerIds = new Set<string>();
  snapshotToolCallIds = new Set<string>();
  restrictedPendingToolCallIds: ReadonlySet<string> | undefined;
  finished = false;
  pendingError: Error | null = null;
  waiter: object | null = null;
  ignoreEvents = false;
  closeDrain!: () => void;
  readonly closed = new Promise<void>((resolve) => {
    this.closeDrain = resolve;
  });

  constructor(agent: AbstractAgent, options: RunAggregatorOptions) {
    this.agent = agent;
    this.aggregator = new RunAggregator(options);
  }

  observeEvent(event: AgUiEvent): void {
    switch (event.type) {
      case "SUBAGENT_STARTED":
        this.subagentIds.add(event.subagentRunId);
        break;
      case "RUN_FINISHED": {
        this.finished = true;
        const ids =
          event.outcome?.type === "success"
            ? event.outcome.pendingToolCallIds
            : undefined;
        this.restrictedPendingToolCallIds =
          ids === undefined ? undefined : new Set(ids);
        break;
      }
      case "TOOL_CALL_RESULT":
        this.releaseToolCall(event.toolCallId);
        break;
      case "MESSAGES_SNAPSHOT":
        for (const record of event.messages) {
          if (record?.role !== "tool" || typeof record.toolCallId !== "string")
            continue;
          this.snapshotResultIds.add(record.toolCallId);
          this.releaseToolCall(record.toolCallId);
        }
        break;
    }
  }

  private releaseToolCall(toolCallId: string): void {
    for (const ids of this.heldMessages.values()) ids.delete(toolCallId);
  }
}
