import type { UIMessage } from "ai";
import type {
  CallNode,
  CallState,
  MessageNode,
  PartNode,
  ResultNode,
} from "./nodes.ts";

type UIPart = UIMessage["parts"][number];
type Loose = Record<string, unknown>;

const parseInput = (text: string, streaming: boolean): unknown => {
  if (text === "") return undefined;
  try {
    return JSON.parse(text);
  } catch (error) {
    if (streaming) return undefined;
    throw error;
  }
};

const optional = <T extends Loose>(
  fields: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } => {
  const out: Loose = {};
  for (const key in fields)
    if (fields[key] !== undefined) out[key] = fields[key];
  return out as { [K in keyof T]?: Exclude<T[K], undefined> };
};

/** A UIMessage part as a tree node; parts the tree has no node for (custom content, steering messages) are left out. */
export function fromUIPart(part: UIPart): PartNode | undefined {
  const p = part as Loose & UIPart;
  switch (part.type) {
    case "text":
    case "reasoning":
      return {
        type: part.type,
        value: part.text,
        ...optional({
          id: p["id"] as string | undefined,
          state: part.state,
          providerMetadata: part.providerMetadata,
        }),
      } as PartNode;
    case "step-start":
      return { type: "step" };
    case "source-url":
      return {
        type: "source",
        sourceType: "url",
        id: part.sourceId,
        url: part.url,
        ...optional({
          title: part.title,
          providerMetadata: part.providerMetadata,
        }),
      };
    case "source-document":
      return {
        type: "source",
        sourceType: "document",
        id: part.sourceId,
        title: part.title,
        mediaType: part.mediaType,
        ...optional({
          filename: part.filename,
          providerMetadata: part.providerMetadata,
        }),
      };
    case "file":
    case "reasoning-file":
      return {
        type: "file",
        url: part.url,
        mediaType: part.mediaType,
        ...optional({
          filename: p["filename"] as string | undefined,
          providerMetadata: part.providerMetadata,
        }),
        ...(part.type === "reasoning-file" && { reasoning: true as const }),
      };
  }
  if (part.type.startsWith("data-")) {
    return {
      type: "data",
      name: part.type.slice(5),
      value: p["data"],
      ...optional({ id: p["id"] as string | undefined }),
    };
  }
  if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
    const tool =
      part.type === "dynamic-tool"
        ? (p["toolName"] as string)
        : part.type.slice(5);
    const state = p["state"] as CallState;
    const result: ResultNode | undefined =
      state === "output-available"
        ? {
            type: "result",
            value: p["output"],
            ...(p["preliminary"] === true && { preliminary: true as const }),
          }
        : state === "output-error"
          ? { type: "result", error: p["errorText"] as string }
          : undefined;
    const approval = p["approval"] as CallNode["approval"];
    return {
      type: "call",
      id: p["toolCallId"] as string,
      tool,
      input: p["input"] === undefined ? "" : JSON.stringify(p["input"]),
      state,
      ...(part.type === "dynamic-tool" && { dynamic: true as const }),
      ...(p["providerExecuted"] === true && {
        providerExecuted: true as const,
      }),
      ...optional({
        title: p["title"] as string | undefined,
        approval,
        providerMetadata: p["callProviderMetadata"],
      }),
      children: result ? [result] : [],
    };
  }
  return undefined;
}

/** A tree node as a UIMessage part. */
export function toUIPart(node: PartNode): UIPart {
  switch (node.type) {
    case "text":
    case "reasoning":
      return {
        type: node.type,
        text: node.value,
        ...optional({
          id: node.type === "reasoning" ? node.id : undefined,
          state: node.state,
          providerMetadata: node.providerMetadata,
        }),
      } as UIPart;
    case "step":
      return { type: "step-start" };
    case "source":
      return (
        node.sourceType === "url"
          ? {
              type: "source-url",
              sourceId: node.id,
              url: node.url,
              ...optional({
                title: node.title,
                providerMetadata: node.providerMetadata,
              }),
            }
          : {
              type: "source-document",
              sourceId: node.id,
              title: node.title,
              mediaType: node.mediaType,
              ...optional({
                filename: node.filename,
                providerMetadata: node.providerMetadata,
              }),
            }
      ) as UIPart;
    case "file":
      return {
        type: node.reasoning ? "reasoning-file" : "file",
        url: node.url,
        mediaType: node.mediaType,
        ...optional({
          filename: node.filename,
          providerMetadata: node.providerMetadata,
        }),
      } as UIPart;
    case "data":
      return {
        type: `data-${node.name}`,
        data: node.value,
        ...optional({ id: node.id }),
      } as UIPart;
    case "call": {
      const result = node.children[0];
      return {
        type: node.dynamic ? "dynamic-tool" : `tool-${node.tool}`,
        ...(node.dynamic && { toolName: node.tool }),
        toolCallId: node.id,
        state: node.state,
        input: parseInput(node.input, node.state === "input-streaming"),
        ...(node.providerExecuted && { providerExecuted: true }),
        ...optional({
          title: node.title,
          approval: node.approval,
          callProviderMetadata: node.providerMetadata,
        }),
        ...(result?.error !== undefined && { errorText: result.error }),
        ...(result !== undefined &&
          result.error === undefined && { output: result.value }),
        ...(result?.preliminary && { preliminary: true }),
      } as UIPart;
    }
  }
}

export function fromUIMessage(message: UIMessage): MessageNode {
  const children: PartNode[] = [];
  for (const part of message.parts) {
    const node = fromUIPart(part);
    if (node !== undefined) children.push(node);
  }
  return {
    type: "message",
    id: message.id,
    role: message.role,
    ...optional({ metadata: message.metadata }),
    children,
  };
}

export function toUIMessage(node: MessageNode): UIMessage {
  return {
    id: node.id,
    role: node.role,
    ...optional({ metadata: node.metadata }),
    parts: node.children.map(toUIPart),
  };
}

export const fromUIMessages = (messages: readonly UIMessage[]) =>
  messages.map(fromUIMessage);
export const toUIMessages = (nodes: readonly MessageNode[]) =>
  nodes.map(toUIMessage);
