"use client";

import {
  ModelSelectorContent,
  ModelSelectorEffort,
  ModelSelectorEmpty,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorRoot,
  ModelSelectorSearch,
  ModelSelectorTrigger,
  type ModelOption,
} from "@/components/assistant-ui/elements/model-selector.aui";
import {
  ClaudeLogo,
  GeminiLogo,
  OpenAILogo,
} from "@/components/assistant-ui/elements/logos";
import { SampleRuntimeProvider } from "@/components/pages/docs/samples/sample-runtime-provider";
import { defineStates } from "./types";

const noop = () => {};

const MODELS: ModelOption[] = [
  {
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    description: "1M context window",
    icon: <ClaudeLogo />,
    efforts: true,
  },
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    description: "1M context window",
    icon: <OpenAILogo />,
    efforts: true,
  },
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    description: "1M context window",
    icon: <GeminiLogo />,
  },
];

const LOCKED_MODELS: ModelOption[] = [
  MODELS[0]!,
  { ...MODELS[1]!, description: "Sign in to use", disabled: true },
  { ...MODELS[2]!, description: "Sign in to use", disabled: true },
];

/** Leaves room under the trigger for the open popover. */
function Stage({
  open,
  children,
}: {
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <SampleRuntimeProvider>
      <div
        className={
          open ? "flex h-80 w-72 items-start" : "flex w-72 justify-center"
        }
      >
        {children}
      </div>
    </SampleRuntimeProvider>
  );
}

export const states = defineStates([
  { key: "default", label: "Default" },
  {
    key: "open",
    label: "Open",
    note: "The list is open with the reasoning effort row for the selected model.",
    Component: () => (
      <Stage open>
        <ModelSelectorRoot
          models={MODELS}
          value="claude-opus-5-5"
          effort="high"
          onValueChange={noop}
          onEffortChange={noop}
          open
          onOpenChange={noop}
        >
          <ModelSelectorTrigger />
          <ModelSelectorContent initialFocus={false} />
        </ModelSelectorRoot>
      </Stage>
    ),
  },
  {
    key: "empty",
    label: "No selection",
    note: "Before a model is picked the trigger shows its placeholder.",
    Component: () => (
      <Stage>
        <ModelSelectorRoot models={MODELS} value="" onValueChange={noop}>
          <ModelSelectorTrigger />
          <ModelSelectorContent />
        </ModelSelectorRoot>
      </Stage>
    ),
  },
  {
    key: "disabled",
    label: "Locked models",
    note: "Models the user cannot pick yet stay listed but disabled.",
    Component: () => (
      <Stage open>
        <ModelSelectorRoot
          models={LOCKED_MODELS}
          value="claude-opus-5-5"
          onValueChange={noop}
          open
          onOpenChange={noop}
        >
          <ModelSelectorTrigger />
          <ModelSelectorContent initialFocus={false} />
        </ModelSelectorRoot>
      </Stage>
    ),
  },
  {
    key: "no-matches",
    label: "No matches",
    note: "A search that matches no model shows the empty message.",
    Component: () => (
      <Stage open>
        <ModelSelectorRoot
          models={MODELS}
          value="gpt-6-luna"
          onValueChange={noop}
          open
          onOpenChange={noop}
        >
          <ModelSelectorTrigger />
          <ModelSelectorContent initialFocus={false}>
            <ModelSelectorSearch value="llama" onValueChange={noop} />
            <ModelSelectorList>
              <ModelSelectorEmpty />
              {MODELS.map((model) => (
                <ModelSelectorItem key={model.id} model={model} />
              ))}
            </ModelSelectorList>
            <ModelSelectorEffort />
          </ModelSelectorContent>
        </ModelSelectorRoot>
      </Stage>
    ),
  },
]);
