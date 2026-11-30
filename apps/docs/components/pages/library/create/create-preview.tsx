"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MonitorIcon, RotateCwIcon, SmartphoneIcon } from "lucide-react";
import { AssistantRuntimeProvider, useLocalRuntime } from "@assistant-ui/react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { BuilderPreview } from "@/components/pages/playground/builder-preview";
import type { BuilderConfig } from "@/components/pages/playground/types";
import { useSpeechAdapters } from "@/runtimes/chat-runtime";
import { cn } from "@/lib/utils";
import { compactTabsList } from "./create-panel-pickers";
import {
  SAMPLE_CONVERSATION,
  SAMPLE_NEW_CHAT,
  sampleAttachments,
  sampleChatModel,
} from "./create-sample";

type Scene = "conversation" | "new";
type Width = "desktop" | "phone";

const SCENES: readonly { value: Scene; label: string }[] = [
  { value: "conversation", label: "Conversation" },
  { value: "new", label: "New chat" },
];

const WIDTHS = [
  { value: "desktop", label: "Desktop", icon: MonitorIcon },
  { value: "phone", label: "Phone", icon: SmartphoneIcon },
] as const;

const group =
  "border-foreground/10 flex h-8 items-center gap-1 rounded-md border p-[3px]";
const active = "bg-foreground/[0.06] text-foreground";
const control = "size-6 rounded-sm";

export const previewPanel =
  "border-foreground/10 bg-background relative flex h-[clamp(30rem,calc(100svh_-_13rem),50rem)] flex-col overflow-hidden rounded-xl border";

export function CreatePreview({ config }: { config: BuilderConfig }) {
  const [scene, setScene] = useState<Scene>("conversation");
  const [width, setWidth] = useState<Width>("desktop");
  const [run, setRun] = useState(0);

  return (
    <section aria-label="Preview" className={previewPanel}>
      <div className="border-foreground/10 flex h-12 shrink-0 items-center justify-between gap-2 border-b ps-2 pe-2">
        <Tabs
          value={scene}
          onValueChange={(value: Scene) => {
            setScene(value);
            setRun((count) => count + 1);
          }}
        >
          <TabsList aria-label="Scene" className={compactTabsList}>
            {SCENES.map((entry) => (
              <TabsTrigger key={entry.value} value={entry.value}>
                {entry.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className={group}>
          <div
            role="group"
            aria-label="Preview width"
            className="flex items-center gap-1"
          >
            {WIDTHS.map((entry) => (
              <TooltipIconButton
                key={entry.value}
                tooltip={entry.label}
                aria-pressed={width === entry.value}
                onClick={() => setWidth(entry.value)}
                className={cn(control, width === entry.value && active)}
              >
                <entry.icon />
              </TooltipIconButton>
            ))}
          </div>
          <div aria-hidden className="bg-foreground/10 mx-0.5 h-4 w-px" />
          <TooltipIconButton
            tooltip="Restart"
            onClick={() => setRun((value) => value + 1)}
            className={control}
          >
            <RotateCwIcon />
          </TooltipIconButton>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <div
          className={cn(
            "mx-auto h-full w-full",
            width === "phone" && "border-foreground/10 max-w-[390px] border-x",
          )}
        >
          <PreviewThread key={`${scene}-${run}`} scene={scene}>
            <BuilderPreview config={config} />
          </PreviewThread>
        </div>
      </div>
    </section>
  );
}

function PreviewThread({
  scene,
  children,
}: {
  scene: Scene;
  children: ReactNode;
}) {
  const speech = useSpeechAdapters();
  const runtime = useLocalRuntime(sampleChatModel, {
    initialMessages:
      scene === "conversation" ? SAMPLE_CONVERSATION : SAMPLE_NEW_CHAT,
    adapters: { ...speech, attachments: sampleAttachments },
  });
  const ref = useInertWhileMounting();

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div ref={ref} className="h-full">
        {children}
      </div>
    </AssistantRuntimeProvider>
  );
}

// The composer focuses itself in a passive effect on mount. Children's
// passive effects run before this parent's, so the subtree is inert while
// that focus call happens and focus stays where the reader left it.
function useInertWhileMounting() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.inert = true;
  }, []);
  useEffect(() => {
    if (ref.current) ref.current.inert = false;
  }, []);
  return ref;
}
