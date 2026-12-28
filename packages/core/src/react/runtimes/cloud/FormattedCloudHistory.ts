import {
  createFormattedPersistence,
  type CloudMessagePersistence,
  type CloudMessageRunPhase,
} from "assistant-cloud";
import type {
  GenericThreadHistoryAdapter,
  MessageFormatAdapter,
} from "../../../adapters/thread-history";
import type { ThreadMessage } from "../../../types";
import { getExternalStoreMessages } from "../../../runtime/utils/external-store-message";
import {
  type KeyedThreadListItem as CloudThreadListItem,
  tryGetKeyedThreadListItem,
} from "../keyedThreadListItem";
import type { CloudRunWriter } from "./AssistantCloudThreadHistoryAdapter";
import {
  type CloudHistoryScope,
  type CloudScopeContext,
  resolveExistingRemoteId,
} from "./CloudHistoryScope";
import {
  endPhaseOf,
  loadedThreadRunOf,
  rowRunStatusOf,
  runHeadRowOf,
  runPhaseOf,
} from "./cloudRunStatus";
import {
  type RunMessageInfo,
  extractLastRunMessageInfo,
  extractRunMessageInfo,
  mergeRunMessageInfo,
} from "./runTelemetry";

type TelemetryOptions = Parameters<
  NonNullable<GenericThreadHistoryAdapter<unknown>["reportTelemetry"]>
>[1];

export class FormattedCloudHistory {
  runWriter: CloudRunWriter | undefined;
  pinnedItem: (() => CloudThreadListItem | undefined) | undefined;
  private readonly reloadListeners = new Set<
    (isCurrent?: () => boolean) => Promise<void>
  >();

  withFormat<TMessage, TStorageFormat extends Record<string, unknown>>(
    scope: CloudHistoryScope,
    formatAdapter: MessageFormatAdapter<TMessage, TStorageFormat>,
    reportRunTelemetry: (
      format: string,
      messages: TStorageFormat[],
      options: TelemetryOptions,
      item: CloudThreadListItem | undefined,
      info: RunMessageInfo | undefined,
    ) => void,
  ): GenericThreadHistoryAdapter<TMessage> {
    const reloadListeners = this.reloadListeners;
    let threadListItem: CloudThreadListItem | undefined;
    const pinCurrent = () => {
      const next = tryGetKeyedThreadListItem(scope.aui);
      if (next) threadListItem = next;
      return threadListItem;
    };
    const resolvePinned = () => threadListItem ?? pinCurrent();
    const getTargetFormatted = (context: CloudScopeContext) =>
      createFormattedPersistence(context.persistence, formatAdapter);
    // A run's end reason, noted when the tracker sees its message settle, for the runtime's settled write of the same row.
    const endPhases = new Map<string, CloudMessageRunPhase>();
    const settledPhase = (
      persistence: CloudMessagePersistence,
      key: string,
    ): CloudMessageRunPhase | undefined => {
      if (!persistence.hasOpenRun(key)) return undefined;
      const phase = endPhases.get(key);
      endPhases.delete(key);
      return phase;
    };
    const onlyInner = (message: ThreadMessage): TMessage | undefined => {
      const inner = getExternalStoreMessages<TMessage>(message);
      return inner.length === 1 ? inner[0] : undefined;
    };
    const innerParentKey = (
      parent: ThreadMessage | undefined,
    ): string | null | undefined => {
      if (!parent) return null;
      const last = getExternalStoreMessages<TMessage>(parent).at(-1);
      return last === undefined ? undefined : formatAdapter.getId(last);
    };
    const pinnedPersistence = () => {
      const pinned = resolvePinned();
      return pinned ? scope.getPersistence(pinned) : undefined;
    };
    this.pinnedItem = resolvePinned;
    this.runWriter = {
      keyOf(message) {
        const inner = onlyInner(message);
        return inner === undefined ? undefined : formatAdapter.getId(inner);
      },
      canStore(parent) {
        const key = innerParentKey(parent);
        if (key === undefined) return false;
        return key === null || !!pinnedPersistence()?.isPersisted(key);
      },
      async begin(message, parent) {
        const inner = onlyInner(message);
        const parentId = innerParentKey(parent);
        const pinned = resolvePinned();
        if (inner === undefined || parentId === undefined || !pinned)
          return false;
        const context = scope.capture(pinned);
        const { remoteId } = await pinned.initialize();
        scope.assertCurrent(context);
        return context.persistence.beginRun(
          remoteId,
          formatAdapter.getId(inner),
          parentId,
        );
      },
      async write(message, parent) {
        const inner = onlyInner(message);
        const parentId = innerParentKey(parent);
        const pinned = resolvePinned();
        if (inner === undefined || parentId === undefined || !pinned) return;
        const key = formatAdapter.getId(inner);
        const context = scope.capture(pinned);
        const { remoteId } = await pinned.initialize();
        scope.assertCurrent(context);
        const { persistence } = context;
        const formatted = getTargetFormatted(context);
        const run = runPhaseOf(message, persistence, key);
        if (run !== "running") endPhases.delete(key);
        const item = { parentId, message: inner };
        if (!persistence.isPersisted(key)) {
          await formatted.append(remoteId, item, run);
        } else {
          await formatted.update?.(remoteId, item, key, run);
        }
      },
      hasOpenRun: (key) => !!pinnedPersistence()?.hasOpenRun(key),
      rename: (from, to) =>
        pinnedPersistence()?.rename(from, to) ?? Promise.resolve(),
      noteSettled(message) {
        const key = this.keyOf(message);
        if (key !== undefined && this.hasOpenRun(key))
          endPhases.set(key, endPhaseOf(message));
      },
    };
    return {
      pin() {
        pinCurrent();
      },
      async append(item) {
        const pinned = resolvePinned();
        if (!pinned) {
          throw new Error(
            "Cannot persist cloud history without a thread list item.",
          );
        }
        const context = scope.capture(pinned);
        const { remoteId } = await pinned.initialize();
        scope.assertCurrent(context);
        await getTargetFormatted(context).append(
          remoteId,
          item,
          settledPhase(context.persistence, formatAdapter.getId(item.message)),
        );
      },
      async update(item, localMessageId) {
        const pinned = resolvePinned();
        if (!pinned || !pinned.getState().remoteId) return;
        const context = scope.capture(pinned);
        const remoteId = await resolveExistingRemoteId(pinned);
        scope.assertCurrent(context);
        if (!remoteId) return;
        await getTargetFormatted(context).update?.(
          remoteId,
          item,
          localMessageId,
          settledPhase(context.persistence, localMessageId),
        );
      },
      async delete(items) {
        const pinned = resolvePinned();
        if (!pinned || !pinned.getState().remoteId) return;
        const context = scope.capture(pinned);
        const remoteId = await resolveExistingRemoteId(pinned);
        scope.assertCurrent(context);
        if (!remoteId) return;
        await getTargetFormatted(context).delete?.(remoteId, items);
      },
      reportTelemetry(items, options) {
        const encodedRunMessages = items.map((item) =>
          formatAdapter.encode(item),
        );
        reportRunTelemetry(
          formatAdapter.format,
          encodedRunMessages,
          options,
          resolvePinned(),
          mergeRunMessageInfo(
            extractLastRunMessageInfo(items, formatAdapter),
            options?.message
              ? extractRunMessageInfo(options.message, "aui/v0")
              : undefined,
          ),
        );
      },
      async load(isCurrent) {
        const pinned = pinCurrent();
        const live = scope.aui.threadListItem;
        if (!live.source || !live.getState().remoteId) return { messages: [] };
        const target = pinned ?? live;
        const context = scope.capture(target);
        const remoteId = await resolveExistingRemoteId(target);
        scope.assertCurrent(context);
        if (!remoteId) return { messages: [] };
        const rows = await context.persistence.load(
          remoteId,
          formatAdapter.format,
          isCurrent,
        );
        scope.assertCurrent(context);
        if (isCurrent && !isCurrent()) return { messages: [] };
        // Rows come newest first; a row with a run carries the status it implies, which the runtime shows and never stores.
        const threadRun = loadedThreadRunOf(context.persistence, remoteId);
        const byRow = new Map(
          rows
            .filter((row) => row.format === formatAdapter.format)
            .reverse()
            .map((row) => {
              const item = formatAdapter.decode({
                id: row.id,
                parent_id: row.parent_id,
                format: row.format,
                content: row.content as TStorageFormat,
              });
              const status = rowRunStatusOf(
                context.persistence,
                row,
                threadRun,
              );
              return [
                row.id,
                status ? { ...item, unstable_status: status } : item,
              ] as const;
            }),
        );
        const headRow = runHeadRowOf(context.persistence, remoteId, (id) =>
          byRow.has(id),
        );
        const messages = [...byRow.values()];
        return headRow
          ? {
              headId: formatAdapter.getId(byRow.get(headRow)!.message),
              messages,
            }
          : { messages };
      },
      unstable_onReload(listener) {
        reloadListeners.add(listener);
        return () => {
          reloadListeners.delete(listener);
        };
      },
    };
  }

  async reload(isCurrent: () => boolean): Promise<boolean> {
    const listeners = [...this.reloadListeners];
    await Promise.all(listeners.map((listener) => listener(isCurrent)));
    return listeners.length > 0;
  }
}
