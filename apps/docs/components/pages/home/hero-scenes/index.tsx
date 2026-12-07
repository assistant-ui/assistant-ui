"use client";

import dynamic from "@/lib/dynamic";
import type { ComponentType } from "react";
import { guardLazy } from "@/lib/lazy-component";

const ChatScene = guardLazy(
  dynamic(() => import("./chat").then((m) => m.ChatScene)),
);
const ApprovalScene = guardLazy(
  dynamic(() => import("./approval").then((m) => m.ApprovalScene)),
);
const DataScene = guardLazy(
  dynamic(() => import("./data").then((m) => m.DataScene)),
);
const McpScene = guardLazy(
  dynamic(() => import("./mcp").then((m) => m.McpScene)),
);
const ImagesScene = guardLazy(
  dynamic(() => import("./images").then((m) => m.ImagesScene)),
);

export type Scene = {
  id: string;
  label: string;
  Component: ComponentType;
};

export const SCENES: Scene[] = [
  { id: "chat", label: "Chat", Component: ChatScene },
  { id: "approval", label: "Approval", Component: ApprovalScene },
  { id: "data", label: "Data", Component: DataScene },
  { id: "mcp", label: "MCP", Component: McpScene },
  { id: "images", label: "Images", Component: ImagesScene },
];
