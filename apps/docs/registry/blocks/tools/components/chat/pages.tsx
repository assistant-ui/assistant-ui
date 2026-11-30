"use client";

import { SidebarToggle } from "./header";
import type { PageKey } from "./overlays";
import { ToolsPage } from "./tools-page";

/** A page shown in place of the chat: the Tools page, which titles itself. */
export function Page({
  page,
  sidebarOpen,
  onToggleSidebar,
}: {
  page: PageKey;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-1 px-3">
        {!sidebarOpen && (
          <SidebarToggle
            sidebarOpen={sidebarOpen}
            onToggleSidebar={onToggleSidebar}
          />
        )}
      </header>
      <div
        key={page}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4"
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col pt-4 pb-16">
          {page === "tools" && <ToolsPage />}
        </div>
      </div>
    </>
  );
}
