"use client";

import { useState } from "react";
import {
  SettingsPanel,
  type SettingToggle,
} from "@/components/assistant-ui/elements/settings-panel";

const MODELS = ["Opus", "Sonnet", "Haiku"] as const;
const INITIAL: readonly SettingToggle[] = [
  {
    key: "tools",
    label: "Tool use",
    detail: "Let the model call your tools",
    on: true,
  },
  {
    key: "memory",
    label: "Memory",
    detail: "Remember facts between threads",
    on: false,
  },
];
export function SettingsPanelLive() {
  const [model, setModel] = useState("Sonnet");
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a careful engineering assistant. Prefer the repo's existing conventions over your own.",
  );
  const [temperature, setTemperature] = useState(0.7);
  const [toggles, setToggles] = useState(INITIAL);

  return (
    <SettingsPanel
      model={model}
      models={MODELS}
      systemPrompt={systemPrompt}
      temperature={temperature}
      toggles={toggles}
      onModelChange={setModel}
      onSystemPromptChange={setSystemPrompt}
      onTemperatureChange={setTemperature}
      onToggle={(key) =>
        setToggles((current) =>
          current.map((toggle) =>
            toggle.key === key ? { ...toggle, on: !toggle.on } : toggle,
          ),
        )
      }
    />
  );
}
const noop = () => {};
const TOGGLES: readonly SettingToggle[] = [
  {
    key: "tools",
    label: "Tool use",
    detail: "Let the model call your tools",
    on: true,
  },
  {
    key: "memory",
    label: "Memory",
    detail: "Remember facts between threads",
    on: false,
  },
];
const PROMPT =
  "You are a careful engineering assistant. Prefer the repo's existing conventions over your own.";
const handlers = {
  onModelChange: noop,
  onSystemPromptChange: noop,
  onTemperatureChange: noop,
  onToggle: noop,
};
export function SettingsPanelReadOnly() {
  return (
    <SettingsPanel
      model="Sonnet"
      models={MODELS}
      systemPrompt={PROMPT}
      temperature={0.7}
      toggles={TOGGLES}
    />
  );
}

export function SettingsPanelBlankPrompt() {
  return (
    <SettingsPanel
      model="Haiku"
      models={MODELS}
      systemPrompt=""
      temperature={0}
      toggles={TOGGLES.map((toggle) => ({ ...toggle, on: false }))}
      {...handlers}
    />
  );
}

export function SettingsPanelClamped() {
  return (
    <SettingsPanel
      model="Opus"
      models={MODELS}
      systemPrompt={PROMPT}
      temperature={3.4}
      toggles={TOGGLES}
      {...handlers}
    />
  );
}

export function SettingsPanelLongPrompt() {
  return (
    <SettingsPanel
      model="Sonnet"
      models={MODELS}
      systemPrompt="You are a careful engineering assistant working in the assistant-ui monorepo. Prefer the repo's existing conventions over your own. Run the package's tests before proposing a change, keep diffs small, and never touch generated files under dist or .next. When you are unsure which package owns a file, check the nearest package.json first."
      temperature={0.3}
      toggles={[
        ...TOGGLES,
        {
          key: "web",
          label: "Web search with citations from the public internet",
          detail:
            "Search the web when the docs do not cover a question, and cite every page used",
          on: true,
        },
      ]}
      {...handlers}
    />
  );
}
