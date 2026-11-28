"use client";

import { useState } from "react";
import {
  ModelSelectorRoot,
  ModelSelectorTrigger,
  ModelSelectorContent,
  ModelSelectorSearch,
  ModelSelectorList,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorItem,
  ModelSelectorEffort,
  type ModelOption,
} from "@/registry/assistant-ui/elements/model-selector";
import Image from "next/image";
import { SampleFrame } from "@/registry/assistant-ui/examples/lib/sample-frame";
import { cn } from "@/lib/utils";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { Toggle } from "@base-ui/react/toggle";
import { RuntimeDemo } from "@/registry/assistant-ui/examples/lib/surface";

const compactNumber = new Intl.NumberFormat("en", { notation: "compact" });

const MODELS = [
  {
    id: "deepseek/deepseek-flash",
    name: "DeepSeek V4.1 Flash",
    provider: "DeepSeek",
    icon: "/icons/deepseek.svg",
    contextWindow: 1_000_000,
  },
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    provider: "OpenAI",
    icon: "/icons/openai.svg",
    contextWindow: 1_050_000,
    efforts: true,
  },
  {
    id: "anthropic/claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    provider: "Anthropic",
    icon: "/icons/anthropic.svg",
    contextWindow: 1_000_000,
  },
  {
    id: "zai/glm-5.3-flash",
    name: "GLM-5.3-Flash",
    provider: "Z.ai",
    icon: "/icons/zai.svg",
    contextWindow: 1_000_000,
  },
] as const;

const DEFAULT_MODEL_ID: string = MODELS[0].id;

const models: ModelOption[] = [];
const modelsByProvider = new Map<string, ModelOption[]>();
for (const entry of MODELS) {
  const model: ModelOption = {
    id: entry.id,
    name: entry.name,
    icon: (
      <Image
        src={entry.icon}
        alt={entry.name}
        width={14}
        height={14}
        className="size-3.5"
      />
    ),
    description: `${compactNumber.format(entry.contextWindow)} context window`,
    keywords: [entry.provider],
    ...("efforts" in entry ? { efforts: true } : undefined),
  };
  models.push(model);
  const group = modelsByProvider.get(entry.provider);
  if (group) {
    group.push(model);
  } else {
    modelsByProvider.set(entry.provider, [model]);
  }
}

function VariantRow({
  label,
  variant,
}: {
  label: string;
  variant?: "outline" | "ghost" | "muted";
}) {
  const [value, setValue] = useState<string>(DEFAULT_MODEL_ID);
  const [effort, setEffort] = useState<string>("medium");

  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-muted-foreground text-xs font-medium">{label}</span>
      <ModelSelectorRoot
        models={models}
        value={value}
        onValueChange={setValue}
        effort={effort}
        onEffortChange={setEffort}
      >
        <ModelSelectorTrigger variant={variant} />
        <ModelSelectorContent />
      </ModelSelectorRoot>
    </div>
  );
}

function ComposedRow() {
  const [value, setValue] = useState<string>(DEFAULT_MODEL_ID);
  const [effort, setEffort] = useState<string>("medium");
  const [providerFilter, setProviderFilter] = useState<ReadonlySet<string>>(
    new Set(),
  );

  // An empty filter means no filtering — all providers are shown.
  const visibleGroups = [...modelsByProvider].filter(
    ([provider]) => providerFilter.size === 0 || providerFilter.has(provider),
  );

  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-muted-foreground text-xs font-medium">
        With search, provider filters + groups
      </span>
      <ModelSelectorRoot
        models={models}
        value={value}
        onValueChange={setValue}
        effort={effort}
        onEffortChange={setEffort}
      >
        <ModelSelectorTrigger />
        <ModelSelectorContent>
          <ModelSelectorSearch />
          <ToggleGroup
            multiple
            value={[...providerFilter]}
            onValueChange={(next) => setProviderFilter(new Set(next))}
            aria-label="Filter by provider"
            className="flex flex-wrap gap-1 border-b px-3 py-2"
            onKeyDown={(e) => {
              // Keep cmdk's root handler from claiming Enter (the focused
              // chip toggles instead of selecting the highlighted model) and
              // Home/End (the roving focus group jumps chips, not the list).
              if (e.key === "Enter" || e.key === "Home" || e.key === "End") {
                e.stopPropagation();
              }
              // Vertical arrows hand focus back to the model list, matching
              // the packaged Thinking row.
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.currentTarget
                  .closest("[cmdk-root]")
                  ?.querySelector<HTMLInputElement>("[cmdk-input]")
                  ?.focus();
              }
            }}
          >
            {[...modelsByProvider.keys()].map((provider) => (
              <Toggle
                key={provider}
                value={provider}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-xs transition-colors",
                  "text-muted-foreground hover:text-foreground",
                  "data-pressed:bg-accent data-pressed:text-accent-foreground data-pressed:border-transparent",
                )}
              >
                {provider}
              </Toggle>
            ))}
          </ToggleGroup>
          <ModelSelectorList>
            <ModelSelectorEmpty />
            {visibleGroups.map(([provider, providerModels]) => (
              <ModelSelectorGroup key={provider} heading={provider}>
                {providerModels.map((model) => (
                  <ModelSelectorItem key={model.id} model={model} />
                ))}
              </ModelSelectorGroup>
            ))}
          </ModelSelectorList>
          <ModelSelectorEffort />
        </ModelSelectorContent>
      </ModelSelectorRoot>
    </div>
  );
}

export function ModelSelectorSample() {
  return (
    <SampleFrame className="flex h-auto flex-col items-center gap-8 p-8">
      <div className="flex flex-wrap items-start justify-center gap-x-10 gap-y-6">
        <VariantRow label="Outline (default)" variant="outline" />
        <VariantRow label="Ghost" variant="ghost" />
        <VariantRow label="Muted" variant="muted" />
      </div>
      <ComposedRow />
    </SampleFrame>
  );
}

export function AuiModelSelectorDemo() {
  return (
    <RuntimeDemo>
      <ModelSelectorSample />
    </RuntimeDemo>
  );
}
