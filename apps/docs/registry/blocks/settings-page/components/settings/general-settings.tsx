"use client";

import { SettingsPanel } from "@/components/assistant-ui/elements/settings-panel";
import { findModel } from "@/registry/blocks/full-chat/lib/models";
import {
  updateSettings,
  useSettings,
  type Settings,
} from "@/registry/blocks/full-chat/lib/settings";
import { PageHeader } from "@/registry/blocks/full-chat/components/chat/page-header";

const TOGGLES: {
  key: keyof Settings & string;
  label: string;
  detail: string;
}[] = [
  {
    key: "memory",
    label: "Memory",
    detail: "Remember facts you share across chats",
  },
  {
    key: "followUps",
    label: "Follow-up suggestions",
    detail: "Offer next questions under replies",
  },
  {
    key: "timing",
    label: "Reply timing",
    detail: "Show speed and time under each reply",
  },
];

/** The system prompt, temperature and the chat's on/off settings, kept in the shared settings store. */
export function GeneralSettings() {
  const current = useSettings();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Settings"
        description="How the assistant answers: its instructions, how freely it writes, and what it shows."
      />
      <SettingsPanel
        className="max-w-none [&>div:first-child]:hidden"
        model={findModel(current.model, current.models).name}
        models={current.models.map((entry) => entry.name)}
        systemPrompt={current.systemPrompt}
        temperature={current.temperature}
        toggles={TOGGLES.map((toggle) => ({
          ...toggle,
          on: Boolean(current[toggle.key]),
        }))}
        onSystemPromptChange={(systemPrompt) =>
          updateSettings({ systemPrompt })
        }
        onTemperatureChange={(temperature) => updateSettings({ temperature })}
        onToggle={(key) => {
          const toggle = TOGGLES.find((entry) => entry.key === key);
          if (toggle) updateSettings({ [toggle.key]: !current[toggle.key] });
        }}
      />
    </div>
  );
}
