"use client";

import { useState } from "react";
import {
  DEFAULT_EFFORT_OPTIONS,
  getModelEfforts,
  resolveEffort,
  resolveModelEffort,
  useModelSelectorContext,
  useModelSelectorEfforts,
  type ModelOption,
} from "@/components/assistant-ui/utils/model-selection";
import {
  ModelSelectorContent,
  ModelSelectorEffort,
  ModelSelectorList,
  ModelSelectorRoot,
  ModelSelectorTrigger,
} from "@/components/assistant-ui/elements/model-selector";
import {
  field,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const MODELS: readonly ModelOption[] = [
  {
    id: "atlas-large",
    name: "Atlas Large",
    description: "Low, medium, and high effort",
    efforts: true,
  },
  {
    id: "atlas-reasoner",
    name: "Atlas Reasoner",
    description: "Its own four effort levels",
    efforts: [
      { id: "minimal", name: "Min" },
      { id: "low", name: "Low" },
      { id: "high", name: "High" },
      { id: "max", name: "Max" },
    ],
  },
  {
    id: "atlas-mini",
    name: "Atlas Mini",
    description: "No effort setting",
  },
  {
    id: "atlas-legacy",
    name: "Atlas Legacy",
    description: "Retired",
    disabled: true,
  },
];

function SelectionReadout({ stored }: { stored: string | undefined }) {
  const { value, selectedModel, open } = useModelSelectorContext();
  const { efforts, effort } = useModelSelectorEfforts();
  const levels = getModelEfforts(selectedModel);

  return (
    <dl
      className={cn(
        field,
        "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 rounded-xl p-3",
      )}
    >
      <dt className={cn(mono, "text-muted-foreground")}>value</dt>
      <dd className={cn(mono, "text-end")}>&quot;{value}&quot;</dd>
      <dt className={cn(mono, "text-muted-foreground")}>open</dt>
      <dd className={cn(mono, "text-end")}>{String(open)}</dd>
      <dt className={cn(mono, "text-muted-foreground")}>stored effort</dt>
      <dd className={cn(mono, "text-end")}>
        {stored === undefined ? "undefined" : `"${stored}"`}
      </dd>
      <dt className={cn(mono, "text-muted-foreground")}>
        getModelEfforts(model)
      </dt>
      <dd className={cn(mono, "text-end")}>
        {levels
          ? levels === DEFAULT_EFFORT_OPTIONS
            ? "DEFAULT_EFFORT_OPTIONS"
            : levels.map((level) => level.id).join(", ")
          : "undefined"}
      </dd>
      <dt className={cn(mono, "text-muted-foreground")}>
        resolveEffort(efforts, stored)
      </dt>
      <dd className={cn(mono, "text-end")}>
        {String(resolveEffort(efforts, stored) ?? "undefined")}
      </dd>
      <dt className={cn(mono, "text-muted-foreground")}>applied effort</dt>
      <dd className={cn(mono, "text-end")}>{effort ?? "undefined"}</dd>
    </dl>
  );
}

export function ElementsModelSelectionDemo() {
  const [value, setValue] = useState("atlas-large");
  const [stored, setStored] = useState<string | undefined>("high");

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <ModelSelectorRoot
        models={MODELS}
        value={value}
        onValueChange={setValue}
        defaultEffort="high"
        onEffortChange={setStored}
      >
        <div
          className={cn(
            paper,
            "flex items-center justify-between gap-3 rounded-[20px] px-4 py-3",
          )}
        >
          <span className="text-muted-foreground text-[13.5px]">Model</span>
          <ModelSelectorTrigger variant="ghost" size="sm" />
          <ModelSelectorContent align="end">
            <ModelSelectorList />
            <ModelSelectorEffort label="Effort" />
          </ModelSelectorContent>
        </div>
        <SelectionReadout stored={stored} />
      </ModelSelectorRoot>

      <div className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs">
          resolveModelEffort(models, id, &quot;{stored}&quot;) for each model
        </span>
        <ul className={cn(field, "flex flex-col gap-1 rounded-xl p-3")}>
          {MODELS.map((model) => (
            <li
              key={model.id}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="text-xs">{model.name}</span>
              <span className={mono}>
                {resolveModelEffort(MODELS, model.id, stored) ?? "undefined"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
