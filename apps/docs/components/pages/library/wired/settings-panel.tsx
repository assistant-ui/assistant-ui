"use client";

import { useState } from "react";
import {
  SettingsPanel,
  type SettingToggle,
} from "@/components/assistant-ui/elements/settings-panel";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEPS = 10;
const MODELS = ["Opus", "Sonnet", "Haiku"] as const;

type Settings = {
  model: string;
  systemPrompt: string;
  temperature: number;
  toggles: readonly SettingToggle[];
};

const INITIAL: Settings = {
  model: "Sonnet",
  systemPrompt:
    "You are a careful engineering assistant. Prefer the repo's existing conventions over your own.",
  temperature: 0.7,
  toggles: [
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
  ],
};

/** A request that changes one setting, said in plain words. */
type Request = {
  prompt: string;
  apply: (settings: Settings) => Settings;
  reply: string;
};

const REQUESTS: readonly Request[] = [
  {
    prompt: "Be more creative",
    apply: (settings) => ({ ...settings, temperature: 1.2 }),
    reply: "Temperature is up to 1.2, so replies will vary more between tries.",
  },
  {
    prompt: "Use the fastest model",
    apply: (settings) => ({ ...settings, model: "Haiku" }),
    reply:
      "Switched to Haiku. It answers about three times faster than Sonnet.",
  },
  {
    prompt: "Remember things between threads",
    apply: (settings) => ({
      ...settings,
      toggles: settings.toggles.map((toggle) =>
        toggle.key === "memory" ? { ...toggle, on: true } : toggle,
      ),
    }),
    reply: "Memory is on. Facts you tell me here will carry into new threads.",
  },
];

const requestFor = (prompt: string): Request =>
  REQUESTS.find((request) => request.prompt === prompt) ?? {
    prompt,
    apply: (settings) => ({
      ...settings,
      systemPrompt: `${settings.systemPrompt} ${prompt}.`,
    }),
    reply: "Added that to the system prompt, so it applies to every reply.",
  };

const STATUS = {
  idle: ["Waiting", "The settings are as they were left."],
  running: ["Changing", "The setting moves to match what was asked for."],
  done: [
    "Changed",
    "The panel shows the new setting, and you can adjust it by hand.",
  ],
  stopped: ["Stopped", "The change was stopped and nothing moved."],
} as const;

/** Ask for a change in plain words and watch the settings panel make it. */
export function WiredSettingsPanel() {
  const [settings, setSettings] = useState(INITIAL);
  const [run, setRun] = useState<{
    id: number;
    request: Request;
    before: Settings;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(run !== null && !run.stopped, 100, run?.id, STEPS);
  const running = run !== null && !run.stopped && ticks < STEPS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const shown =
    run && running
      ? {
          ...run.before,
          temperature:
            run.before.temperature +
            ((settings.temperature - run.before.temperature) * ticks) / STEPS,
        }
      : settings;
  const edit = (patch: Partial<Settings>) =>
    setSettings((current) => ({ ...current, ...patch }));

  return (
    <WiredThread
      starters={REQUESTS.map((request) => request.prompt)}
      placeholder="Or describe how it should answer"
      hint="Ask for a change in plain words and the settings follow."
      prompt={run?.request.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const request = requestFor(prompt);
        setRun({
          id: (run?.id ?? 0) + 1,
          request,
          before: settings,
          stopped: false,
        });
        setSettings(request.apply(settings));
      }}
      onStop={() => {
        if (run) setSettings(run.before);
        setRun((current) => current && { ...current, stopped: true });
      }}
    >
      {run && (
        <>
          <SettingsPanel
            model={shown.model}
            models={MODELS}
            systemPrompt={shown.systemPrompt}
            temperature={shown.temperature}
            toggles={shown.toggles}
            {...(running
              ? {}
              : {
                  onModelChange: (model: string) => edit({ model }),
                  onSystemPromptChange: (systemPrompt: string) =>
                    edit({ systemPrompt }),
                  onTemperatureChange: (temperature: number) =>
                    edit({ temperature }),
                  onToggle: (key: string) =>
                    edit({
                      toggles: settings.toggles.map((toggle) =>
                        toggle.key === key
                          ? { ...toggle, on: !toggle.on }
                          : toggle,
                      ),
                    }),
                })}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.stopped
                ? "Stopped. The settings are as they were."
                : run.request.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
