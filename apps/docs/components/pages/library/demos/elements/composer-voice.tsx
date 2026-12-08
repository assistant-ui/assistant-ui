"use client";

import { useState } from "react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerBar,
  ComposerInput,
  ComposerSend,
  ComposerToolbar,
  ComposerVoice,
  ComposerVoiceButton,
} from "@/components/assistant-ui/elements/composer";
import { useElapsed, useStoryPhases } from "@/components/demo/hooks/use-demo";

const PHASES = [1400, 3600, 1600, 3000, 0] as const;
const TRANSCRIPT = "Add a regression test for draft restore";
export function ComposerVoiceLive() {
  const { phase, running, takeOver } = useStoryPhases(PHASES);
  const [value, setValue] = useState("");
  const elapsedTenths = useElapsed(running && phase === 1);
  const recording = running && phase === 1;
  const transcribing = running && phase === 2;
  const active = recording || transcribing;

  const [syncedPhase, setSyncedPhase] = useState(phase);

  if (syncedPhase !== phase) {
    setSyncedPhase(phase);
    if (phase >= 3) setValue(TRANSCRIPT);
  }

  return (
    <Composer>
      <ComposerBar>
        {active ? (
          <ComposerVoice
            recording={recording}
            seconds={Math.floor(elapsedTenths / 10)}
          />
        ) : (
          <ComposerInput
            value={value}
            placeholder="Ask anything"
            onChange={(event) => {
              takeOver();
              setValue(event.target.value);
            }}
            onSubmit={() => setValue("")}
          />
        )}
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={() => undefined} />
          </ComposerActions>
          <ComposerActions>
            <ComposerVoiceButton active={active} onClick={takeOver} />
            <ComposerSend
              streaming={false}
              idle={value.length === 0}
              onClick={() => setValue("")}
            />
          </ComposerActions>
        </ComposerToolbar>
      </ComposerBar>
    </Composer>
  );
}
const noop = () => {};
function Dictation({
  voice,
  seconds = 0,
  value = "",
}: {
  voice: "idle" | "recording" | "transcribing";
  seconds?: number;
  value?: string;
}) {
  const active = voice !== "idle";
  return (
    <Composer>
      <ComposerBar>
        {active ? (
          <ComposerVoice recording={voice === "recording"} seconds={seconds} />
        ) : (
          <ComposerInput
            value={value}
            placeholder="Ask anything"
            onChange={noop}
            onSubmit={noop}
          />
        )}
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={noop} />
          </ComposerActions>
          <ComposerActions>
            <ComposerVoiceButton active={active} onClick={noop} />
            <ComposerSend
              streaming={false}
              idle={value.length === 0}
              onClick={noop}
            />
          </ComposerActions>
        </ComposerToolbar>
      </ComposerBar>
    </Composer>
  );
}
export function ComposerVoiceRecording() {
  return <Dictation voice="recording" seconds={14} />;
}

export function ComposerVoiceTranscribing() {
  return <Dictation voice="transcribing" seconds={14} />;
}

export function ComposerVoiceTranscribed() {
  return (
    <Dictation voice="idle" value="Add a regression test for draft restore" />
  );
}
