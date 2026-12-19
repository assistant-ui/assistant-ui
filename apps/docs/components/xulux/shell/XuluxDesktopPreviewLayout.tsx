"use client";

import type { ReactNode } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";

export type XuluxDesktopPreviewLayoutProps = {
  chat: ReactNode;
  canvas: ReactNode;
};

export function XuluxDesktopPreviewLayout({
  chat,
  canvas,
}: XuluxDesktopPreviewLayoutProps) {
  return (
    <Group orientation="horizontal" className="min-h-0 flex-1 overflow-hidden">
      <Panel
        defaultSize="30%"
        minSize="20%"
        maxSize="55%"
        className="flex h-full flex-col overflow-hidden border-r"
      >
        {chat}
      </Panel>
      <Separator className="bg-border hover:bg-primary/30 w-1 cursor-col-resize transition-colors" />
      <Panel className="h-full overflow-hidden">{canvas}</Panel>
    </Group>
  );
}
