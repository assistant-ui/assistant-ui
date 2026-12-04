import type { ToolCallText } from "../model-context/tool-call-text";
import { isMcpAppUri } from "../types/message";

type ToolUI<TRender> = {
  readonly render: TRender;
  readonly renderText?: ToolCallText<any, any, unknown> | undefined;
};

type ToolRenderState<TRender> = {
  readonly toolUIs: Readonly<
    Record<string, readonly ToolUI<TRender>[] | undefined>
  >;
  readonly mcpApp?: { readonly render: TRender } | undefined;
};

type ToolCallLike = {
  readonly toolName: string;
  readonly mcp?:
    | { readonly app?: { readonly resourceUri?: string | undefined } }
    | undefined;
};

export const resolveToolUI = <TRender>(
  toolsState: ToolRenderState<TRender> | undefined,
  part: ToolCallLike,
  byName?: TRender,
): ToolUI<TRender> | null => {
  const named = toolsState?.toolUIs[part.toolName]?.[0];
  if (named?.render) return named;
  if (byName) return { render: byName };
  if (toolsState?.mcpApp && isMcpAppUri(part.mcp?.app?.resourceUri)) {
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
