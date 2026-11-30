"use client";

import { SearchIcon } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { GenerationLoader } from "@/components/assistant-ui/elements/loading-state";
import { ModelPicker } from "@/components/assistant-ui/elements/model-picker";
import { ReasoningEffort } from "@/components/assistant-ui/elements/reasoning-effort";
import { field, mono } from "@/components/assistant-ui/elements/surfaces";
import { loadCatalog, useCatalog } from "../../lib/catalog";
import {
  capabilityLabels,
  contextLabel,
  EFFORTS,
  findModel,
  isEffort,
  priceLabel,
  type ChatModel,
} from "@/registry/blocks/full-chat/lib/models";
import {
  modelKey,
  resetModels,
  toggleModel,
  updateSettings,
  useSettings,
} from "@/registry/blocks/full-chat/lib/settings";
import { cn } from "@/lib/utils";
import { Select } from "@/registry/blocks/full-chat/components/chat/select";
import { quietButton } from "@/registry/blocks/full-chat/components/chat/ui";
import { PageHeader } from "@/registry/blocks/full-chat/components/chat/page-header";

/** How many matching models the list draws at once; search narrows the rest. */
const SHOWN = 60;

const toPickable = (model: ChatModel) => ({
  id: model.id,
  name: model.name,
  family: model.providerName,
  context: contextLabel(model),
  price: priceLabel(model),
  capabilities: capabilityLabels(model),
});

/** The models in use, how hard they think, and every model Modelpedia lists. */
export function ModelSettings({
  lastReasoning = 0,
}: {
  /** Reasoning tokens the latest reply spent. */
  lastReasoning?: number;
}) {
  const current = useSettings();
  const model = findModel(current.model, current.models);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Models"
        description="Choose which model answers and how hard it thinks, and turn on more from every model Modelpedia lists."
      />
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2">
          <Label count={current.models.length}>in use</Label>
          <ModelPicker
            className="max-w-none"
            models={current.models.map(toPickable)}
            selectedId={current.model}
            onSelect={(id) => updateSettings({ model: id })}
          />
        </section>
        {model.reasoning && (
          <ReasoningEffort
            className="max-w-none"
            levels={EFFORTS}
            selectedKey={current.effort}
            spent={lastReasoning}
            onSelect={(key) => {
              if (isEffort(key)) updateSettings({ effort: key });
            }}
          />
        )}
        <AllModels enabled={current.models} />
      </div>
    </div>
  );
}

function Label({ children, count }: { children: string; count?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1">
      <span className={cn(mono, "text-muted-foreground")}>{children}</span>
      {count !== undefined && (
        <span className={cn(mono, "text-muted-foreground tabular-nums")}>
          {count}
        </span>
      )}
    </div>
  );
}

function AllModels({ enabled }: { enabled: readonly ChatModel[] }) {
  const state = useCatalog();
  const [query, setQuery] = useState("");
  const [provider, setProvider] = useState("openai");
  const [onlyOn, setOnlyOn] = useState(false);
  const search = useDeferredValue(query.trim().toLowerCase());

  useEffect(loadCatalog, []);

  const on = useMemo(() => new Set(enabled.map(modelKey)), [enabled]);
  const catalog = state.status === "ready" ? state.catalog : null;
  const models = useMemo(() => catalog?.models ?? [], [catalog]);
  const matches = useMemo(
    () =>
      models.filter(
        (entry) =>
          (provider === "all" || entry.provider === provider) &&
          (!onlyOn || on.has(modelKey(entry))) &&
          (!search ||
            entry.name.toLowerCase().includes(search) ||
            entry.id.toLowerCase().includes(search) ||
            entry.providerName.toLowerCase().includes(search)),
      ),
    [models, provider, onlyOn, on, search],
  );

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className={cn(mono, "text-muted-foreground")}>all models</span>
        <button
          type="button"
          onClick={resetModels}
          className={cn(quietButton, "h-6 px-2.5")}
        >
          Reset to defaults
        </button>
      </div>

      {state.status === "error" ? (
        <div className="text-muted-foreground flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-[13px]">
          Couldn&apos;t reach Modelpedia.
          <button type="button" onClick={loadCatalog} className={quietButton}>
            Try again
          </button>
        </div>
      ) : !catalog ? (
        <Loading />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={cn(
                field,
                "flex min-w-48 flex-1 items-center gap-2 rounded-xl px-3 py-2",
              )}
            >
              <SearchIcon className="text-muted-foreground size-3.5 shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search models"
                aria-label="Search models"
                className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none"
              />
            </label>
            <Select
              label="Provider"
              value={provider}
              onValueChange={setProvider}
              options={[
                {
                  value: "all",
                  label: "All providers",
                  detail: String(models.length),
                },
                ...catalog.providers.map((entry) => ({
                  value: entry.id,
                  label: entry.name,
                  detail: String(entry.count),
                })),
              ]}
            />
            <button
              type="button"
              aria-pressed={onlyOn}
              onClick={() => setOnlyOn((value) => !value)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                onlyOn
                  ? field
                  : "text-muted-foreground hover:bg-foreground/[0.04]",
              )}
            >
              Only on
            </button>
          </div>

          <ul className="flex flex-col gap-0.5" aria-label="Models">
            {matches.slice(0, SHOWN).map((entry) => (
              <ModelRow
                key={modelKey(entry)}
                model={entry}
                on={on.has(modelKey(entry))}
                last={on.has(modelKey(entry)) && on.size === 1}
              />
            ))}
          </ul>
          <p className="text-muted-foreground px-1 text-xs">
            {matches.length === 0
              ? "No models match."
              : matches.length > SHOWN
                ? `Showing ${SHOWN} of ${matches.length.toLocaleString()}. Search to narrow the list.`
                : `${matches.length.toLocaleString()} ${matches.length === 1 ? "model" : "models"}.`}{" "}
            From{" "}
            <a
              href="https://modelpedia.dev"
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground/80 underline underline-offset-2"
            >
              modelpedia.dev
            </a>
            . A model runs with its provider&apos;s key, or through the AI
            Gateway; .env.example lists them.
          </p>
        </>
      )}
    </section>
  );
}

function ModelRow({
  model,
  on,
  last,
}: {
  model: ChatModel;
  on: boolean;
  /** The only model on, which cannot be turned off. */
  last: boolean;
}) {
  const details = [
    model.providerName,
    contextLabel(model),
    priceLabel(model),
    ...capabilityLabels(model),
  ].filter((entry) => entry !== "–");
  return (
    <li className="hover:bg-foreground/[0.03] flex items-center gap-3 rounded-xl px-3 py-2 transition-colors">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13.5px]">{model.name}</span>
        <span className={cn(mono, "text-muted-foreground truncate")}>
          {details.join(" · ")}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`Use ${model.name}`}
        disabled={last}
        title={last ? "At least one model stays on" : undefined}
        onClick={() => toggleModel(model)}
        className={cn(
          "focus-visible:ring-foreground/30 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 outline-none focus-visible:ring-1 disabled:opacity-50",
          on ? "bg-foreground/80" : "bg-foreground/15",
        )}
      >
        <span
          className={cn(
            "bg-background size-4 rounded-full transition-transform duration-200 motion-reduce:transition-none",
            on && "translate-x-4",
          )}
        />
      </button>
    </li>
  );
}

function Loading() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 120);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="flex justify-center py-8">
      <GenerationLoader label="Loading models from Modelpedia" tick={tick} />
    </div>
  );
}
