import { isRecord } from "@assistant-ui/core/internal";
import { getAdkInvocationId, normalizeAdkEvent } from "./AdkEventAccumulator";
import { ADK_MESSAGE_ID_METADATA_KEY } from "./messageIdMetadataKey";
import { parseAdkEventValue } from "./parseAdkEvent";

export const ADK_REWOUND_HEADER = "x-assistant-ui-adk-rewound";

export function readInvocationInput(session: unknown, invocationId: string) {
  const raw: unknown =
    isRecord(session) && Array.isArray(session.events)
      ? session.events.find(
          (event: unknown) =>
            isRecord(event) &&
            event.author === "user" &&
            getAdkInvocationId(event) === invocationId &&
            event.content,
        )
      : undefined;
  const input =
    raw === undefined
      ? undefined
      : normalizeAdkEvent(
          parseAdkEventValue(raw, "Invalid ADK invocation input"),
        );
  if (!input?.content?.parts?.length) {
    throw new Error(
      "The rewound ADK session is missing the invocation's user input.",
    );
  }
  const storedId = input.customMetadata?.[ADK_MESSAGE_ID_METADATA_KEY];
  const messageId =
    typeof storedId === "string" && storedId ? storedId : input.id;
  return { parts: input.content.parts, messageId };
}
