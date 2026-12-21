"use client";

import { Link } from "@farm.js/core/client";
import type { ReactNode } from "react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { AgentbaseLink } from "@/components/pages/home/agentbase-link";
import usageToolkit from "@/lib/usage-toolkit";
import { DocsRuntimeProvider } from "@/runtimes/docs";
import { useFullscreenOverlay } from "./fullscreen";
import { GenerativeUIInstructions, generativeUI } from "./generative-ui";
import { DemoShell, type DemoView } from "./shell";

// The demo counts conversations, so it adds the usage tool to its own toolkit.
const HOME_DEMO_TOOLKIT = { ...usageToolkit, ...generativeUI.toolkit };

export function HomeDemo(): ReactNode {
  const { expanded, toggle, overlayRef } = useFullscreenOverlay();
  // Entering fullscreen portals the shell into a new tree, so the surface the
  // visitor is on is held here rather than inside it.
  const [view, setView] = useState<DemoView>("thread");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const demo = (
    <DemoShell
      expanded={expanded}
      onToggleExpanded={toggle}
      view={view}
      onViewChange={setView}
      sidebarCollapsed={sidebarCollapsed}
      onSidebarCollapsedChange={setSidebarCollapsed}
    />
  );

  return (
    <section aria-label="Thread" className="flex flex-col gap-3">
      <div className="border-foreground/10 rounded-document h-[min(52rem,88svh)] overflow-hidden border">
        <DocsRuntimeProvider
          devtools={false}
          followUps
          countConversations
          toolkit={HOME_DEMO_TOOLKIT}
        >
          <GenerativeUIInstructions />
          {expanded
            ? createPortal(
                <div
                  ref={overlayRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Thread fullscreen"
                  tabIndex={-1}
                  className="bg-background fixed inset-0 z-50 overflow-hidden outline-none"
                >
                  {demo}
                </div>,
                document.body,
              )
            : demo}
        </DocsRuntimeProvider>
      </div>
      <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
        <AgentbaseLink />
        <Link
          href="/examples"
          className="text-muted-foreground hover:text-foreground text-[13px] transition-colors"
        >
          Explore other examples
        </Link>
      </div>
    </section>
  );
}
