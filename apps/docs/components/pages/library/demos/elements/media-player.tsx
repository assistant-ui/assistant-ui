"use client";

import {
  AudioPlayer,
  VideoPlayer,
} from "@/components/assistant-ui/elements/media-player";

type Look = { variant?: "audio" | "video" };

export function MediaPlayerLive({ variant = "audio" }: Look) {
  if (variant === "video") {
    return (
      <VideoPlayer
        src="/media/c-major-arpeggio.mp4"
        title="C major arpeggio, waveform"
        durationMs={5000}
        className="max-w-sm"
      />
    );
  }
  return (
    <AudioPlayer
      src="/media/c-major-arpeggio.mp3"
      title="C major arpeggio"
      durationMs={5000}
    />
  );
}

export function MediaPlayerCantPlay({ variant = "audio" }: Look) {
  if (variant === "video") {
    return (
      <VideoPlayer
        src="/media/standup-recording-2026-09-26.mp4"
        title="Standup recording"
        durationMs={912_000}
        className="max-w-sm"
      />
    );
  }
  return (
    <AudioPlayer
      src="/media/standup-recording-2026-09-26.mp3"
      title="Standup recording"
      durationMs={912_000}
    />
  );
}

export function MediaPlayerLongTitle({ variant = "audio" }: Look) {
  const title =
    "C major arpeggio, generated at 120 bpm with a soft piano voice and a short tail";
  if (variant === "video") {
    return (
      <VideoPlayer
        src="/media/c-major-arpeggio.mp4"
        title={title}
        durationMs={5000}
        className="max-w-sm"
      />
    );
  }
  return (
    <AudioPlayer
      src="/media/c-major-arpeggio.mp3"
      title={title}
      durationMs={5000}
    />
  );
}

export function MediaPlayerPortraitVideo() {
  return (
    <VideoPlayer
      src="/media/c-major-arpeggio.mp4"
      title="C major arpeggio, waveform"
      ratio="9:16"
      durationMs={5000}
      className="max-w-[200px]"
    />
  );
}

export function MediaPlayerNoTitle() {
  return <VideoPlayer src="/media/c-major-arpeggio.mp4" className="max-w-sm" />;
}
