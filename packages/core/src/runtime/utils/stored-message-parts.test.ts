import { describe, expect, it } from "vitest";
import {
  isStoredAuiV0RolePart,
  isStoredMessagePart,
  parseStoredAttachment,
  withoutInvalidOptionals,
} from "./stored-message-parts";

const file = { type: "file", data: "abc", mimeType: "text/plain" };
const image = { type: "image", image: "https://a.test/a.png" };
const urlSource = {
  type: "source",
  sourceType: "url",
  id: "u",
  url: "https://a.test",
};
const documentSource = {
  type: "source",
  sourceType: "document",
  id: "d",
  title: "D",
  mediaType: "application/pdf",
};

const toolCall = {
  type: "tool-call",
  toolCallId: "call",
  toolName: "search",
  args: {},
  argsText: "{}",
};
const approval = {
  id: "approval",
  prompt: "Deploy?",
  display: "questions",
  allowFreeform: false,
  dismissible: true,
  approved: true,
  reason: "ok",
  isAutomatic: false,
  options: [
    {
      id: "once",
      kind: "allow-once",
      label: "Once",
      description: "Just this time",
      grants: ["deploy:*"],
      confirm: { title: "Sure?", description: "It ships." },
    },
    { id: "custom", kind: "_edit", confirm: true },
  ],
  optionId: "once",
  text: "go",
  questions: [
    {
      id: "q",
      prompt: "Where?",
      header: "Target",
      options: [{ id: "staging", label: "Staging", description: "Safe" }],
      multiple: true,
      allowFreeform: true,
    },
    { id: "free", prompt: "Why?" },
  ],
  answers: { q: { optionIds: ["staging"], text: "and prod" }, free: {} },
  resolution: "expired",
};

describe("stored part guards", () => {
  it.each([
    ["a file", file],
    [
      "a file with a filename and a url source type",
      { ...file, filename: "a", sourceType: "url" },
    ],
    ["an image with a filename", { ...image, filename: "a.png" }],
    [
      "a file with a null filename and source type",
      { ...file, filename: null, sourceType: null },
    ],
    ["a file whose filename is not a string", { ...file, filename: 3 }],
    ["a file with an unknown source type", { ...file, sourceType: 42 }],
    ["an image with a null filename", { ...image, filename: null }],
    ["an image whose filename is not a string", { ...image, filename: {} }],
    ["a url source", urlSource],
    ["a url source with a title", { ...urlSource, title: "A" }],
    ["a url source with a null title", { ...urlSource, title: null }],
    ["a url source whose title is not a string", { ...urlSource, title: {} }],
    ["a document source", documentSource],
    [
      "a document source with a filename",
      { ...documentSource, filename: "d.pdf" },
    ],
    [
      "a document source whose filename is not a string",
      { ...documentSource, filename: [] },
    ],
  ])("keeps %s", (_label, part) => {
    expect(isStoredMessagePart(part)).toBe(true);
    expect(isStoredAuiV0RolePart("assistant", part)).toBe(true);
    if (part.type !== "source")
      expect(isStoredAuiV0RolePart("user", part)).toBe(true);
  });

  it.each([
    ["a file without a mime type", { type: "file", data: "abc" }],
    ["a file whose data is not a string", { ...file, data: { x: 1 } }],
    ["an image whose image is not a string", { ...image, image: 5 }],
    ["a url source without a url", { ...urlSource, url: undefined }],
    ["a url source whose id is not a string", { ...urlSource, id: 1 }],
    ["a document source without a title", { ...documentSource, title: null }],
    [
      "a document source whose media type is not a string",
      { ...documentSource, mediaType: 2 },
    ],
    ["a source with an unknown source type", { ...urlSource, sourceType: "x" }],
  ])("drops %s", (_label, part) => {
    expect(isStoredMessagePart(part)).toBe(false);
    expect(isStoredAuiV0RolePart("assistant", part)).toBe(false);
    expect(isStoredAuiV0RolePart("user", part)).toBe(false);
  });
});

describe("stored tool call guards", () => {
  it.each([
    ["no approval", toolCall],
    ["a null approval", { ...toolCall, approval: null }],
    ["an approval that only has an id", { ...toolCall, approval: { id: "a" } }],
    ["an approval with every field", { ...toolCall, approval }],
    [
      "an approval whose optional fields are null",
      {
        ...toolCall,
        approval: {
          id: "a",
          prompt: null,
          display: null,
          options: [{ id: "o", kind: "allow-once", label: null, grants: null }],
          questions: [{ id: "q", prompt: "Where?", options: null }],
          answers: { q: { optionIds: null, text: null } },
        },
      },
    ],
    [
      "an approval with a field this release does not know",
      { ...toolCall, approval: { id: "a", requestedBy: 7 } },
    ],
    ["a malformed mcp", { ...toolCall, mcp: { app: { resourceUri: 7 } } }],
  ])("keeps a tool call with %s", (_label, part) => {
    expect(isStoredMessagePart(part)).toBe(true);
    expect(isStoredAuiV0RolePart("assistant", part)).toBe(true);
  });

  it.each([
    ["is not an object", "approved"],
    ["is an array", [approval]],
    ["has no id", { approved: true }],
    ["has an id that is not a string", { id: 7 }],
    ["has a prompt that is not a string", { id: "a", prompt: {} }],
    ["has an unknown display", { id: "a", display: "form" }],
    ["has an approved that is not a boolean", { id: "a", approved: "yes" }],
    ["has a null approved", { id: "a", approved: null }],
    ["has an unknown resolution", { id: "a", resolution: "lost" }],
    ["has a null resolution", { id: "a", resolution: null }],
    ["has options that are not a list", { id: "a", options: "allow" }],
    ["has a null option", { id: "a", options: [null] }],
    ["has an option without a kind", { id: "a", options: [{ id: "o" }] }],
    [
      "has an option whose label is not a string",
      { id: "a", options: [{ id: "o", kind: "allow-once", label: {} }] },
    ],
    [
      "has an option whose grants are not strings",
      { id: "a", options: [{ id: "o", kind: "allow-once", grants: [{}] }] },
    ],
    [
      "has an option whose confirm is not a boolean or an object",
      { id: "a", options: [{ id: "o", kind: "allow-once", confirm: "yes" }] },
    ],
    [
      "has an option whose confirm title is not a string",
      {
        id: "a",
        options: [{ id: "o", kind: "allow-once", confirm: { title: {} } }],
      },
    ],
    ["has questions that are not a list", { id: "a", questions: 7 }],
    ["has a null question", { id: "a", questions: [null] }],
    ["has a question without a prompt", { id: "a", questions: [{ id: "q" }] }],
    [
      "has a question with a null option",
      { id: "a", questions: [{ id: "q", prompt: "Where?", options: [null] }] },
    ],
    [
      "has a question option without a label",
      {
        id: "a",
        questions: [{ id: "q", prompt: "Where?", options: [{ id: "o" }] }],
      },
    ],
    ["has answers that are not an object", { id: "a", answers: ["staging"] }],
    ["has an answer that is not an object", { id: "a", answers: { q: "x" } }],
    [
      "has an answer whose option ids are not strings",
      { id: "a", answers: { q: { optionIds: [1] } } },
    ],
  ])("drops a tool call whose approval %s", (_label, value) => {
    const part = { ...toolCall, approval: value };
    expect(isStoredMessagePart(part)).toBe(false);
    expect(isStoredAuiV0RolePart("assistant", part)).toBe(false);
  });
});

describe("withoutInvalidOptionals", () => {
  it("removes null optional fields from file, image and source parts", () => {
    expect(
      withoutInvalidOptionals({ ...file, filename: null, sourceType: null }),
    ).toEqual(file);
    expect(withoutInvalidOptionals({ ...image, filename: null })).toEqual(
      image,
    );
    expect(withoutInvalidOptionals({ ...urlSource, title: null })).toEqual(
      urlSource,
    );
  });

  it("removes optional fields of the wrong type and keeps the rest", () => {
    expect(
      withoutInvalidOptionals({ ...file, filename: 3, sourceType: 42 }),
    ).toEqual(file);
    expect(
      withoutInvalidOptionals({ ...file, filename: "a", sourceType: "blob" }),
    ).toEqual({ ...file, filename: "a" });
    expect(withoutInvalidOptionals({ ...image, filename: {} })).toEqual(image);
    expect(withoutInvalidOptionals({ ...urlSource, title: {} })).toEqual(
      urlSource,
    );
    expect(
      withoutInvalidOptionals({ ...documentSource, filename: [] }),
    ).toEqual(documentSource);
  });

  it("removes a null approval from a tool call", () => {
    expect(withoutInvalidOptionals({ ...toolCall, approval: null })).toEqual(
      toolCall,
    );
  });

  it.each([
    ["that is null", null],
    ["that is not an object", "ui://app"],
    ["whose app is not an object", { app: "ui://app" }],
    ["whose app has no resource uri", { app: { mimeType: "text/html" } }],
    ["whose resource uri is not a string", { app: { resourceUri: 7 } }],
    [
      "whose mime type is not a string",
      { app: { resourceUri: "ui://app", mimeType: {} } },
    ],
    [
      "with an unknown visibility",
      { app: { resourceUri: "ui://app", visibility: ["user"] } },
    ],
    [
      "whose server id is not a string",
      { app: { resourceUri: "ui://app", serverId: 7 } },
    ],
  ])("removes an mcp %s from a tool call", (_label, mcp) => {
    expect(withoutInvalidOptionals({ ...toolCall, approval, mcp })).toEqual({
      ...toolCall,
      approval,
    });
  });

  it("returns a well-formed part as is", () => {
    const part = { ...file, filename: "a", sourceType: "id" };
    expect(withoutInvalidOptionals(part)).toBe(part);

    const call = {
      ...toolCall,
      approval,
      mcp: {
        app: {
          resourceUri: "ui://app",
          mimeType: "text/html",
          visibility: ["model", "app"],
          serverId: "server",
        },
      },
    };
    expect(withoutInvalidOptionals(call)).toBe(call);
    const withoutApp = { ...toolCall, mcp: {} };
    expect(withoutInvalidOptionals(withoutApp)).toBe(withoutApp);
  });

  it("leaves other part types untouched", () => {
    const extension = { type: "x-ext", title: null, filename: 3 };
    expect(withoutInvalidOptionals(extension)).toBe(extension);
  });
});

describe("parseStoredAttachment", () => {
  it.each([
    ["local storage", isStoredMessagePart],
    ["cloud", (value: unknown) => isStoredAuiV0RolePart("user", value)],
  ] as const)(
    "removes malformed optional fields from %s attachment parts",
    (_label, isPart) => {
      const attachment = parseStoredAttachment(
        {
          id: "att",
          type: "file",
          name: "a.txt",
          status: { type: "complete" },
          content: [
            { ...file, filename: null, sourceType: null },
            { ...file, filename: 3, sourceType: "blob" },
          ],
        },
        isPart as typeof isStoredMessagePart,
      );
      expect(attachment?.content).toEqual([file, file]);
    },
  );
});
