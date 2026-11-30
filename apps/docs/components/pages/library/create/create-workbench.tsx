"use client";

import { Button } from "@/components/ui/button";
import { CreateCodeDialog } from "./create-code-dialog";
import { CreatePanel } from "./create-panel";
import { CreatePreview, previewPanel } from "./create-preview";
import { useCreateState } from "./create-state";
import type { CreateComponentGroup, CreateTemplate } from "./create-types";

const workbenchLayout =
  "grid min-w-0 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start";

const railLayout = "min-w-0 lg:sticky lg:top-16";

export function CreateWorkbenchFallback() {
  return (
    <div aria-hidden className={workbenchLayout}>
      <div
        className={`${railLayout} h-[21.875rem] sm:h-[18.75rem] lg:h-[34.375rem]`}
      />
      <div className={previewPanel} />
    </div>
  );
}

export function CreateWorkbench({
  templates,
  components,
}: {
  templates: readonly CreateTemplate[];
  components: readonly CreateComponentGroup[];
}) {
  const { state, setTemplate, setConfig, setAdd, shuffle, reset } =
    useCreateState({ templates, components });

  return (
    <div className={workbenchLayout}>
      <div className={railLayout}>
        <CreatePanel
          templates={templates}
          components={components}
          state={state}
          onTemplateChange={setTemplate}
          onConfigChange={setConfig}
          onAddChange={setAdd}
          onShuffle={shuffle}
          onReset={reset}
          footer={
            <CreateCodeDialog
              template={state.template}
              templates={templates}
              config={state.config}
              add={state.add}
              trigger={<Button className="w-full">Get code</Button>}
            />
          }
        />
      </div>
      <CreatePreview config={state.config} />
    </div>
  );
}
