"use client";

import {
  AudioPlayer,
  VideoPlayer,
} from "@/components/assistant-ui/elements/media-player";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "error",
    label: "Can't play",
    note: "The source failed to load, so playback and seeking are disabled.",
    Component: ({ variant }) =>
      variant === "video" ? (
        <VideoPlayer
          src="/media/standup-recording-2026-09-26.mp4"
          title="Standup recording"
          durationMs={912_000}
          className="max-w-sm"
        />
      ) : (
        <AudioPlayer
          src="/media/standup-recording-2026-09-26.mp3"
          title="Standup recording"
          durationMs={912_000}
        />
      ),
  },
];
