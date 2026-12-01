"use client";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { ThreadListSidebar } from "@/components/assistant-ui/elements/threadlist-sidebar.aui.radix";
import { SidebarInset, SidebarProvider } from "@/components/ui/radix/sidebar";
import { SampleFrame } from "@/components/pages/docs/samples/sample-frame";

export function ThreadListSample() {
  return (
    <SampleFrame className="bg-muted/40 h-100 overflow-hidden md:h-150">
      <div className="relative h-full [&_[data-slot='sidebar-container']]:!absolute [&_[data-slot='sidebar-container']]:!h-full [&_[data-slot='sidebar-footer']]:p-0 [&_[data-slot='sidebar-header']]:p-0 [&_[data-slot='sidebar-menu']]:!my-0 [&_[data-slot='sidebar-menu']]:ps-0 [&_[data-slot='sidebar-menu-item']]:list-none [&_[data-slot='sidebar-wrapper']]:!min-h-full [&_a]:!no-underline">
        <SidebarProvider defaultOpen={true} className="h-full !min-h-full">
          <ThreadListSidebar />
          <SidebarInset className="!m-0 h-full">
            <Thread />
          </SidebarInset>
        </SidebarProvider>
      </div>
    </SampleFrame>
  );
}
