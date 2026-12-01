import type { ReactNode } from "react";
import { ApprovalScene } from "./approval";
import { ChatScene } from "./chat";
import { DataScene } from "./data";
import { ImagesScene } from "./images";
import { McpScene } from "./mcp";

export type Scene = {
  id: string;
  label: string;
  render: () => ReactNode;
};

export const SCENES: Scene[] = [
  { id: "chat", label: "Chat", render: () => <ChatScene /> },
  { id: "approval", label: "Approval", render: () => <ApprovalScene /> },
  { id: "data", label: "Data", render: () => <DataScene /> },
  { id: "mcp", label: "MCP", render: () => <McpScene /> },
  { id: "images", label: "Images", render: () => <ImagesScene /> },
];
