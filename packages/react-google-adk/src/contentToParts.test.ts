import { it, expect } from "vitest";
import { contentToParts } from "./contentToParts";
import type { AdkMessageContentPart, AdkEventPart } from "./types";

it.each([
  ["text", { type: "text", text: "see attached" }, { text: "see attached" }],
  [
    "inline image",
    { type: "image", mimeType: "image/png", data: "AAAA" },
    { inlineData: { mimeType: "image/png", data: "AAAA" } },
  ],
  [
    "reasoning",
    { type: "reasoning", text: "thinking..." },
    { text: "thinking...", thought: true },
  ],
  [
    "named image URL",
    {
      type: "image_url",
      url: "https://example.com/img.png",
      filename: "photo.png",
    },
    {
      fileData: {
        fileUri: "https://example.com/img.png",
        displayName: "photo.png",
      },
    },
  ],
  [
    "unnamed image URL",
    { type: "image_url", url: "https://example.com/img.png" },
    { fileData: { fileUri: "https://example.com/img.png" } },
  ],
  [
    "named inline file",
    {
      type: "file",
      mimeType: "application/pdf",
      data: "JVBERi0xLjQK",
      filename: "report.pdf",
    },
    {
      inlineData: {
        mimeType: "application/pdf",
        data: "JVBERi0xLjQK",
        displayName: "report.pdf",
      },
    },
  ],
  [
    "named file URL with MIME type",
    {
      type: "file_url",
      url: "gs://bucket/report.pdf",
      mimeType: "application/pdf",
      filename: "report.pdf",
    },
    {
      fileData: {
        fileUri: "gs://bucket/report.pdf",
        mimeType: "application/pdf",
        displayName: "report.pdf",
      },
    },
  ],
  [
    "file URL with MIME type",
    {
      type: "file_url",
      url: "gs://bucket/report.pdf",
      mimeType: "application/pdf",
    },
    {
      fileData: {
        fileUri: "gs://bucket/report.pdf",
        mimeType: "application/pdf",
      },
    },
  ],
  [
    "file URL without MIME type",
    { type: "file_url", url: "gs://bucket/unknown" },
    { fileData: { fileUri: "gs://bucket/unknown" } },
  ],
  [
    "executable code",
    { type: "code", code: "print(1)", language: "python" },
    { executableCode: { code: "print(1)", language: "python" } },
  ],
  [
    "code result",
    { type: "code_result", output: "1", outcome: "OUTCOME_OK" },
    { codeExecutionResult: { output: "1", outcome: "OUTCOME_OK" } },
  ],
] satisfies [string, AdkMessageContentPart, AdkEventPart][])(
  "converts %s to an ADK part",
  (_, input, expected) => {
    expect(contentToParts([input])).toStrictEqual([expected]);
  },
);
