"use client";

import { useEffect, useState } from "react";
import {
  VoiceConversation,
  type VoiceMode,
  type VoiceTurn,
} from "@/components/assistant-ui/elements/voice-conversation";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const MODES: readonly VoiceMode[] = [
  "connecting",
  "listening",
  "thinking",
  "speaking",
  "listening",
];

const TRANSCRIPT: readonly VoiceTurn[] = [
  { id: "u1", role: "user", text: "What broke in the last deploy?" },
  {
    id: "a1",
    role: "assistant",
    text: "The converter dropped empty parts. I pushed a guard.",
  },
];

const PHASES = [1200, 2600, 1600, 3200, 0] as const;
const VISIBLE = [0, 0, 1, 1, 2] as const;

const CONTROLS = { onToggleMute: noop, onEnd: noop };

export function VoiceConversationLive() {
  const { phase, running } = useStoryPhases(PHASES);
  const mode = MODES[Math.min(phase, MODES.length - 1)]!;
  const [amplitude, setAmplitude] = useState(0.2);
  const [muted, setMuted] = useState(false);
  const oscillating = running && (mode === "listening" || mode === "speaking");
  const [syncedOscillating, setSyncedOscillating] = useState(oscillating);
  const displayAmplitude = oscillating ? amplitude : 0.15;

  if (syncedOscillating !== oscillating) {
    setSyncedOscillating(oscillating);
    if (oscillating) setAmplitude(0.15);
  }

  useEffect(() => {
    if (!oscillating) return;
    let tick = 0;
    const id = setInterval(() => {
      tick += 1;
      setAmplitude(0.35 + Math.abs(Math.sin(tick * 0.7)) * 0.6);
    }, 110);
    return () => clearInterval(id);
  }, [oscillating]);

  return (
    <VoiceConversation
      mode={mode}
      amplitude={displayAmplitude}
      transcript={TRANSCRIPT.slice(0, VISIBLE[Math.min(phase, 4)])}
      muted={muted}
      onToggleMute={() => setMuted((current) => !current)}
      onEnd={() => setMuted(false)}
    />
  );
}

export function VoiceConversationConnecting() {
  return (
    <VoiceConversation
      {...CONTROLS}
      mode="connecting"
      amplitude={0}
      transcript={[]}
    />
  );
}

export function VoiceConversationListening() {
  return (
    <VoiceConversation
      {...CONTROLS}
      mode="listening"
      amplitude={0.7}
      transcript={TRANSCRIPT.slice(0, 1)}
    />
  );
}

export function VoiceConversationThinking() {
  return (
    <VoiceConversation
      {...CONTROLS}
      mode="thinking"
      amplitude={0.15}
      transcript={TRANSCRIPT.slice(0, 1)}
    />
  );
}

export function VoiceConversationSpeaking() {
  return (
    <VoiceConversation
      {...CONTROLS}
      onInterrupt={noop}
      mode="speaking"
      amplitude={0.6}
      transcript={TRANSCRIPT}
    />
  );
}

export function VoiceConversationMuted() {
  return (
    <VoiceConversation
      {...CONTROLS}
      muted
      mode="listening"
      amplitude={0}
      transcript={TRANSCRIPT}
    />
  );
}

export function VoiceConversationNoControls() {
  return (
    <VoiceConversation
      mode="listening"
      amplitude={0.3}
      transcript={TRANSCRIPT}
    />
  );
}

export function VoiceConversationLongTranscript() {
  return (
    <VoiceConversation
      {...CONTROLS}
      mode="listening"
      amplitude={0.4}
      transcript={[
        ...TRANSCRIPT,
        {
          id: "u2",
          role: "user",
          text: "Okay, and did that guard also cover the tool result parts, or only the text ones? I saw a blank bubble in staging this morning.",
        },
        {
          id: "a2",
          role: "assistant",
          text: "Only text parts. Tool results with no output still reach the renderer. I can extend the guard to skip them and add a test for the staging case.",
        },
      ]}
    />
  );
}
