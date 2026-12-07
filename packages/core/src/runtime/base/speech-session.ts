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
  | { type: "speak"; adapter: SpeechSynthesisAdapter; message: ThreadMessage }
  | { type: "stop" };

export class SpeechSessionController {
  private session: { messageId: string; cancel: () => void } | undefined;
  private replacing = false;
  // While an adapter is creating an utterance, a nested speak or stop is held
  // and applied after it returns, so the latest request wins.
  private creatingMessageId: string | undefined;
  private pending: PendingSpeechRequest | undefined;

  private readonly host: SpeechSessionHost;

  constructor(host: SpeechSessionHost) {
    this.host = host;
  }

  private notify = () => this.host.notify(this.host.state.speech);

  private notifyRollback() {
    try {
      this.notify();
    } catch (notificationError) {
      console.error(
        "[assistant-ui] Speech rollback notification threw",
        notificationError,
      );
    }
  }

  private runPending() {
    const pending = this.pending;
    this.pending = undefined;
    if (pending?.type !== "speak") return;
    try {
      this.speak(pending.adapter, pending.message);
    } catch (error) {
      console.error("[assistant-ui] Deferred speech request threw", error);
    }
  }

  public get cancel() {
    return this.session?.cancel;
  }

  public stop(messageId?: string) {
    // The utterance being replaced is already on its way out.
    if (this.replacing) return true;
    if (this.creatingMessageId !== undefined) {
      const target =
        this.pending?.type === "speak"
          ? this.pending.message.id
          : this.creatingMessageId;
      if (messageId !== undefined && messageId !== target) return false;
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

  public speak(adapter: SpeechSynthesisAdapter, message: ThreadMessage) {
    // A speak from inside the replaced utterance's cancel is superseded by
    // this one, which would otherwise leave it playing untracked.
    if (this.replacing) return;
    if (this.creatingMessageId !== undefined) {
      this.pending = { type: "speak", adapter, message };
      return;
    }
    const previous = this.session;
    let utterance: SpeechSynthesisAdapter.Utterance;
    try {
      if (previous) {
        this.replacing = true;
        try {
          previous.cancel();
          this.host.onReplacementCleared?.();
        } finally {
          this.replacing = false;
        }
      }
      this.creatingMessageId = message.id;
      try {
        utterance = adapter.speak(getThreadMessageText(message));
      } finally {
        this.creatingMessageId = undefined;
      }
    } catch (error) {
      this.runPending();
      if (previous && !this.session) this.notifyRollback();
      throw error;
    }

    if (this.pending) {
      try {
        utterance.cancel();
      } catch (cancelError) {
        console.error(
          "[assistant-ui] Superseded speech cancel threw",
          cancelError,
        );
      }
      this.runPending();
      if (previous && !this.session) this.notifyRollback();
      return;
    }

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
    try {
      unsubscribe = utterance.subscribe(update);
      if (this.session !== session) {
        unsubscribe();
        return;
      }
      update();
    } catch (error) {
      if (this.session === session) {
        try {
          notifySubscribers([cancel, this.notify]);
        } catch (cleanupError) {
          console.error(
            "[assistant-ui] Speech rollback cleanup threw",
            cleanupError,
          );
        }
      }
      throw error;
    }
  }
}
