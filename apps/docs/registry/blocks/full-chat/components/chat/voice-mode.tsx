"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { useEffect, useRef, useState } from "react";
import {
  VoiceConversation,
  type VoiceMode as Mode,
  type VoiceTurn,
} from "@/components/assistant-ui/elements/voice-conversation";

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((event: {
        results: ArrayLike<
          ArrayLike<{ transcript: string }> & { isFinal: boolean }
        >;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function createRecognition(): Recognition | null {
  const scope = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  const Constructor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  return Constructor ? new Constructor() : null;
}

const textOf = (content: readonly { type: string; text?: string }[]) =>
  content
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join(" ")
    .replace(/[`*#•]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * A spoken conversation: the browser listens, sends what it heard, then reads
 * the reply aloud and listens again.
 */
export function VoiceMode({ onEnd }: { onEnd: () => void }) {
  const aui = useAui();
  const [mode, setMode] = useState<Mode>("connecting");
  const [muted, setMuted] = useState(false);
  const [heard, setHeard] = useState("");
  const [amplitude, setAmplitude] = useState(0);
  const recognition = useRef<Recognition | null>(null);
  const count = useAuiState((s) => s.thread.messages.length);
  const running = useAuiState((s) => s.thread.isRunning);
  const transcriptKey = useAuiState((s) =>
    s.thread.messages
      .map(
        (message) =>
          `${message.id}\t${message.role}\t${textOf(message.content)}`,
      )
      .join("\n"),
  );
  const [startIndex] = useState(count);

  const turns: VoiceTurn[] = transcriptKey
    ? transcriptKey
        .split("\n")
        .slice(startIndex)
        .flatMap((line) => {
          const [id = "", role = "", text = ""] = line.split("\t");
          return text && (role === "user" || role === "assistant")
            ? [{ id, role, text }]
            : [];
        })
    : [];
  if (heard) turns.push({ id: "heard", role: "user", text: heard });

  const listen = () => {
    const next = recognition.current;
    if (!next) return;
    setMode("listening");
    try {
      next.start();
    } catch {
      // Already listening.
    }
  };

  useEffect(() => {
    const instance = createRecognition();
    recognition.current = instance;
    if (!instance) return;
    instance.lang = navigator.language || "en-US";
    instance.interimResults = true;
    instance.continuous = false;
    instance.onresult = (event) => {
      const results = Array.from(event.results);
      const text = results
        .map((result) => result[0]?.transcript ?? "")
        .join("");
      setHeard(text);
      if (results.at(-1)?.isFinal && text.trim()) {
        setHeard("");
        setMode("thinking");
        aui.thread().append(text.trim());
      }
    };
    instance.onerror = () =>
      setMode((current) => (current === "listening" ? "listening" : current));
    const timer = setTimeout(listen, 700);
    return () => {
      clearTimeout(timer);
      instance.onresult = null;
      instance.onend = null;
      instance.abort();
      window.speechSynthesis?.cancel();
    };
    // Sets up once for the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When a reply finishes, read it aloud, then listen again.
  const lastReply = useAuiState((s) => {
    const last = s.thread.messages.at(-1);
    return last?.role === "assistant"
      ? `${last.id}\t${textOf(last.content)}`
      : "";
  });
  const spokenId = useRef("");
  useEffect(() => {
    if (running || !lastReply || mode !== "thinking") return;
    const [id = "", text = ""] = lastReply.split("\t");
    if (spokenId.current === id) return;
    spokenId.current = id;
    setMode("speaking");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => (muted ? setMode("listening") : listen());
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    // listen and muted are read when speech ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, lastReply, mode]);

  // The orb moves with the voice: a soft pulse while listening or speaking.
  useEffect(() => {
    if (mode === "connecting" || mode === "thinking" || muted) {
      // The orb rests while nothing is heard or said.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAmplitude(0.1);
      return;
    }
    let frame = 0;
    const tick = (time: number) => {
      const base = mode === "speaking" ? 0.55 : heard ? 0.45 : 0.2;
      setAmplitude(base + Math.abs(Math.sin(time / 180)) * 0.3);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, muted, heard]);

  return (
    <VoiceConversation
      className="max-w-none"
      mode={mode}
      amplitude={amplitude}
      transcript={turns}
      muted={muted}
      onToggleMute={() => {
        setMuted((current) => {
          if (!current) recognition.current?.abort();
          else if (mode === "listening") listen();
          return !current;
        });
      }}
      onInterrupt={() => {
        window.speechSynthesis.cancel();
        if (running) aui.thread().cancelRun();
        listen();
      }}
      onEnd={onEnd}
    />
  );
}
