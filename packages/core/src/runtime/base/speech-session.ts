import type { SpeechSynthesisAdapter } from "../../adapters/speech";
import { notifySubscribers } from "../../subscribable/subscribable";
import type { ThreadMessage } from "../../types/message";
import type { Unsubscribe } from "../../types/unsubscribe";
import { getThreadMessageText } from "../../utils/text";
import type { SpeechState } from "../interfaces/thread-runtime-core";

type SpeechSessionHost = {
  state: { speech: SpeechState | undefined };
  notify: (speech: SpeechState | undefined) => void;
  onReplacementCleared?: () => void;
};

type PendingSpeechRequest =
  | {
      type: "speak";
      adapter: SpeechSynthesisAdapter;
      message: ThreadMessage;
    }
  | { type: "stop" };

type RollbackNotification = { notified: boolean };

export class SpeechSessionController {
  private session: { messageId: string; cancel: () => void } | undefined;
  private replacing = false;
  private starting = false;
  private startingMessageId: string | undefined;
  private pending: PendingSpeechRequest | undefined;

  private readonly host: SpeechSessionHost;

  constructor(host: SpeechSessionHost) {
    this.host = host;
  }

  private notify = () => this.host.notify(this.host.state.speech);

  public get cancel() {
    return this.session?.cancel;
  }

  public stop(messageId?: string) {
    if (this.starting) {
      if (
        messageId !== undefined &&
        messageId !== this.startingMessageId &&
        (this.pending?.type !== "speak" ||
          this.pending.message.id !== messageId)
      )
        return false;
      this.pending = { type: "stop" };
      return true;
    }

    const session = this.session;
    if (
      !session ||
      (messageId !== undefined && session.messageId !== messageId)
    )
      return false;

    notifySubscribers([session.cancel, this.notify]);
    return true;
  }

  private flushPending(rollback: RollbackNotification) {
    const pending = this.pending;
    this.pending = undefined;
    if (pending?.type === "speak") {
      this.start(pending.adapter, pending.message, rollback);
    } else if (pending?.type === "stop") {
      this.stop();
    }
  }

  public speak(adapter: SpeechSynthesisAdapter, message: ThreadMessage) {
    this.start(adapter, message, { notified: false });
  }

  private start(
    adapter: SpeechSynthesisAdapter,
    message: ThreadMessage,
    rollback: RollbackNotification,
  ) {
    // A speak from inside the replaced utterance's cancel is superseded by
    // this one, which would otherwise leave it playing untracked.
    if (this.replacing) return;
    if (this.starting) {
      this.pending = { type: "speak", adapter, message };
      return;
    }

    const previous = this.session;
    let createdSession = false;
    let terminalNotified = false;
    this.starting = true;
    this.startingMessageId = message.id;
    try {
      let utterance: SpeechSynthesisAdapter.Utterance;
      if (previous) {
        this.replacing = true;
        try {
          previous.cancel();
          this.host.onReplacementCleared?.();
        } finally {
          this.replacing = false;
        }
      }
      utterance = adapter.speak(getThreadMessageText(message));

      let unsubscribe: Unsubscribe | undefined;
      const clear = () => {
        this.session = undefined;
        this.host.state.speech = undefined;
        const cleanup = unsubscribe;
        unsubscribe = undefined;
        cleanup?.();
      };
      const cancel = () => {
        if (this.session !== session) return;
        try {
          clear();
        } finally {
          utterance.cancel();
        }
      };
      const session = { messageId: message.id, cancel };
      const update = () => {
        if (this.session !== session) return;
        if (utterance.status.type === "ended") {
          terminalNotified = true;
          notifySubscribers([clear, this.notify]);
        } else {
          this.host.state.speech = {
            messageId: message.id,
            status: utterance.status,
          };
          this.notify();
        }
      };

      this.session = session;
      createdSession = true;
      try {
        unsubscribe = utterance.subscribe(update);
        if (this.session !== session) {
          unsubscribe();
        } else {
          update();
        }
      } catch (error) {
        if (this.session === session) {
          try {
            cancel();
          } catch (cleanupError) {
            console.error(
              "[assistant-ui] Speech rollback cleanup threw",
              cleanupError,
            );
          }
        }
        throw error;
      }
    } catch (error) {
      this.starting = false;
      this.startingMessageId = undefined;
      try {
        this.flushPending(rollback);
      } catch (deferredError) {
        console.error(
          "[assistant-ui] Deferred speech request threw",
          deferredError,
        );
      }
      if (
        (previous || createdSession) &&
        !this.session &&
        !terminalNotified &&
        !rollback.notified
      ) {
        rollback.notified = true;
        try {
          this.notify();
        } catch (notificationError) {
          console.error(
            "[assistant-ui] Speech rollback notification threw",
            notificationError,
          );
        }
      }
      throw error;
    }

    this.starting = false;
    this.startingMessageId = undefined;
    try {
      this.flushPending(rollback);
    } catch (deferredError) {
      console.error(
        "[assistant-ui] Deferred speech request threw",
        deferredError,
      );
    }
  }
}
