"use client";

import { useEffect, type ReactNode } from "react";
import {
  AssistantRuntimeProvider,
  AuiProvider,
  unstable_Interactables,
  AuiConfig,
} from "@assistant-ui/react";
import { AttachmentErrorToast } from "./attachments";
import { useDocsCloud, useDocsChatRuntime } from "./chat-runtime";

const EMPTY_CONFIG = AuiConfig({});

export function InteractableRuntimeProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuiProvider extends={null} config={EMPTY_CONFIG}>
      <InteractableRuntimeProviderInner>
        {children}
      </InteractableRuntimeProviderInner>
    </AuiProvider>
  );
}

function InteractableRuntimeProviderInner({
  children,
}: {
  children: ReactNode;
}) {
  const { cloud, claims } = useDocsCloud();

  const runtime = useDocsChatRuntime({
    cloud,
    sendAutomatically: true,
  });

  const config = AuiConfig({
    unstable_interactables: unstable_Interactables(),
  });

  useEffect(() => {
    if (claims === 0) return;
    void runtime.threads.reload();
  }, [claims, runtime]);

  return (
    <AssistantRuntimeProvider config={config} runtime={runtime}>
      <AttachmentErrorToast />
      {children}
    </AssistantRuntimeProvider>
  );
}
