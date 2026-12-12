import type { ToolCallText } from "../model-context/tool-call-text";
import {
  isMcpAppUri,
  type McpAppMetadata,
  type ToolCallMessagePart,
} from "../types/message";

export type McpAppResolver = (
  part: Pick<ToolCallMessagePart, "toolCallId" | "toolName">,
) => { app: McpAppMetadata; result: unknown } | undefined;

type ToolUI<TRender> = {
  readonly render: TRender;
  readonly renderText?: ToolCallText<any, any, unknown> | undefined;
};

type ToolRenderState<TRender> = {
  readonly toolUIs: Readonly<
    Record<string, readonly ToolUI<TRender>[] | undefined>
  >;
  readonly mcpApp?:
    | {
        readonly render: TRender;
        readonly resolveApp?: McpAppResolver | undefined;
      }
    | undefined;
};

type ToolCallLike = {
  readonly toolName: string;
  readonly toolCallId?: string | undefined;
  readonly mcp?:
    | { readonly app?: { readonly resourceUri?: string | undefined } }
    | undefined;
};

export const resolveHostMcpApp = (
  part: ToolCallLike,
  resolveApp: McpAppResolver | undefined,
) => {
  if (
    !resolveApp ||
    part.toolCallId === undefined ||
    isMcpAppUri(part.mcp?.app?.resourceUri)
  ) {
    return undefined;
  }
  const resolved = resolveApp({
    toolCallId: part.toolCallId,
    toolName: part.toolName,
  });
  return typeof resolved?.app?.resourceUri === "string" &&
    isMcpAppUri(resolved.app.resourceUri)
    ? resolved
    : undefined;
};

export const isMcpAppToolCall = (
  part: ToolCallLike,
  resolveApp?: McpAppResolver,
): boolean =>
  isMcpAppUri(part.mcp?.app?.resourceUri) ||
  resolveHostMcpApp(part, resolveApp) !== undefined;

export const resolveToolUI = <TRender>(
  toolsState: ToolRenderState<TRender> | undefined,
  part: ToolCallLike,
  byName?: TRender,
): ToolUI<TRender> | null => {
  const named = toolsState?.toolUIs[part.toolName]?.[0];
  if (named?.render) return named;
  if (byName) return { render: byName };
  if (
    toolsState?.mcpApp &&
    isMcpAppToolCall(part, toolsState.mcpApp.resolveApp)
  ) {
    return { render: toolsState.mcpApp.render };
  }
  return null;
};

export const resolveToolRender = <TRender>(
  toolsState: ToolRenderState<TRender>,
  part: ToolCallLike,
  byName?: TRender | undefined,
): TRender | null => {
  return resolveToolUI(toolsState, part, byName)?.render ?? null;
};
