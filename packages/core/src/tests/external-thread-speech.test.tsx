// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import type { FC } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuiProvider, useAui } from "@assistant-ui/store";
import type { SpeechSynthesisAdapter } from "../index";
import type {
  ExternalThreadMessage,
  ExternalThreadProps,
} from "../store/clients/external-thread";
import { ExternalThread } from "../store/clients/external-thread";

const MESSAGES = [
  {
    id: "u1",
    role: "user",
    content: [{ type: "text", text: "hi" }],
    createdAt: new Date(0),
    attachments: [],
    metadata: { custom: {} },
  },
  {
    id: "a1",
    role: "assistant",
    content: [{ type: "text", text: "hello there" }],
    createdAt: new Date(0),
    metadata: { custom: {} },
  },
] as unknown as readonly ExternalThreadMessage[];

type FakeUtterance = {
  text: string;
  cancel: ReturnType<typeof vi.fn>;
  emit: (status: SpeechSynthesisAdapter.Status) => void;
  queueNotification: () => () => void;
};

const createFakeAdapter = () => {
  const utterances: FakeUtterance[] = [];
  const adapter: SpeechSynthesisAdapter = {
    speak: (text) => {
      const subscribers = new Set<() => void>();
      // mirror WebSpeechSynthesisAdapter: cancel transitions to ended and notifies synchronously
      const cancel = vi.fn(() => {
        if (utterance.status.type === "ended") return;
        utterance.status = { type: "ended", reason: "cancelled" };
        for (const subscriber of subscribers) subscriber();
      });
      const utterance: SpeechSynthesisAdapter.Utterance = {
        status: { type: "starting" },
        cancel,
        subscribe: (callback) => {
          subscribers.add(callback);
          return () => subscribers.delete(callback);
        },
      };
      utterances.push({
        text,
        cancel,
        emit: (status) => {
          utterance.status = status;
          for (const subscriber of subscribers) subscriber();
        },
        queueNotification: () => {
          const queued = [...subscribers];
          return () => {
            for (const subscriber of queued) subscriber();
          };
        },
      });
      return utterance;
    },
  };
  return { adapter, utterances };
};

const renderThreadWithProps = (props: Partial<ExternalThreadProps>) => {
  const captured: { aui?: ReturnType<typeof useAui> } = {};
  const Capture: FC = () => {
    captured.aui = useAui();
    return null;
  };
  const App: FC<{ props: Partial<ExternalThreadProps> }> = ({ props }) => {
    const aui = useAui({
      thread: ExternalThread({
        messages: MESSAGES,
        isRunning: false,
        ...props,
      }),
    });
    return (
      <AuiProvider value={aui}>
        <Capture />
      </AuiProvider>
    );
  };

  const view = render(<App props={props} />);
  const aui = () => captured.aui!;
  aui.rerender = (nextProps: Partial<ExternalThreadProps>) =>
    view.rerender(<App props={nextProps} />);
  aui.unmount = () => view.unmount();
  return aui;
};

describe("ExternalThread speech", () => {
  it("reports the speech capability based on adapter presence", () => {
    const withoutAdapter = renderThreadWithProps({});
    expect(withoutAdapter().thread.getState().capabilities.speech).toBe(false);

    const { adapter } = createFakeAdapter();
    const withAdapter = renderThreadWithProps({ speechAdapter: adapter });
    expect(withAdapter().thread.getState().capabilities.speech).toBe(true);
  });

  it("throws on speak when no adapter is configured", () => {
    const aui = renderThreadWithProps({});
    expect(() => aui().thread.message({ id: "a1" }).speak()).toThrow(
      "Speech adapter not configured",
    );
  });

  it("tracks utterance status in thread and message state", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });

    expect(utterances[0]!.text).toBe("hello there");
    await waitFor(() => {
      expect(aui().thread.getState().speech).toEqual({
        messageId: "a1",
        status: { type: "starting" },
      });
      expect(aui().thread.message({ id: "a1" }).getState().speech).toEqual({
        messageId: "a1",
        status: { type: "starting" },
      });
      expect(
        aui().thread.message({ id: "u1" }).getState().speech,
      ).toBeUndefined();
    });

    await act(async () => {
      utterances[0]!.emit({ type: "running" });
    });
    await waitFor(() => {
      expect(aui().thread.getState().speech).toEqual({
        messageId: "a1",
        status: { type: "running" },
      });
    });

    await act(async () => {
      utterances[0]!.emit({ type: "ended", reason: "finished" });
    });
    await waitFor(() => {
      expect(aui().thread.getState().speech).toBeUndefined();
      expect(
        aui().thread.message({ id: "a1" }).getState().speech,
      ).toBeUndefined();
    });
  });

  it("keeps the new utterance stoppable when a queued callback from the previous one arrives", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    const notifyPrevious = utterances[0]!.queueNotification();
    await act(async () => {
      aui().thread.message({ id: "u1" }).speak();
    });

    expect(utterances).toHaveLength(2);
    expect(utterances[0]!.cancel).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(aui().thread.getState().speech).toEqual({
        messageId: "u1",
        status: { type: "starting" },
      });
    });

    await act(async () => {
      notifyPrevious();
    });
    expect(aui().thread.getState().speech).toEqual({
      messageId: "u1",
      status: { type: "starting" },
    });

    await act(async () => {
      aui().thread.stopSpeaking();
    });
    expect(utterances[1]!.cancel).toHaveBeenCalledOnce();
    expect(aui().thread.getState().speech).toBeUndefined();
  });

  it("stopSpeaking cancels the utterance and clears state", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    await act(async () => {
      aui().thread.stopSpeaking();
    });

    expect(utterances[0]!.cancel).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(aui().thread.getState().speech).toBeUndefined();
    });
    expect(() => aui().thread.stopSpeaking()).toThrow(
      "No message is being spoken",
    );
  });

  it("clears speech state when the adapter's cancel throws", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    utterances[0]!.cancel.mockImplementationOnce(() => {
      throw new Error("cancel failed");
    });
    await act(async () => {
      expect(() => aui().thread.stopSpeaking()).toThrow("cancel failed");
    });

    await waitFor(() => {
      expect(aui().thread.getState().speech).toBeUndefined();
    });
    expect(() => aui().thread.stopSpeaking()).toThrow(
      "No message is being spoken",
    );

    await act(async () => {
      aui().thread.message({ id: "u1" }).speak();
    });
    expect(utterances[0]!.cancel).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(aui().thread.getState().speech).toEqual({
        messageId: "u1",
        status: { type: "starting" },
      });
    });
  });

  it("keeps a replacement started from inside the adapter's cancel", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    utterances[0]!.cancel.mockImplementationOnce(() => {
      aui().thread.message({ id: "u1" }).speak();
    });
    await act(async () => {
      aui().thread.stopSpeaking();
    });

    expect(utterances).toHaveLength(2);
    await waitFor(() => {
      expect(aui().thread.getState().speech).toEqual({
        messageId: "u1",
        status: { type: "starting" },
      });
    });
  });

  it("supersedes a speak started from inside the replaced utterance's cancel", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    utterances[0]!.cancel.mockImplementationOnce(() => {
      aui().thread.message({ id: "a1" }).speak();
    });
    await act(async () => {
      aui().thread.message({ id: "u1" }).speak();
    });

    expect(utterances.map((utterance) => utterance.text)).toEqual([
      "hello there",
      "hi",
    ]);
    await waitFor(() => {
      expect(aui().thread.getState().speech).toEqual({
        messageId: "u1",
        status: { type: "starting" },
      });
    });
    await act(async () => {
      aui().thread.stopSpeaking();
    });
    expect(utterances[1]!.cancel).toHaveBeenCalledOnce();
    expect(aui().thread.getState().speech).toBeUndefined();
  });

  it("cancels the outer utterance before starting reentrant speech", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });
    const speak = adapter.speak;
    const events: string[] = [];
    adapter.speak = (text) => {
      events.push(`speak ${text}`);
      const utterance = speak(text);
      if (text === "hello there") {
        const cancel = utterance.cancel;
        utterance.cancel = () => {
          events.push("cancel outer");
          cancel();
        };
        aui().thread.message({ id: "u1" }).speak();
      }
      return utterance;
    };

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });

    expect(events).toEqual(["speak hello there", "cancel outer", "speak hi"]);
    expect(aui().thread.getState().speech?.messageId).toBe("u1");
    await act(async () => {
      aui().thread.stopSpeaking();
    });
    expect(utterances[1]!.cancel).toHaveBeenCalledOnce();
  });

  it("lets a reentrant stop supersede pending speech", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });
    const speak = adapter.speak;
    adapter.speak = (text) => {
      const utterance = speak(text);
      if (text === "hello there") {
        aui().thread.message({ id: "u1" }).speak();
        aui().thread.stopSpeaking();
      }
      return utterance;
    };

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });

    expect(utterances).toHaveLength(1);
    expect(utterances[0]!.cancel).toHaveBeenCalledOnce();
    expect(aui().thread.getState().speech).toBeUndefined();
  });

  it("lets a message stop from inside a superseded utterance's cancel cancel the held speak", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });
    const speak = adapter.speak;
    adapter.speak = (text) => {
      const utterance = speak(text);
      if (text === "hello there") {
        const cancel = utterance.cancel;
        utterance.cancel = () => {
          cancel();
          aui().thread.message({ id: "u1" }).stopSpeaking();
        };
        aui().thread.message({ id: "u1" }).speak();
      }
      return utterance;
    };

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });

    expect(utterances).toHaveLength(1);
    expect(aui().thread.getState().speech).toBeUndefined();
  });

  it("lets a reentrant message stop target only the pending message", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });
    const speak = adapter.speak;
    const errors: unknown[] = [];
    adapter.speak = (text) => {
      const utterance = speak(text);
      if (text === "hello there") {
        aui().thread.message({ id: "u1" }).speak();
        try {
          aui().thread.message({ id: "a1" }).stopSpeaking();
        } catch (error) {
          errors.push(error);
        }
        aui().thread.message({ id: "u1" }).stopSpeaking();
      }
      return utterance;
    };

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });

    expect(errors.map((error) => (error as Error).message)).toEqual([
      "Message is not being spoken",
    ]);
    expect(utterances).toHaveLength(1);
    expect(utterances[0]!.cancel).toHaveBeenCalledOnce();
    expect(aui().thread.getState().speech).toBeUndefined();
  });

  it("message stopSpeaking throws unless that message is being spoken", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    expect(() => aui().thread.message({ id: "a1" }).stopSpeaking()).toThrow(
      "Message is not being spoken",
    );

    // speak and stopSpeaking in the same tick, before any re-render
    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
      expect(() => aui().thread.message({ id: "u1" }).stopSpeaking()).toThrow(
        "Message is not being spoken",
      );
      aui().thread.message({ id: "a1" }).stopSpeaking();
    });

    expect(utterances[0]!.cancel).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(aui().thread.getState().speech).toBeUndefined();
    });
  });

  it("cancels the utterance when the adapter is removed", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    await act(async () => {
      aui.rerender({});
    });

    expect(utterances[0]!.cancel).toHaveBeenCalledTimes(1);
    expect(aui().thread.getState().capabilities.speech).toBe(false);
    await waitFor(() => {
      expect(aui().thread.getState().speech).toBeUndefined();
    });

    await act(async () => {
      utterances[0]!.emit({ type: "running" });
    });
    expect(aui().thread.getState().speech).toBeUndefined();
  });

  it("keeps the utterance alive when the adapter identity changes", async () => {
    const first = createFakeAdapter();
    const second = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: first.adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    await act(async () => {
      aui.rerender({ speechAdapter: second.adapter });
    });

    expect(first.utterances[0]!.cancel).not.toHaveBeenCalled();
    expect(aui().thread.getState().speech).toEqual({
      messageId: "a1",
      status: { type: "starting" },
    });

    await act(async () => {
      aui().thread.message({ id: "u1" }).speak();
    });
    expect(first.utterances[0]!.cancel).toHaveBeenCalledTimes(1);
    expect(second.utterances[0]!.text).toBe("hi");
    await waitFor(() => {
      expect(aui().thread.getState().speech).toEqual({
        messageId: "u1",
        status: { type: "starting" },
      });
    });
  });

  it("cancels the utterance when subscribe throws", async () => {
    const cancel = vi.fn();
    const error = new Error("subscribe failed");
    const aui = renderThreadWithProps({
      speechAdapter: {
        speak: () => ({
          status: { type: "starting" },
          cancel,
          subscribe: () => {
            throw error;
          },
        }),
      },
    });

    await act(async () => {
      expect(() => aui().thread.message({ id: "a1" }).speak()).toThrow(error);
    });

    expect(cancel).toHaveBeenCalledOnce();
    expect(aui().thread.getState().speech).toBeUndefined();
    expect(() => aui().thread.stopSpeaking()).toThrow(
      "No message is being spoken",
    );
  });

  it("handles utterances that end synchronously on subscribe", async () => {
    const cancel = vi.fn();
    const adapter: SpeechSynthesisAdapter = {
      speak: () => ({
        status: { type: "ended", reason: "finished" },
        cancel,
        subscribe: (callback) => {
          callback();
          return () => {};
        },
      }),
    };
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });

    expect(aui().thread.getState().speech).toBeUndefined();
    expect(() => aui().thread.stopSpeaking()).toThrow(
      "No message is being spoken",
    );
  });

  it("cancels the utterance on unmount", async () => {
    const { adapter, utterances } = createFakeAdapter();
    const aui = renderThreadWithProps({ speechAdapter: adapter });

    await act(async () => {
      aui().thread.message({ id: "a1" }).speak();
    });
    await act(async () => {
      aui.unmount();
    });

    expect(utterances[0]!.cancel).toHaveBeenCalledTimes(1);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
});
