import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toToolsJSONSchema } from "assistant-stream";
import { buildWidgetInstructions } from "generative-frame/tools";
import {
  GENERATIVE_UI_INSTRUCTION,
  WIDGET_INSTRUCTIONS_OPTIONS,
  generativeUI,
} from "@/components/pages/home/demo/generative-ui";
import { COMMAND_INSTRUCTION } from "@/components/pages/home/demo/commands";
import {
  EXAMPLES_PAGE_PROMPTS,
  EXPO_DEMO_PROMPTS,
} from "@/lib/chat-example-prompts";
import {
  ALLOWED_CLIENT_TOOLS,
  ALLOWED_SYSTEM_FRAGMENTS,
} from "./public-chat-allowlist";
import { clientToolHash } from "./public-chat-policy";
import type { ClientTool } from "./chat-request";

const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("hex");

const fragment = (id: string) =>
  ALLOWED_SYSTEM_FRAGMENTS.find((entry) => entry.id === id)!;

// The browser uploads a toolkit's tools without their client-only fields, as
// the Tools resource registers them, then serializes them with
// toToolsJSONSchema, the way AssistantChatTransport does.
const uploadedTools = (toolkit: Record<string, object>) =>
  toToolsJSONSchema(
    Object.fromEntries(
      Object.entries(toolkit).map(([name, tool]) => {
        const {
          display: _display,
          render: _render,
          renderText: _renderText,
          ...rest
        } = tool as Record<string, unknown>;
        return [name, rest];
      }),
    ) as never,
  ) as Record<string, ClientTool>;

describe("public chat allowlist", () => {
  // When one of these fails, the demo changed what it sends: put the hash the
  // failure prints into public-chat-allowlist.ts.
  it.each([
    ["home-generative-ui", async () => GENERATIVE_UI_INSTRUCTION],
    ["home-commands", async () => COMMAND_INSTRUCTION],
    [
      "home-widgets",
      () =>
        buildWidgetInstructions(
          generativeUI.tools as never,
          WIDGET_INSTRUCTIONS_OPTIONS as never,
        ),
    ],
  ])("matches the %s instruction", async (id, build) => {
    const text = await build();
    expect({
      sha256: sha256(text),
      paragraphs: text.split("\n\n").length,
    }).toEqual({
      sha256: fragment(id).sha256,
      paragraphs: fragment(id).paragraphs,
    });
  });

  it("matches the landing demo's rendering tools", () => {
    const tools = uploadedTools(generativeUI.toolkit as Record<string, object>);
    expect(Object.keys(tools).sort()).toEqual([
      "edit_widget",
      "preview_widget",
      "read_me",
      "render_spec",
      "show_widget",
    ]);
    for (const [name, tool] of Object.entries(tools)) {
      expect({ name, sha256: clientToolHash(tool) }).toEqual({
        name,
        sha256: ALLOWED_CLIENT_TOOLS[name],
      });
    }
  });

  it("lists the Expo example's chips as they are written", () => {
    const layout = readFileSync(
      new URL(
        "../../../../examples/with-expo/app/_layout.tsx",
        import.meta.url,
      ),
      "utf8",
    );
    for (const prompt of EXPO_DEMO_PROMPTS) {
      expect(layout).toContain(`prompt: ${JSON.stringify(prompt)}`);
    }
  });

  it("lists the examples page's chips as they are written", () => {
    const base = readFileSync(
      new URL("../../components/pages/examples/base.tsx", import.meta.url),
      "utf8",
    );
    const chips = [...base.matchAll(/prompt:\s*"([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(chips).toEqual([...EXAMPLES_PAGE_PROMPTS]);
  });
});
