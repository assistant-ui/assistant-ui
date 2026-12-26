import {
  lastAssistantMessageIsCompleteWithToolCalls,
  type UIMessage,
} from "ai";
import { z } from "zod";

const MAX_CHARS = 100_000;
const MAX_MESSAGES = 60;

const id = z.string().max(100);
const textPart = z.object({
  type: z.literal("text"),
  text: z.string(),
  state: z.enum(["streaming", "done"]).optional(),
});
const userTextPart = textPart.extend({ text: z.string().regex(/\S/) });

const toolPart = z.object({
  type: z.enum(["tool-set_form_field", "tool-submit_form", "tool-reset_form"]),
  toolCallId: z.string().regex(/^[\w-]{1,100}$/),
  // A failed call keeps its arguments as sent, which may be no object.
  input: z.record(z.string(), z.unknown()).catch({}),
});

const assistantPart = z.union([
  textPart,
  z.object({ type: z.literal("step-start") }),
  toolPart.extend({ state: z.enum(["input-streaming", "input-available"]) }),
  toolPart.extend({
    state: z.literal("output-available"),
    output: z.json(),
  }),
  toolPart.extend({ state: z.literal("output-error"), errorText: z.string() }),
]);

const field = z.string().default("");
const formState = z.object({
  firstName: field,
  lastName: field,
  email: field,
  cityAndCountry: field,
  projectIdea: field,
  proficientTechnologies: field,
});

export type FormState = z.infer<typeof formState>;

const chatRequest = z.object({
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({
          id,
          role: z.literal("user"),
          parts: z.array(userTextPart).min(1),
        }),
        z.object({
          id,
          role: z.literal("assistant"),
          // The page sends the whole history each time, so a part the model
          // doesn't need (its reasoning, a call to a tool that doesn't exist)
          // is dropped: refusing it would end the conversation.
          parts: z.array(z.unknown()).transform((parts) =>
            parts.flatMap((part) => {
              const parsed = assistantPart.safeParse(part);
              return parsed.success ? [parsed.data] : [];
            }),
          ),
        }),
      ]),
    )
    .min(1)
    .max(MAX_MESSAGES),
  system: z.string().default(""),
});

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** Takes only what this page sends, and returns `null` for any other request. */
export const parseChatRequest = (body: string) => {
  if (body.length > MAX_CHARS) return null;
  const parsed = chatRequest.safeParse(parseJson(body));
  if (!parsed.success) return null;

  const messages = parsed.data.messages as UIMessage[];
  if (
    messages[0]!.role !== "user" ||
    (messages.at(-1)!.role !== "user" &&
      !lastAssistantMessageIsCompleteWithToolCalls({ messages }))
  ) {
    return null;
  }

  // `useAssistantForm` puts the current values on one line of the client's
  // system text. The rest of that text is ignored.
  const values = /^Form State:\n([^\n]+)/m.exec(parsed.data.system)?.[1];
  const form = formState.safeParse(parseJson(values ?? "{}"));
  return form.success ? { messages, form: form.data } : null;
};
