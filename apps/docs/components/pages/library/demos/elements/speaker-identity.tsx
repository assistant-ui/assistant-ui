"use client";

import {
  SpeakerIdentity,
  type SpeakerTurn,
} from "@/components/assistant-ui/elements/speaker-identity";

const TURNS: readonly SpeakerTurn[] = [
  {
    id: "1",
    kind: "user",
    name: "You",
    text: "Find out why the converter drops turns.",
  },
  {
    id: "2",
    kind: "agent",
    name: "Maintainer",
    detail: "opus",
    text: "One worker reads the converter, one the tests.",
  },
  {
    id: "3",
    kind: "subagent",
    name: "reader",
    detail: "haiku",
    text: "convertMessages skips empty parts.",
  },
  {
    id: "4",
    kind: "tool",
    name: "read_file",
    detail: "42ms",
    text: "packages/core/src/convertMessages.ts",
  },
];

export function SpeakerIdentityDefault() {
  return <SpeakerIdentity turns={TURNS} />;
}

export function SpeakerIdentityTwoSpeakers() {
  return (
    <SpeakerIdentity
      turns={[
        {
          id: "1",
          kind: "user",
          name: "You",
          text: "Summarize the open issues tagged runtime.",
        },
        {
          id: "2",
          kind: "agent",
          name: "Assistant",
          text: "There are 14 open. Most are about remote thread list sync.",
        },
      ]}
    />
  );
}

export function SpeakerIdentityLongTurns() {
  return (
    <SpeakerIdentity
      turns={[
        {
          id: "1",
          kind: "agent",
          name: "Release coordinator",
          detail: "opus · 3 workers",
          text: "Three packages changed since the last release. I asked one worker to draft changesets and another to check the peer dependency ranges before publishing.",
        },
        {
          id: "2",
          kind: "subagent",
          name: "changeset-writer",
          detail: "sonnet",
          text: "Wrote patch changesets for @assistant-ui/react, @assistant-ui/react-ai-sdk, and @assistant-ui/react-markdown.",
        },
        {
          id: "3",
          kind: "tool",
          name: "bash",
          detail: "2.4s",
          text: "pnpm changeset status --since=origin/main --output=/tmp/changeset-status-2026-11-03.json",
        },
      ]}
    />
  );
}
