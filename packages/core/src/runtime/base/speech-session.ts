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

type SpeechStart = { pending?: () => void };

export class SpeechSessionController {
  private session: { messageId: string; cancel: () => void } | undefined;
  private replacing = false;
  private starting: SpeechStart | undefined;

  private readonly host: SpeechSessionHost;

  constructor(host: SpeechSessionHost) {
    this.host = host;
  }

  private notify = () => this.host.notify(this.host.state.speech);

  public get cancel() {
    return this.session?.cancel;
  }

  public stop(messageId?: string) {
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
    if (this.starting) {
      this.starting.pending = () => this.speak(adapter, message);
      return;
    }

    const start: SpeechStart = {};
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
      this.starting = start;
      try {
        utterance = adapter.speak(getThreadMessageText(message));
      } finally {
        this.starting = undefined;
      }
    } catch (error) {
      try {
        start.pending?.();
      } catch (pendingError) {
        console.error(
          "[assistant-ui] Pending speech start threw",
          pendingError,
        );
      }
      if (previous && !this.session) {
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
    if (start.pending) {
      start.pending();
      return;
    }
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
