"use client";

import { SidebarToggle } from "./header";
import { PAGES, type PageKey } from "./overlays";
import { ImagesPage } from "./images-page";

/** A page shown in place of the chat: your images. */
export function Page({
  page,
  sidebarOpen,
  onToggleSidebar,
}: {
  page: PageKey;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  const label = PAGES.find((entry) => entry.key === page)?.label ?? "";
  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-1 px-3">
        {!sidebarOpen && (
          <SidebarToggle
            sidebarOpen={sidebarOpen}
            onToggleSidebar={onToggleSidebar}
          />
        )}
        <h1 className="text-muted-foreground min-w-0 truncate px-1 text-sm">
          {label}
        </h1>
      </header>
      <div
        key={page}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4"
      >
        <div className="mx-auto flex w-full max-w-2xl flex-col pt-4 pb-16">
          {page === "images" && <ImagesPage />}
        </div>
      </div>
    </>
  );
}
