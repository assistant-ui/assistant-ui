import { decodeBlockAction } from "./decodeBlockAction";
import { describe, expect, it } from "vitest";
import {
  CHILDREN_CAP,
  MAX_TRAVERSAL_DEPTH,
  NODE_BUDGET,
} from "../convert/boundSpec";
import { toSlackBlocks } from "./toSlackBlocks";
import {
  ACTION_ID_CAP,
  ACTIONS_ELEMENT_CAP,
  ALERT_TEXT_CAP,
  BUTTON_VALUE_CAP,
  CARD_BODY_CAP,
  CARD_SUBTEXT_CAP,
  CARD_TITLE_CAP,
  CAROUSEL_CARD_CAP,
  CHECKBOX_OPTION_CAP,
  CONTEXT_ELEMENT_CAP,
  CONTEXT_TEXT_CAP,
  DATA_TABLE_CHAR_BUDGET,
  DATA_TABLE_COLUMN_CAP,
  DATA_TABLE_ROW_CAP,
  FACT_FIELD_CAP,
  FACT_FIELD_TEXT_CAP,
  HEADER_TEXT_CAP,
  IMAGE_ALT_TEXT_CAP,
  IMAGE_URL_CAP,
  INPUT_LABEL_CAP,
  INTERACTIVE_TEXT_CAP,
  MARKDOWN_TEXT_BUDGET,
  MENTION_JOINER,
  MESSAGE_BLOCK_CAP,
  MODAL_BLOCK_CAP,
  OPTION_VALUE_CAP,
  PLACEHOLDER_TEXT_CAP,
  RADIO_OPTION_CAP,
  SECTION_TEXT_CAP,
  SELECT_OPTION_CAP,
  TABLE_CAPTION,
} from "./constants";
import type {
  SlackActionsBlock,
  SlackAlertBlock,
  SlackButtonElement,
  SlackCardBlock,
  SlackCarouselBlock,
  SlackCheckboxesElement,
  SlackContextBlock,
  SlackDataTableBlock,
  SlackHeaderBlock,
  SlackInputBlock,
  SlackRadioButtonsElement,
  SlackSectionBlock,
  SlackStaticSelectElement,
} from "./types";

const hostileSpecies = <T>(
  source: T[],
  injected: unknown[],
  onDispatch: () => void,
): T[] => {
  function HostileCtor() {
    return {
      map: () => {
        onDispatch();
        return injected;
      },
      [Symbol.iterator]: function* () {
        onDispatch();
        yield* injected;
      },
    };
  }
  const constructor = { [Symbol.species]: HostileCtor };
  return new Proxy(source, {
    get: (target, prop, receiver) =>
      prop === "constructor"
        ? constructor
        : Reflect.get(target, prop, receiver),
  });
};

describe("toSlackBlocks", () => {
  it("maps input constraints and warns for actions that cannot require a value", () => {
    const { blocks, warnings } = toSlackBlocks([
      {
        $type: "Input",
        name: "name",
        required: true,
        minLength: 2,
        maxLength: 8,
      },
      {
        $type: "Select",
        required: true,
        options: [{ label: "A", value: "a" }],
      },
      { $type: "Input", inputType: "number", min: 1, max: 5 },
    ]);
    expect(blocks[0]).toMatchObject({
      type: "input",
      element: { min_length: 2, max_length: 8 },
    });
    expect(warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ component: "Select", code: "dropped" }),
        expect.objectContaining({ component: "Input", code: "dropped" }),
      ]),
    );
  });
  it.each([
    ["minLength", 1.5],
    ["maxLength", 1.5],
    ["maxLength", 0],
  ])("drops and warns for malformed Input %s %j", (key, value) => {
    const { blocks, warnings } = toSlackBlocks([
      { $type: "Input", name: "name", [key]: value },
    ]);
    expect(
      (blocks[0] as unknown as { element: Record<string, unknown> }).element,
    ).not.toHaveProperty(key === "minLength" ? "min_length" : "max_length");
    expect(warnings).toEqual([
      expect.objectContaining({ component: "Input", code: "dropped" }),
    ]);
  });
  it("omits length constraints on number inputs, like the web", () => {
    const { blocks, warnings } = toSlackBlocks([
      { $type: "Input", name: "qty", inputType: "number", maxLength: 2 },
    ]);
    expect(
      (blocks[0] as unknown as { element: Record<string, unknown> }).element,
    ).not.toHaveProperty("max_length");
    expect(warnings).toEqual([]);
  });
  describe("numeric text props", () => {
    it("stringifies numeric labels and descriptions", () => {
      const { blocks } = toSlackBlocks([
        { $type: "Header", text: 101 },
        { $type: "Alert", title: 102, description: 103 },
        { $type: "Fact", label: 104, value: "ready" },
        {
          $type: "Card",
          title: 105,
          confirm: { label: 106 },
          cancel: { label: 107 },
        },
        {
          $type: "Select",
          options: [],
          placeholder: 108,
          $action: { type: "select" },
        },
        { $type: "Checkbox", label: 109, $action: { type: "check" } },
        { $type: "Button", label: 110, $action: { type: "submit" } },
      ]);
      expect((blocks[0] as SlackHeaderBlock).text.text).toBe("101");
      expect((blocks[1] as SlackContextBlock).elements[0]?.text).toBe(
        "ℹ️ *102*",
      );
      expect((blocks[2] as SlackSectionBlock).text?.text).toBe("103");
      expect((blocks[3] as SlackSectionBlock).fields?.[0]?.text).toBe(
        "*104*\nready",
      );
      const card = blocks[4] as SlackCardBlock;
      expect(card.title?.text).toBe("105");
      expect(card.actions?.[0]?.text.text).toBe("106");
      expect(card.actions?.[1]?.text.text).toBe("107");
      expect(
        (
          (blocks[5] as SlackActionsBlock)
            .elements[0] as SlackStaticSelectElement
        ).placeholder?.text,
      ).toBe("108");
      expect(
        ((blocks[5] as SlackActionsBlock).elements[1] as SlackCheckboxesElement)
          .options[0]?.text.text,
      ).toBe("109");
      expect(
        ((blocks[5] as SlackActionsBlock).elements[2] as SlackButtonElement)
          .text.text,
      ).toBe("110");
    });
  });

  describe("structure components", () => {
    it("renders numeric Citation title, source, and snippet", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Citation",
        title: 0,
        url: "https://example.com",
        source: 12,
        snippet: 34,
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: { type: "mrkdwn", text: "<https://example.com|0>\n34" },
        },
        { type: "context", elements: [{ type: "mrkdwn", text: "12" }] },
      ]);
      expect(warnings).toEqual([]);
    });

    it("leaves out an explicitly empty Citation source instead of showing the link's site", () => {
      const { blocks } = toSlackBlocks({
        $type: "Citation",
        title: "Reference",
        url: "https://example.com",
        source: "",
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: { type: "mrkdwn", text: "<https://example.com|Reference>" },
        },
      ]);
    });

    it("renders every Tabs panel in order with a label, including a missing label", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Tabs",
        tabs: ["First & <one>"],
        children: [
          { $type: "Text", value: "one" },
          { $type: "Text", value: "two" },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: { type: "mrkdwn", text: "*First &amp; &lt;one&gt;*" },
        },
        { type: "section", text: { type: "mrkdwn", text: "one" } },
        { type: "section", text: { type: "mrkdwn", text: "*2*" } },
        { type: "section", text: { type: "mrkdwn", text: "two" } },
      ]);
      expect(warnings).toEqual([]);
    });

    it("keeps a Tabs label even when its panel is missing", () => {
      const { blocks } = toSlackBlocks({
        $type: "Tabs",
        tabs: ["One", "Two"],
        children: [{ $type: "Text", value: "First panel" }],
      });
      expect(blocks).toEqual([
        { type: "section", text: { type: "mrkdwn", text: "*One*" } },
        { type: "section", text: { type: "mrkdwn", text: "First panel" } },
        { type: "section", text: { type: "mrkdwn", text: "*Two*" } },
      ]);
    });

    it("numbers valid Steps after malformed entries and keeps optional details", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Steps",
        steps: [
          null,
          { detail: "missing title" },
          { title: "Open <box>", detail: "Take & keep" },
          { title: "Finish" },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: "*1. Open &lt;box&gt;*\nTake &amp; keep",
          },
        },
        { type: "section", text: { type: "mrkdwn", text: "*2. Finish*" } },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Steps",
          detail: "2 malformed entries were dropped.",
        },
      ]);
    });

    it("renders Timeline time, title, and detail without dropping missing optional fields", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Timeline",
        items: [
          { time: "Day 1", title: "Arrive", detail: "At noon" },
          { time: "Yesterday" },
          { title: "Leave" },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: { type: "mrkdwn", text: "*Day 1*\nArrive\nAt noon" },
        },
        { type: "section", text: { type: "mrkdwn", text: "Leave" } },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Timeline",
          detail: "1 malformed entry was dropped.",
        },
      ]);
    });

    it("clamps a long Citation title and snippet without cutting the link apart", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Citation",
        title: "t".repeat(SECTION_TEXT_CAP),
        url: "https://example.com/a",
        snippet: "s".repeat(SECTION_TEXT_CAP),
      });
      const text = (blocks[0] as { text: { text: string } }).text.text;
      expect(text.length).toBeLessThanOrEqual(SECTION_TEXT_CAP);
      expect(text.startsWith("<https://example.com/a|t")).toBe(true);
      expect(text.endsWith(">")).toBe(true);
      expect(warnings).toContainEqual(
        expect.objectContaining({ code: "clamped", component: "Citation" }),
      );
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Citation",
        detail: "snippet did not fit beside the title.",
      });

      const short = toSlackBlocks({
        $type: "Citation",
        title: "Short",
        url: "https://example.com/a",
        snippet: "s".repeat(SECTION_TEXT_CAP),
      });
      const kept = (short.blocks[0] as { text: { text: string } }).text.text;
      expect(kept.length).toBe(SECTION_TEXT_CAP);
      expect(kept.startsWith("<https://example.com/a|Short>\nsss")).toBe(true);
      expect(short.warnings).toContainEqual({
        code: "clamped",
        component: "Citation",
        detail: `snippet was clamped to ${SECTION_TEXT_CAP - 30} characters.`,
      });
    });

    it("links an http Citation and renders a non-http Citation as plain text", () => {
      const { blocks } = toSlackBlocks([
        {
          $type: "Citation",
          title: "A & B",
          url: "https://www.example.com/a?x=1&y=2",
          snippet: "Quote <here>",
        },
        {
          $type: "Citation",
          title: "Local",
          url: "javascript:alert(1)",
          source: "Notes",
          snippet: "Read me",
        },
      ]);
      expect(blocks).toEqual([
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: "<https://www.example.com/a?x=1&amp;y=2|A &amp; B>\nQuote &lt;here&gt;",
          },
        },
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "example.com" }],
        },
        { type: "section", text: { type: "mrkdwn", text: "Local\nRead me" } },
        { type: "context", elements: [{ type: "mrkdwn", text: "Notes" }] },
      ]);
    });

    it("renders a Citation without optional fields and forwards dropped panel warnings", () => {
      const { blocks, warnings } = toSlackBlocks([
        { $type: "Citation", title: "Unlinked" },
        { $type: "Tabs", tabs: ["Missing"], children: [{ $type: "Unknown" }] },
      ]);
      expect(blocks).toEqual([
        { type: "section", text: { type: "mrkdwn", text: "Unlinked" } },
        { type: "section", text: { type: "mrkdwn", text: "*Missing*" } },
      ]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Unknown",
        detail: "Unknown component type was dropped.",
      });
    });

    it("keeps a fence inside the Diagram source from closing the code block", () => {
      const { blocks } = toSlackBlocks({
        $type: "Diagram",
        code: "flowchart LR\n  A --> B\n```\nnot code",
      });
      const text = (blocks[0] as { text: { text: string } }).text.text;
      expect(text.startsWith("```\n")).toBe(true);
      expect(text.endsWith("not code\n```")).toBe(true);
      expect(text.slice(4, -4)).not.toContain("```");
    });

    it("splits runs of five or more backticks inside the Diagram source so they cannot close the code block", () => {
      for (const runLength of [4, 5, 6, 7, 9]) {
        const fence = "`".repeat(runLength);
        const code = `flowchart LR\n${fence}\nnot code`;
        const { blocks } = toSlackBlocks({
          $type: "Diagram",
          code,
        });
        const text = (blocks[0] as { text: { text: string } }).text.text;
        expect(text.startsWith("```\n")).toBe(true);
        expect(text.endsWith("not code\n```")).toBe(true);
        const inner = text.slice(4, -4);
        expect(inner).not.toContain("```");
        expect(inner.replaceAll(String.fromCharCode(0x200b), "")).toBe(code);
      }
    });

    it("renders an escaped Diagram source and title", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Diagram",
        code: "flowchart LR\nA[You & me] --> B[<Done>]",
        title: "Plan <today> & tomorrow",
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: "```\nflowchart LR\nA[You &amp; me] --&gt; B[&lt;Done&gt;]\n```",
          },
        },
        {
          type: "context",
          elements: [
            { type: "mrkdwn", text: "Plan &lt;today&gt; &amp; tomorrow" },
          ],
        },
      ]);
      expect(warnings).toEqual([]);
    });

    it("captions a Diagram with a numeric title and skips an empty one", () => {
      const caption = (title: unknown) =>
        toSlackBlocks({ $type: "Diagram", code: "flowchart LR", title })
          .blocks[1];
      expect(caption(2024)).toEqual({
        type: "context",
        elements: [{ type: "mrkdwn", text: "2024" }],
      });
      expect(caption("")).toBeUndefined();
    });

    it("renders a Diagram without a title and closes an oversized code fence", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Diagram",
        code: "x".repeat(SECTION_TEXT_CAP),
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `\`\`\`\n${"x".repeat(SECTION_TEXT_CAP - 8)}\n\`\`\``,
          },
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Diagram",
          detail: `code was clamped to ${SECTION_TEXT_CAP - 8} characters.`,
        },
      ]);
    });

    it("clamps a Diagram title to the context text cap", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Diagram",
        code: "flowchart LR",
        title: "t".repeat(CONTEXT_TEXT_CAP + 1),
      });
      expect((blocks[1] as SlackContextBlock).elements[0]?.text).toHaveLength(
        CONTEXT_TEXT_CAP,
      );
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Diagram",
          detail: `title was clamped to ${CONTEXT_TEXT_CAP} characters.`,
        },
      ]);
    });

    it("clamps escaped Diagram source and title at entity boundaries", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Diagram",
        code: `${"x".repeat(SECTION_TEXT_CAP - 9)}<`,
        title: `${"x".repeat(CONTEXT_TEXT_CAP - 1)}<`,
      });
      const code = (blocks[0] as SlackSectionBlock).text?.text ?? "";
      const title = (blocks[1] as SlackContextBlock).elements[0]?.text ?? "";

      expect(code).toBe(`\`\`\`\n${"x".repeat(SECTION_TEXT_CAP - 9)}\n\`\`\``);
      expect(title).toBe("x".repeat(CONTEXT_TEXT_CAP - 1));
      expect(code).not.toMatch(/&[a-z]*$/);
      expect(title).not.toMatch(/&[a-z]*$/);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Diagram",
        detail: `code was clamped to ${SECTION_TEXT_CAP - 8} characters.`,
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Diagram",
        detail: `title was clamped to ${CONTEXT_TEXT_CAP} characters.`,
      });
    });

    it("links valid Map places, keeps optional details, and warns for invalid coordinates", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Map",
        places: [
          { label: "A & <B>", lat: 25, lng: 121, detail: "Meet > here" },
          { label: "Invalid", lat: 91, lng: 0 },
          { label: "Second", lat: -3, lng: 4 },
        ],
        route: true,
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: "<https://www.openstreetmap.org/?mlat=25&amp;mlon=121#map=14/25/121|A &amp; &lt;B&gt;>\nMeet &gt; here",
          },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: "<https://www.openstreetmap.org/?mlat=-3&amp;mlon=4#map=14/-3/4|Second>",
          },
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Map",
          detail: "1 malformed entry was dropped.",
        },
      ]);
    });

    it("clamps escaped Map labels and details at entity boundaries", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Map",
        places: [
          {
            label: `${"x".repeat(499)}<`,
            lat: 0,
            lng: 0,
            detail: `${"x".repeat(1999)}<`,
          },
        ],
      });
      const text = (blocks[0] as SlackSectionBlock).text?.text ?? "";

      expect(text).toContain(`|${"x".repeat(499)}>\n${"x".repeat(1999)}`);
      expect(text).not.toMatch(/&[a-z]*$/);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Map",
        detail: "label was clamped to 500 characters.",
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Map",
        detail: "detail was clamped to 2000 characters.",
      });
    });

    it("clamps Map entries and reports multiple invalid places", () => {
      const { warnings } = toSlackBlocks({
        $type: "Map",
        places: [
          { label: "No latitude", lat: 91, lng: 0 },
          { label: "No longitude", lat: 0, lng: 181 },
          ...Array.from({ length: CHILDREN_CAP }, (_, index) => ({
            label: `Place ${index}`,
            lat: 0,
            lng: 0,
          })),
        ],
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Map",
        detail: `places were clamped to ${CHILDREN_CAP} entries.`,
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Map",
        detail: "2 malformed entries were dropped.",
      });
    });

    it("renders an absent Map places list without warnings", () => {
      expect(toSlackBlocks({ $type: "Map" })).toEqual({
        blocks: [],
        warnings: [],
      });
    });

    it("clamps structured text through the section warning path", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Steps",
        steps: [{ title: "a".repeat(SECTION_TEXT_CAP) }],
      });
      expect((blocks[0] as SlackSectionBlock).text?.text).toHaveLength(
        SECTION_TEXT_CAP,
      );
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Steps",
        detail: `text was clamped to ${SECTION_TEXT_CAP} characters.`,
      });
    });

    it.each([
      [
        "Tabs",
        "tabs",
        "tabs",
        Array.from({ length: CHILDREN_CAP + 1 }, (_, i) => `Tab ${i}`),
      ],
      [
        "Steps",
        "steps",
        "steps",
        Array.from({ length: CHILDREN_CAP + 1 }, (_, i) => ({
          title: `Step ${i}`,
        })),
      ],
      [
        "Timeline",
        "items",
        "items",
        Array.from({ length: CHILDREN_CAP + 1 }, (_, i) => ({
          title: `Event ${i}`,
        })),
      ],
    ])("clamps %s entries", (component, prop, field, entries) => {
      const { warnings } = toSlackBlocks({ $type: component, [prop]: entries });
      expect(warnings).toContainEqual({
        code: "clamped",
        component,
        detail: `${field} were clamped to ${CHILDREN_CAP} entries.`,
      });
    });
  });
  describe("Header", () => {
    it("renders a header block", () => {
      const { blocks } = toSlackBlocks({ $type: "Header", text: "Title" });
      expect(blocks).toEqual([
        { type: "header", text: { type: "plain_text", text: "Title" } },
      ]);
    });

    it(`clamps text to ${HEADER_TEXT_CAP} characters and warns`, () => {
      const text = "h".repeat(200);
      const { blocks, warnings } = toSlackBlocks({ $type: "Header", text });
      expect(blocks).toEqual([
        {
          type: "header",
          text: { type: "plain_text", text: "h".repeat(HEADER_TEXT_CAP) },
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Header",
          detail: `text was clamped to ${HEADER_TEXT_CAP} characters.`,
        },
      ]);
    });
  });

  describe("Text", () => {
    it("renders a section with mrkdwn text", () => {
      const { blocks } = toSlackBlocks({ $type: "Text", value: "Hello" });
      expect(blocks).toEqual([
        { type: "section", text: { type: "mrkdwn", text: "Hello" } },
      ]);
    });

    it("renders a numeric value", () => {
      const { blocks } = toSlackBlocks({ $type: "Text", value: 42 });
      expect((blocks[0] as SlackSectionBlock).text?.text).toBe("42");
    });

    it(`clamps value to ${SECTION_TEXT_CAP} characters and warns`, () => {
      const value = "t".repeat(4000);
      const { blocks, warnings } = toSlackBlocks({ $type: "Text", value });
      expect((blocks[0] as SlackSectionBlock).text?.text).toHaveLength(
        SECTION_TEXT_CAP,
      );
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Text",
          detail: `value was clamped to ${SECTION_TEXT_CAP} characters.`,
        },
      ]);
    });
  });

  describe("Caption", () => {
    it("renders a context block with one mrkdwn element", () => {
      const { blocks } = toSlackBlocks({
        $type: "Caption",
        value: "Fine print",
      });
      expect(blocks).toEqual([
        { type: "context", elements: [{ type: "mrkdwn", text: "Fine print" }] },
      ]);
    });

    it("renders a numeric value", () => {
      const { blocks } = toSlackBlocks({ $type: "Caption", value: 42 });
      expect((blocks[0] as SlackContextBlock).elements[0]?.text).toBe("42");
    });
  });

  describe("Badge", () => {
    it("renders standalone as a context block", () => {
      const { blocks } = toSlackBlocks({ $type: "Badge", value: "New" });
      expect(blocks).toEqual([
        { type: "context", elements: [{ type: "mrkdwn", text: "New" }] },
      ]);
    });

    it("renders a numeric value", () => {
      const { blocks } = toSlackBlocks({ $type: "Badge", value: 42 });
      expect((blocks[0] as SlackContextBlock).elements[0]?.text).toBe("42");
    });
  });

  describe("Fact", () => {
    it("renders a single fact as one section field", () => {
      const { blocks } = toSlackBlocks({
        $type: "Fact",
        label: "Status",
        value: "Active",
      });
      expect(blocks).toEqual([
        {
          type: "section",
          fields: [{ type: "mrkdwn", text: "*Status*\nActive" }],
        },
      ]);
    });

    it("renders a numeric value", () => {
      const { blocks } = toSlackBlocks({
        $type: "Fact",
        label: "Count",
        value: 42,
      });
      expect((blocks[0] as SlackSectionBlock).fields?.[0]?.text).toBe(
        "*Count*\n42",
      );
    });

    it("merges consecutive Fact siblings into one section, starting a new section past the field cap", () => {
      const facts = Array.from({ length: FACT_FIELD_CAP + 2 }, (_, i) => ({
        $type: "Fact",
        label: `L${i}`,
        value: `V${i}`,
      }));
      const { blocks, warnings } = toSlackBlocks(facts);
      expect(blocks).toHaveLength(2);
      expect((blocks[0] as SlackSectionBlock).fields).toHaveLength(
        FACT_FIELD_CAP,
      );
      expect((blocks[1] as SlackSectionBlock).fields).toHaveLength(2);
      expect(warnings).toEqual([]);
    });

    it("appends a directional fact delta to the value text", () => {
      const { blocks } = toSlackBlocks({
        $type: "Fact",
        label: "Revenue",
        value: "$12.4k",
        delta: "8%",
        trend: "down",
      });
      expect((blocks[0] as SlackSectionBlock).fields?.[0]?.text).toBe(
        "*Revenue*\n$12.4k (↓ 8%)",
      );
    });

    it("breaks Fact merging on a non-Fact sibling", () => {
      const root = [
        { $type: "Fact", label: "A", value: "1" },
        { $type: "Fact", label: "B", value: "2" },
        { $type: "Text", value: "between" },
        { $type: "Fact", label: "C", value: "3" },
      ];
      const { blocks } = toSlackBlocks(root);
      expect(blocks).toHaveLength(3);
      expect((blocks[0] as SlackSectionBlock).fields).toHaveLength(2);
      expect((blocks[1] as SlackSectionBlock).text).toEqual({
        type: "mrkdwn",
        text: "between",
      });
      expect((blocks[2] as SlackSectionBlock).fields).toHaveLength(1);
    });

    it(`clamps a fact field to ${FACT_FIELD_TEXT_CAP} characters and warns`, () => {
      const value = "v".repeat(FACT_FIELD_TEXT_CAP + 100);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Fact",
        label: "L",
        value,
      });
      const field = (blocks[0] as SlackSectionBlock).fields?.[0];
      expect(field?.text).toHaveLength(FACT_FIELD_TEXT_CAP);
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Fact",
          detail: `field was clamped to ${FACT_FIELD_TEXT_CAP} characters.`,
        },
      ]);
    });
  });

  describe("Image", () => {
    it("renders image_url and alt_text, dropping other props silently", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Image",
        src: "https://x/y.png",
        alt: "A photo",
        size: "lg",
        round: true,
      });
      expect(blocks).toEqual([
        { type: "image", image_url: "https://x/y.png", alt_text: "A photo" },
      ]);
      expect(warnings).toEqual([]);
    });

    it(`clamps alt text to 2000 characters and warns`, () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Image",
        src: "https://x/y.png",
        alt: "a".repeat(2001),
      });
      expect(blocks).toEqual([
        {
          type: "image",
          image_url: "https://x/y.png",
          alt_text: "a".repeat(2000),
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Image",
          detail: `image alt text was clamped to 2000 characters.`,
        },
      ]);
    });

    it(`drops an image whose URL is longer than 3000 characters`, () => {
      const url = (length: number) =>
        `https://x/${"y".repeat(length - "https://x/".length)}`;
      const { blocks, warnings } = toSlackBlocks([
        { $type: "Image", src: url(3000), alt: "Kept" },
        { $type: "Image", src: url(3001), alt: "Too long" },
      ]);
      expect(blocks).toEqual([
        { type: "image", image_url: url(3000), alt_text: "Kept" },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Image",
          detail: `image was dropped because its URL is longer than 3000 characters.`,
        },
      ]);
    });
  });

  describe("Divider", () => {
    it("renders a divider block", () => {
      const { blocks } = toSlackBlocks({ $type: "Divider" });
      expect(blocks).toEqual([{ type: "divider" }]);
    });
  });

  describe("Button", () => {
    it("clamps a label without leaving half of a surrogate pair at the cap", () => {
      const prefix = "a".repeat(INTERACTIVE_TEXT_CAP - 1);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label: `${prefix}😀tail`,
        $action: { type: "go" },
      });
      const text = (
        (blocks[0] as SlackActionsBlock).elements[0] as SlackButtonElement
      ).text.text;

      expect(text).toBe(prefix);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Button",
        detail: `label was clamped to ${INTERACTIVE_TEXT_CAP} characters.`,
      });
    });

    it("maps buttonStyle primary/danger to Slack style, omitting style otherwise", () => {
      const { blocks: primaryBlocks } = toSlackBlocks({
        $type: "Button",
        label: "Go",
        buttonStyle: "primary",
        $action: { type: "go" },
      });
      expect((primaryBlocks[0] as SlackActionsBlock).elements[0]).toMatchObject(
        { style: "primary" },
      );

      const { blocks: dangerBlocks } = toSlackBlocks({
        $type: "Button",
        label: "Delete",
        buttonStyle: "danger",
        $action: { type: "del" },
      });
      expect((dangerBlocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        style: "danger",
      });

      const { blocks: plainBlocks } = toSlackBlocks({
        $type: "Button",
        label: "Neutral",
        buttonStyle: "secondary",
        $action: { type: "noop" },
      });
      expect(
        (plainBlocks[0] as SlackActionsBlock).elements[0],
      ).not.toHaveProperty("style");
    });

    it('derives action_id from $action.type, falling back to "action", and serializes the remaining payload as value', () => {
      const { blocks } = toSlackBlocks({
        $type: "Button",
        label: "Buy",
        $action: { type: "buy", sku: "abc" },
      });
      expect(blocks[0]).toEqual({
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Buy" },
            action_id: "buy",
            value: JSON.stringify({ sku: "abc" }),
          },
        ],
      });

      const { blocks: fallbackBlocks } = toSlackBlocks({
        $type: "Button",
        label: "Go",
      });
      expect(fallbackBlocks[0]).toEqual({
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Go" },
            action_id: "action",
          },
        ],
      });
    });

    it(`clamps the label to ${INTERACTIVE_TEXT_CAP} characters and warns`, () => {
      const label = "x".repeat(100);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label,
        $action: { type: "go" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        text: { type: "plain_text", text: "x".repeat(INTERACTIVE_TEXT_CAP) },
      });
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Button",
          detail: `label was clamped to ${INTERACTIVE_TEXT_CAP} characters.`,
        },
      ]);
    });

    it(`clamps action_id to ${ACTION_ID_CAP} characters and warns`, () => {
      const longType = "a".repeat(ACTION_ID_CAP + 20);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label: "Go",
        $action: { type: longType },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        action_id: "a".repeat(ACTION_ID_CAP),
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Button",
        detail: `action_id was clamped to ${ACTION_ID_CAP} characters.`,
      });
    });

    it("preserves field references until state is available to the decoder", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label: "Save",
        $action: {
          type: "save",
          note: { $field: "note" },
          form: {
            id: 7,
            name: { $field: "name", fallback: "Ada" },
            plan: [{ $field: "plan" }],
          },
        },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        action_id: "save",
        value: JSON.stringify({
          note: { $field: "note" },
          form: {
            id: 7,
            name: { $field: "name", fallback: "Ada" },
            plan: [{ $field: "plan" }],
          },
        }),
      });
      expect(warnings).toEqual([]);
      expect(
        decodeBlockAction((blocks[0] as SlackActionsBlock).elements[0]),
      ).toEqual({ type: "save", form: { id: 7, name: "Ada", plan: [] } });
    });

    it(`omits value instead of truncating and warns when the serialized action payload exceeds ${BUTTON_VALUE_CAP} characters`, () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label: "Go",
        $action: { type: "go", blob: "z".repeat(BUTTON_VALUE_CAP) },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).not.toHaveProperty(
        "value",
      );
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Button",
        detail:
          "value was dropped because the action payload was too large to round-trip.",
      });
    });

    it(`keeps a value whose serialized action payload is exactly ${BUTTON_VALUE_CAP} characters`, () => {
      const payload = {
        blob: "z".repeat(BUTTON_VALUE_CAP - '{"blob":""}'.length),
      };
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label: "Go",
        $action: { type: "go", ...payload },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        value: JSON.stringify(payload),
      });
      expect(warnings).toEqual([]);
    });

    it("keeps a value whose action payload nests as deep as fits", () => {
      let nested: unknown = [];
      while (JSON.stringify({ nested: [nested] }).length <= BUTTON_VALUE_CAP) {
        nested = [nested];
      }
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label: "Go",
        $action: { type: "go", nested },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        value: JSON.stringify({ nested }),
      });
      expect(warnings).toEqual([]);
    });

    it.each([
      [
        "in its members",
        {
          boxed: new String("z".repeat(BUTTON_VALUE_CAP / 4)),
          custom: { blob: "z".repeat(BUTTON_VALUE_CAP), toJSON: () => "short" },
          callback: () => "z".repeat(BUTTON_VALUE_CAP),
          missing: undefined,
          sparse: new Array(BUTTON_VALUE_CAP / 8),
        },
      ],
      [
        "as a whole",
        { blob: "z".repeat(BUTTON_VALUE_CAP), toJSON: () => ({ short: true }) },
      ],
    ])(
      "keeps a value whose action payload serializes shorter than it is held %s",
      (_name, payload) => {
        const { blocks, warnings } = toSlackBlocks({
          $type: "Button",
          label: "Go",
          $action: { type: "go", ...payload },
        });
        expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
          value: JSON.stringify(payload),
        });
        expect(warnings).toEqual([]);
      },
    );

    const passwordInput = {
      $type: "Input",
      name: "password",
      inputType: "password",
    };
    const twoButtonsSharing = (shared: unknown, inputs: unknown[] = []) =>
      toSlackBlocks({
        $type: "Col",
        children: [
          ...inputs,
          { $type: "Button", label: "Go", $action: { type: "go", shared } },
          { $type: "Button", label: "Back", $action: { type: "back", shared } },
        ],
      });
    const expectBothValuesDroppedAsTooLarge = ({
      blocks,
      warnings,
    }: ReturnType<typeof toSlackBlocks>) => {
      const actions = blocks.at(-1) as SlackActionsBlock;
      expect(actions.elements).toHaveLength(2);
      for (const button of actions.elements) {
        expect(button).not.toHaveProperty("value");
      }
      expect(
        warnings.filter((warning) => warning.component === "Button"),
      ).toEqual(
        Array.from({ length: 2 }, () => ({
          code: "dropped",
          component: "Button",
          detail:
            "value was dropped because the action payload was too large to round-trip.",
        })),
      );
    };

    it.each([
      ["", []],
      [" beside a password input", [passwordInput]],
    ])(
      "stops reading an action payload once it is over the value limit%s",
      (_name, inputs) => {
        let reads = 0;
        const shared = new Proxy(
          Array.from({ length: 100 * BUTTON_VALUE_CAP }, () => []),
          {
            get(target, key, receiver) {
              if (typeof key === "string" && /^\d+$/.test(key)) reads += 1;
              return Reflect.get(target, key, receiver);
            },
          },
        );
        expectBothValuesDroppedAsTooLarge(twoButtonsSharing(shared, inputs));
        expect(reads).toBeLessThanOrEqual(2 * BUTTON_VALUE_CAP);
      },
    );

    it("lists the keys of a wide action payload once for the buttons that share it", () => {
      let listings = 0;
      const shared = new Proxy(
        Object.fromEntries(
          Array.from({ length: BUTTON_VALUE_CAP }, (_, index) => [
            `key${index}`,
            index,
          ]),
        ),
        {
          ownKeys(target) {
            listings += 1;
            return Reflect.ownKeys(target);
          },
        },
      );
      expectBothValuesDroppedAsTooLarge(twoButtonsSharing(shared));
      expect(listings).toBe(1);
    });

    it("does not count an omitted password's fallback toward the value limit", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Col",
        children: [
          passwordInput,
          {
            $type: "Button",
            label: "Submit",
            $action: {
              type: "submit",
              password: {
                $field: "password",
                fallback: "z".repeat(BUTTON_VALUE_CAP),
              },
            },
          },
        ],
      });
      expect((blocks[1] as SlackActionsBlock).elements[0]).toMatchObject({
        value: JSON.stringify({ password: { $field: "password" } }),
      });
      expect(
        warnings.filter((warning) => warning.component === "Button"),
      ).toEqual([]);
    });
  });

  describe("option values", () => {
    it.each(["Select", "RadioGroup", "CheckboxGroup"])(
      "drops %s when all supplied options are discarded",
      ($type) => {
        const { blocks, warnings } = toSlackBlocks({
          $type,
          options: [{ label: "Too long", value: "x".repeat(151) }],
          $action: { type: "pick" },
        });
        expect(blocks).toEqual([]);
        expect(warnings).toMatchObject([{ code: "dropped", component: $type }]);
      },
    );

    it.each(["Select", "RadioGroup", "CheckboxGroup"])(
      `%s drops an option whose value is longer than ${OPTION_VALUE_CAP} characters`,
      ($type) => {
        const { blocks, warnings } = toSlackBlocks({
          $type,
          options: [
            { label: "Kept", value: "v".repeat(OPTION_VALUE_CAP) },
            { label: "Too long", value: "v".repeat(OPTION_VALUE_CAP + 1) },
          ],
          $action: { type: "pick" },
        });
        const element = (blocks[0] as SlackActionsBlock).elements[0] as
          | SlackStaticSelectElement
          | SlackRadioButtonsElement
          | SlackCheckboxesElement;
        expect(element.options).toEqual([
          {
            text: { type: "plain_text", text: "Kept" },
            value: "v".repeat(OPTION_VALUE_CAP),
          },
        ]);
        expect(warnings).toEqual([
          {
            code: "dropped",
            component: $type,
            detail: `1 option was dropped because its value is longer than ${OPTION_VALUE_CAP} characters.`,
          },
        ]);
      },
    );

    it("reports overlong and malformed options apart", () => {
      const tooLong = "v".repeat(OPTION_VALUE_CAP + 1);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Select",
        defaultValue: tooLong,
        options: [
          { label: "A", value: tooLong },
          { label: "B", value: `${tooLong}b` },
          { label: "C" },
          { label: "D", value: "d" },
        ],
        $action: { type: "pick" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackStaticSelectElement;
      expect(element.options).toEqual([
        { text: { type: "plain_text", text: "D" }, value: "d" },
      ]);
      expect(element).not.toHaveProperty("initial_option");
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Select",
          detail: "1 option was dropped for want of a string label and value.",
        },
        {
          code: "dropped",
          component: "Select",
          detail: `2 options were dropped because their values are longer than ${OPTION_VALUE_CAP} characters.`,
        },
      ]);
    });
  });

  describe("Select", () => {
    it("reports options dropped for want of a string label and value", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Select",
        options: [{ label: "ok", value: "a" }, { label: "bad" }, "nope"],
      });
      const select = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackStaticSelectElement;
      expect(select.options).toHaveLength(1);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Select",
        detail: "2 options were dropped for want of a string label and value.",
      });
    });

    it("converts options and placeholder", () => {
      const { blocks } = toSlackBlocks({
        $type: "Select",
        placeholder: "Pick one",
        options: [
          { label: "Alpha", value: "a" },
          { label: "Beta", value: "b" },
        ],
        $action: { type: "pick" },
      });
      expect(blocks[0]).toEqual({
        type: "actions",
        elements: [
          {
            type: "static_select",
            action_id: "pick",
            options: [
              { text: { type: "plain_text", text: "Alpha" }, value: "a" },
              { text: { type: "plain_text", text: "Beta" }, value: "b" },
            ],
            placeholder: { type: "plain_text", text: "Pick one" },
          },
        ],
      });
    });

    it("sets initial_option from a matching defaultValue", () => {
      const { blocks } = toSlackBlocks({
        $type: "Select",
        defaultValue: "b",
        options: [
          { label: "Alpha", value: "a" },
          { label: "Beta", value: "b" },
        ],
      });
      expect(
        (
          (blocks[0] as SlackActionsBlock)
            .elements[0] as SlackStaticSelectElement
        ).initial_option,
      ).toEqual({ text: { type: "plain_text", text: "Beta" }, value: "b" });
    });

    it("sets initial_option from a matching empty defaultValue", () => {
      const { blocks } = toSlackBlocks({
        $type: "Select",
        defaultValue: "",
        options: [{ label: "No preference", value: "" }],
      });
      expect(
        (
          (blocks[0] as SlackActionsBlock)
            .elements[0] as SlackStaticSelectElement
        ).initial_option,
      ).toEqual({
        text: { type: "plain_text", text: "No preference" },
        value: "",
      });
    });

    it("omits initial_option when defaultValue has no matching option", () => {
      const { blocks } = toSlackBlocks({
        $type: "Select",
        defaultValue: "missing",
        options: [{ label: "Alpha", value: "a" }],
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).not.toHaveProperty(
        "initial_option",
      );
    });

    it(`clamps options past ${SELECT_OPTION_CAP} entries and warns`, () => {
      const options = Array.from({ length: SELECT_OPTION_CAP + 5 }, (_, i) => ({
        label: `L${i}`,
        value: `v${i}`,
      }));
      const { blocks, warnings } = toSlackBlocks({
        $type: "Select",
        options,
        $action: { type: "pick" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackStaticSelectElement;
      expect(element.options).toHaveLength(SELECT_OPTION_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Select",
        detail: `options were clamped to ${SELECT_OPTION_CAP} entries.`,
      });
    });

    it("does not dispatch a prop array through Symbol.species", () => {
      let dispatches = 0;
      const injected = Array.from(
        { length: SELECT_OPTION_CAP + 1 },
        (_, i) => ({ label: `injected-${i}`, value: `injected-${i}` }),
      );
      const { blocks, warnings } = toSlackBlocks({
        $type: "Select",
        options: hostileSpecies(
          [{ label: "kept", value: "kept" }],
          injected,
          () => {
            dispatches += 1;
          },
        ),
        $action: { type: "pick" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackStaticSelectElement;
      expect(element.options).toEqual([
        { text: { type: "plain_text", text: "kept" }, value: "kept" },
      ]);
      expect(dispatches).toBe(0);
      expect(warnings).toEqual([]);
    });

    it(`clamps an option label to ${INTERACTIVE_TEXT_CAP} characters and warns`, () => {
      const longLabel = "y".repeat(90);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Select",
        options: [{ label: longLabel, value: "v" }],
        $action: { type: "pick" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackStaticSelectElement;
      expect(element.options[0]?.text.text).toBe(
        "y".repeat(INTERACTIVE_TEXT_CAP),
      );
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Select",
        detail: `option label was clamped to ${INTERACTIVE_TEXT_CAP} characters.`,
      });
    });

    it(`clamps the placeholder to ${PLACEHOLDER_TEXT_CAP} characters and warns`, () => {
      const placeholder = "p".repeat(PLACEHOLDER_TEXT_CAP + 20);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Select",
        placeholder,
        options: [{ label: "A", value: "a" }],
        $action: { type: "pick" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackStaticSelectElement;
      expect(element.placeholder?.text).toHaveLength(PLACEHOLDER_TEXT_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Select",
        detail: `placeholder was clamped to ${PLACEHOLDER_TEXT_CAP} characters.`,
      });
    });
  });

  describe("Input", () => {
    it("preserves an explicitly optional input in Slack", () => {
      const { blocks } = toSlackBlocks(
        {
          $type: "Input",
          name: "notes",
          label: "Notes",
          required: false,
        },
        { surface: "modal" },
      );

      expect(blocks[0]).toMatchObject({
        type: "input",
        optional: true,
      });
    });

    it.each([
      { label: "explicitly required", props: { required: true } },
      { label: "required omitted", props: {} },
    ])("keeps existing behavior when $label", ({ props }) => {
      const { blocks } = toSlackBlocks(
        {
          $type: "Input",
          name: "notes",
          label: "Notes",
          ...props,
        },
        { surface: "modal" },
      );

      expect(blocks[0]).toMatchObject({ type: "input" });
      expect(blocks[0]).not.toHaveProperty("optional");
    });

    it.each([undefined, false])(
      "enables Enter actions for an actionable single-line input (multiline: %s)",
      (multiline) => {
        const { blocks, warnings } = toSlackBlocks(
          {
            $type: "Input",
            label: "Notes",
            multiline,
            $action: { type: "save_note" },
          },
          { surface: "modal" },
        );

        expect(warnings).toEqual([]);
        expect(blocks[0]).toMatchObject({
          type: "input",
          dispatch_action: true,
          element: {
            action_id: "save_note",
            dispatch_action_config: {
              trigger_actions_on: ["on_enter_pressed"],
            },
          },
        });
      },
    );

    it("enables Enter actions when multiline is ignored for a number input", () => {
      const { blocks, warnings } = toSlackBlocks(
        {
          $type: "Input",
          inputType: "number",
          multiline: true,
          $action: { type: "save_quantity" },
        },
        { surface: "modal" },
      );

      expect(warnings).toEqual([]);
      expect(blocks[0]).toMatchObject({
        type: "input",
        dispatch_action: true,
        element: {
          action_id: "save_quantity",
          dispatch_action_config: {
            trigger_actions_on: ["on_enter_pressed"],
          },
        },
      });
      expect((blocks[0] as SlackInputBlock).element).not.toHaveProperty(
        "multiline",
      );
    });

    it.each([undefined, null, {}, { type: "" }, { type: 42 }])(
      "keeps an input without an actionable type passive: %j",
      ($action) => {
        const { blocks } = toSlackBlocks(
          { $type: "Input", label: "Notes", $action },
          { surface: "modal" },
        );
        expect(blocks[0]).not.toHaveProperty("dispatch_action");
        expect((blocks[0] as SlackInputBlock).element).not.toHaveProperty(
          "dispatch_action_config",
        );
      },
    );

    it.each(["Form", "Card"])(
      "keeps %s inputs passive without disabling subsequent standalone inputs",
      ($type) => {
        const input = {
          $type: "Input",
          label: "Notes",
          $action: { type: "notes" },
        };
        const { blocks } = toSlackBlocks(
          {
            $type: "Col",
            children: [
              {
                $type,
                ...($type === "Form"
                  ? { $action: { type: "save" } }
                  : {
                      asForm: true,
                      confirm: { label: "Save", $action: { type: "save" } },
                    }),
                children: { $type: "Col", children: input },
              },
              input,
            ],
          },
          { surface: "modal" },
        );
        const inputs = blocks.filter((block) => block.type === "input");

        expect(inputs).toHaveLength(2);
        expect(inputs[0]).not.toHaveProperty("dispatch_action");
        expect(inputs[0]!.element).not.toHaveProperty("dispatch_action_config");
        expect(inputs[1]).toMatchObject({
          dispatch_action: true,
          element: {
            dispatch_action_config: {
              trigger_actions_on: ["on_enter_pressed"],
            },
          },
        });
        expect(blocks[1]).toMatchObject({
          type: "actions",
          elements: [{ action_id: "save" }],
        });
      },
    );
    it("keeps number text and drops the omitted password's field fallback", () => {
      const { blocks, warnings } = toSlackBlocks([
        {
          $type: "Input",
          name: "quantity",
          inputType: "number",
          defaultValue: "2.5",
          $action: { type: "edit_quantity" },
        },
        {
          $type: "Input",
          name: "password",
          label: "Password",
          inputType: "password",
          defaultValue: "secret",
        },
        {
          $type: "Button",
          label: "Submit",
          $action: {
            type: "submit",
            quantity: { $field: "quantity" },
            password: { $field: "password", fallback: "secret" },
          },
        },
      ]);
      expect(blocks[0]).toMatchObject({
        type: "input",
        element: { type: "plain_text_input", initial_value: "2.5" },
      });
      expect(blocks[1]).toEqual({
        type: "context",
        elements: [
          { type: "mrkdwn", text: "Password input omitted on Slack." },
        ],
      });
      expect(blocks.filter((block) => block.type === "input")).toHaveLength(1);
      expect(JSON.stringify(blocks)).not.toContain("secret");
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Input",
        detail: "Password input was replaced by a Slack omission note.",
      });
      const button = blocks[2];
      const numberInput = blocks[0];
      if (
        button?.type !== "actions" ||
        button.elements[0]?.type !== "button" ||
        numberInput?.type !== "input" ||
        !numberInput.block_id
      ) {
        throw new Error("Expected a named number input and submit button");
      }
      expect(
        decodeBlockAction(button.elements[0], {
          [numberInput.block_id]: {
            edit_quantity: { type: "plain_text_input", value: "3.5" },
          },
        }),
      ).toEqual({
        type: "submit",
        quantity: "3.5",
      });
    });

    it("drops nested password fallbacks from button values", () => {
      const { blocks } = toSlackBlocks({
        $type: "Col",
        children: [
          {
            $type: "Input",
            name: "password",
            inputType: "password",
          },
          {
            $type: "Button",
            label: "Submit",
            $action: {
              type: "submit",
              fields: [
                { password: { $field: "password", fallback: "secret" } },
              ],
            },
          },
        ],
      });
      expect(JSON.stringify(blocks)).not.toContain("secret");
    });

    it("drops a button value that nests a password reference past the traversal limit", () => {
      let nested: unknown = { $field: "password", fallback: "secret" };
      for (let depth = 0; depth <= MAX_TRAVERSAL_DEPTH; depth++) {
        nested = { nested };
      }
      const { blocks, warnings } = toSlackBlocks({
        $type: "Col",
        children: [
          { $type: "Input", name: "password", inputType: "password" },
          {
            $type: "Button",
            label: "Submit",
            $action: { type: "submit", nested },
          },
        ],
      });
      expect(JSON.stringify(blocks)).not.toContain("secret");
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Button",
        detail:
          "value was dropped because the action payload could not be serialized.",
      });
      const button = blocks[1];
      if (button?.type !== "actions" || button.elements[0]?.type !== "button") {
        throw new Error("Expected a submit button");
      }
      expect(button.elements[0].value).toBeUndefined();
    });

    it("carries a named control in its block_id", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Input",
        name: "email",
        label: "Email",
      });
      expect(blocks[0]).toMatchObject({
        type: "input",
        block_id: `aui:0:${JSON.stringify([["action", "email"]])}`,
      });
      expect(warnings).toEqual([]);
    });

    it("warns when a name cannot fit in Slack's block_id limit", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Input",
        name: "n".repeat(250),
        label: "Name",
      });
      expect(blocks[0]).not.toHaveProperty("block_id");
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Input",
        detail:
          "name could not be mapped because its Slack block_id exceeded 255 characters.",
      });
    });

    it("wraps a plain_text_input element, passing multiline through", () => {
      const { blocks } = toSlackBlocks({
        $type: "Input",
        label: "Notes",
        placeholder: "Type here",
        multiline: true,
        $action: { type: "notes" },
      });
      expect(blocks[0]).toEqual({
        type: "input",
        label: { type: "plain_text", text: "Notes" },
        element: {
          type: "plain_text_input",
          action_id: "notes",
          multiline: true,
          placeholder: { type: "plain_text", text: "Type here" },
        },
      });
    });

    it("omits multiline when not set", () => {
      const { blocks } = toSlackBlocks({
        $type: "Input",
        label: "Name",
        $action: { type: "name" },
      });
      expect((blocks[0] as SlackInputBlock).element).not.toHaveProperty(
        "multiline",
      );
    });

    it("omits multiline for a number input", () => {
      const { blocks } = toSlackBlocks({
        $type: "Input",
        inputType: "number",
        multiline: true,
      });
      expect((blocks[0] as SlackInputBlock).element).not.toHaveProperty(
        "multiline",
      );
    });

    it("sets initial_value from a non-empty defaultValue", () => {
      const { blocks } = toSlackBlocks({
        $type: "Input",
        label: "Notes",
        defaultValue: "Draft reply",
      });
      expect((blocks[0] as SlackInputBlock).element.initial_value).toBe(
        "Draft reply",
      );
    });

    it("omits initial_value when defaultValue is empty", () => {
      const { blocks } = toSlackBlocks({
        $type: "Input",
        label: "Notes",
        defaultValue: "",
      });
      expect((blocks[0] as SlackInputBlock).element).not.toHaveProperty(
        "initial_value",
      );
    });

    it(`clamps label to ${INPUT_LABEL_CAP} and placeholder to ${PLACEHOLDER_TEXT_CAP} characters, warning on each`, () => {
      const label = "l".repeat(INPUT_LABEL_CAP + 10);
      const placeholder = "p".repeat(PLACEHOLDER_TEXT_CAP + 10);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Input",
        label,
        placeholder,
        $action: { type: "notes" },
      });
      const input = blocks[0] as SlackInputBlock;
      expect(input.label.text).toHaveLength(INPUT_LABEL_CAP);
      expect(input.element.placeholder?.text).toHaveLength(
        PLACEHOLDER_TEXT_CAP,
      );
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Input",
        detail: `label was clamped to ${INPUT_LABEL_CAP} characters.`,
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Input",
        detail: `placeholder was clamped to ${PLACEHOLDER_TEXT_CAP} characters.`,
      });
    });
  });

  describe("DatePicker", () => {
    it("sets initial_date from value", () => {
      const { blocks } = toSlackBlocks({
        $type: "DatePicker",
        value: "2026-07-15",
        $action: { type: "pick_date" },
      });
      expect(blocks[0]).toEqual({
        type: "actions",
        elements: [
          {
            type: "datepicker",
            action_id: "pick_date",
            initial_date: "2026-07-15",
          },
        ],
      });
    });

    it("omits initial_date when value is absent", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "DatePicker",
        $action: { type: "pick_date" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).not.toHaveProperty(
        "initial_date",
      );
      expect(warnings).toEqual([]);
    });

    it("drops a value that does not match YYYY-MM-DD and warns", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "DatePicker",
        value: "07/15/2026",
        $action: { type: "pick_date" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).not.toHaveProperty(
        "initial_date",
      );
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "DatePicker",
        detail: "value did not match the YYYY-MM-DD format and was dropped.",
      });
    });
  });

  describe("Slider", () => {
    it("renders a number input block with its numeric bounds", () => {
      const { blocks } = toSlackBlocks({
        $type: "Slider",
        label: "Quantity",
        min: 1,
        max: 12,
        step: 0.5,
        defaultValue: 3.5,
        $action: { type: "set_quantity" },
      });

      expect(blocks).toEqual([
        {
          type: "input",
          label: { type: "plain_text", text: "Quantity" },
          element: {
            type: "number_input",
            action_id: "set_quantity",
            min_value: 1,
            max_value: 12,
            initial_value: 3.5,
            is_decimal_allowed: true,
          },
        },
      ]);
    });

    it.each([
      ["minimum", { min: 0.5, max: 2, step: 1 }],
      ["maximum", { min: 0, max: 2.5 }],
      ["default value", { min: 0, max: 2, step: 1, defaultValue: 0.5 }],
    ])("allows decimals when the %s is fractional", (_property, values) => {
      const { blocks } = toSlackBlocks({
        $type: "Slider",
        label: "Quantity",
        ...values,
      });

      expect(blocks[0]).toMatchObject({
        element: { type: "number_input", is_decimal_allowed: true },
      });
    });

    it("uses the same input block when nested in a Form", () => {
      const { blocks } = toSlackBlocks({
        $type: "Form",
        children: { $type: "Slider", label: "Quantity", min: 1, max: 12 },
      });

      expect(blocks[0]).toMatchObject({
        type: "input",
        element: { type: "number_input", min_value: 1, max_value: 12 },
      });
    });
  });

  // Slack requires at least one character in a text object: https://docs.slack.dev/reference/block-kit/composition-objects/text-object
  it.each([
    [
      "placeholder",
      { $type: "Input", placeholder: "Delivery note", name: "note" },
      "Delivery note",
    ],
    ["name", { $type: "Input", label: "", name: "note" }, "note"],
    ["component", { $type: "Input" }, "Input"],
    ["name", { $type: "Slider", min: 0, max: 5, name: "guests" }, "guests"],
    ["component", { $type: "Slider", min: 0, max: 5 }, "Slider"],
  ])("labels an unlabeled control by its %s: %j", (_source, control, label) => {
    const { blocks, warnings } = toSlackBlocks(control);

    expect(blocks[0]).toMatchObject({
      type: "input",
      label: { type: "plain_text", text: label },
    });
    expect(warnings).toEqual([]);
  });

  describe("Checkbox", () => {
    it("drops a checkbox whose name is longer than 150 characters", () => {
      const checkbox = (name: string) => ({
        $type: "Checkbox",
        label: "Agree",
        name,
        $action: { type: "toggle" },
      });
      const kept = toSlackBlocks(checkbox("n".repeat(150)));
      expect(
        (kept.blocks[0] as SlackActionsBlock)
          .elements[0] as SlackCheckboxesElement,
      ).toMatchObject({
        options: [{ value: "n".repeat(150) }],
      });
      const dropped = toSlackBlocks(checkbox("n".repeat(151)));
      expect(dropped.blocks).toEqual([]);
      expect(dropped.warnings).toEqual([
        {
          code: "dropped",
          component: "Checkbox",
          detail:
            "checkbox was dropped because its name is longer than 150 characters.",
        },
      ]);
    });

    it("emits a single-option checkboxes element", () => {
      const { blocks } = toSlackBlocks({
        $type: "Checkbox",
        label: "Agree",
        name: "agree",
        $action: { type: "toggle" },
      });
      expect(blocks[0]).toEqual({
        type: "actions",
        block_id: `aui:0:${JSON.stringify([["toggle", "agree", "Checkbox"]])}`,
        elements: [
          {
            type: "checkboxes",
            action_id: "toggle",
            options: [
              { text: { type: "plain_text", text: "Agree" }, value: "agree" },
            ],
          },
        ],
      });
      const block = blocks[0];
      if (block?.type !== "actions" || !block.block_id) {
        throw new Error("Expected a named checkbox block");
      }
      const checkbox = block.elements[0];
      if (checkbox?.type !== "checkboxes") {
        throw new Error("Expected a checkbox");
      }
      for (const [selectedOptions, expected] of [
        [[], []],
        [checkbox.options, ["agree"]],
      ] as const) {
        expect(
          decodeBlockAction({
            type: "checkboxes",
            block_id: block.block_id,
            action_id: checkbox.action_id,
            selected_options: selectedOptions,
          }),
        ).toEqual({ type: "toggle", $input: expected });
      }
    });

    it("falls back to the label as the option value when name is absent", () => {
      const { blocks } = toSlackBlocks({
        $type: "Checkbox",
        label: "Agree",
        $action: { type: "toggle" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        options: [{ value: "Agree" }],
      });
    });

    it("emits initial_options with its single option when defaultChecked is true", () => {
      const { blocks } = toSlackBlocks({
        $type: "Checkbox",
        label: "Agree",
        name: "agree",
        defaultChecked: true,
        $action: { type: "toggle" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackCheckboxesElement;
      expect(element.initial_options).toEqual([
        { text: { type: "plain_text", text: "Agree" }, value: "agree" },
      ]);
    });

    it("omits initial_options when defaultChecked is absent or false", () => {
      const { blocks } = toSlackBlocks({
        $type: "Checkbox",
        label: "Agree",
        $action: { type: "toggle" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).not.toHaveProperty(
        "initial_options",
      );
    });

    it("maps a switch like a checkbox", () => {
      const { blocks } = toSlackBlocks({
        $type: "Checkbox",
        label: "Agree",
        variant: "switch",
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        type: "checkboxes",
        options: [{ value: "Agree" }],
      });
    });
  });

  describe("RadioGroup", () => {
    it("maps option descriptions to Slack option descriptions", () => {
      const { blocks } = toSlackBlocks({
        $type: "RadioGroup",
        options: [
          {
            label: "Free",
            description: "For personal projects",
            value: "free",
          },
        ],
      });

      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        options: [
          {
            description: { type: "plain_text", text: "For personal projects" },
          },
        ],
      });
    });

    it("names RadioGroup when the same option loss happens there", () => {
      const { warnings } = toSlackBlocks({
        $type: "RadioGroup",
        options: [{ label: "ok", value: "a" }, { label: "bad" }],
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "RadioGroup",
        detail: "1 option was dropped for want of a string label and value.",
      });
    });

    const options = [
      { label: "Small", value: "s" },
      { label: "Large", value: "l" },
    ];

    it("sets initial_option from a matching value prop", () => {
      const { blocks } = toSlackBlocks({
        $type: "RadioGroup",
        options,
        value: "l",
        $action: { type: "size" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        initial_option: { value: "l" },
      });
    });

    it("sets initial_option from a matching defaultValue prop", () => {
      const { blocks } = toSlackBlocks({
        $type: "RadioGroup",
        options,
        defaultValue: "s",
        $action: { type: "size" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).toMatchObject({
        initial_option: { value: "s" },
      });
    });

    it("omits initial_option when nothing matches", () => {
      const { blocks } = toSlackBlocks({
        $type: "RadioGroup",
        options,
        $action: { type: "size" },
      });
      expect((blocks[0] as SlackActionsBlock).elements[0]).not.toHaveProperty(
        "initial_option",
      );
    });

    it(`clamps options past ${RADIO_OPTION_CAP} entries and warns`, () => {
      const manyOptions = Array.from(
        { length: RADIO_OPTION_CAP + 3 },
        (_, i) => ({ label: `L${i}`, value: `v${i}` }),
      );
      const { blocks, warnings } = toSlackBlocks({
        $type: "RadioGroup",
        options: manyOptions,
        $action: { type: "size" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackRadioButtonsElement;
      expect(element.options).toHaveLength(RADIO_OPTION_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "RadioGroup",
        detail: `options were clamped to ${RADIO_OPTION_CAP} entries.`,
      });
    });
  });

  describe("CheckboxGroup", () => {
    const options = [
      { label: "Small", value: "s" },
      { label: "Large", value: "l" },
    ];

    it("drops progress without changing the checkboxes", () => {
      const base = { $type: "CheckboxGroup", options, defaultValue: ["l"] };
      expect(toSlackBlocks({ ...base, progress: true })).toEqual(
        toSlackBlocks(base),
      );
    });

    it("emits a multi-option checkboxes element", () => {
      const { blocks } = toSlackBlocks({
        $type: "CheckboxGroup",
        options,
        $action: { type: "sizes" },
      });
      expect(blocks[0]).toEqual({
        type: "actions",
        elements: [
          {
            type: "checkboxes",
            action_id: "sizes",
            options: [
              { text: { type: "plain_text", text: "Small" }, value: "s" },
              { text: { type: "plain_text", text: "Large" }, value: "l" },
            ],
          },
        ],
      });
    });

    it("sets initial_options from matching defaultValue entries", () => {
      const { blocks } = toSlackBlocks({
        $type: "CheckboxGroup",
        options,
        defaultValue: ["l", "missing"],
        $action: { type: "sizes" },
      });
      expect(
        ((blocks[0] as SlackActionsBlock).elements[0] as SlackCheckboxesElement)
          .initial_options,
      ).toEqual([{ text: { type: "plain_text", text: "Large" }, value: "l" }]);

      const { blocks: withoutInitialOptions } = toSlackBlocks({
        $type: "CheckboxGroup",
        options,
        defaultValue: ["missing"],
        $action: { type: "sizes" },
      });
      expect(
        (withoutInitialOptions[0] as SlackActionsBlock).elements[0],
      ).not.toHaveProperty("initial_options");
    });

    it("names CheckboxGroup when malformed options are dropped", () => {
      const { warnings } = toSlackBlocks({
        $type: "CheckboxGroup",
        options: [{ label: "ok", value: "a" }, { label: "bad" }],
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "CheckboxGroup",
        detail: "1 option was dropped for want of a string label and value.",
      });
    });

    it(`clamps options past ${CHECKBOX_OPTION_CAP} entries and warns`, () => {
      const manyOptions = Array.from(
        { length: CHECKBOX_OPTION_CAP + 3 },
        (_, i) => ({ label: `L${i}`, value: `v${i}` }),
      );
      const { blocks, warnings } = toSlackBlocks({
        $type: "CheckboxGroup",
        options: manyOptions,
        $action: { type: "sizes" },
      });
      const element = (blocks[0] as SlackActionsBlock)
        .elements[0] as SlackCheckboxesElement;
      expect(element.options).toHaveLength(CHECKBOX_OPTION_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "CheckboxGroup",
        detail: `options were clamped to ${CHECKBOX_OPTION_CAP} entries.`,
      });
    });
  });

  describe("interactive grouping", () => {
    it("groups consecutive interactive siblings into one actions block, split by a non-interactive sibling", () => {
      const root = [
        { $type: "Button", label: "A", $action: { type: "a" } },
        {
          $type: "Select",
          options: [{ label: "X", value: "x" }],
          $action: { type: "b" },
        },
        {
          $type: "CheckboxGroup",
          options: [{ label: "Y", value: "y" }],
          $action: { type: "checkbox" },
        },
        { $type: "Text", value: "gap" },
        { $type: "Button", label: "C", $action: { type: "c" } },
      ];
      const { blocks } = toSlackBlocks(root);
      expect(blocks).toHaveLength(3);
      expect(blocks[0]).toMatchObject({
        type: "actions",
        elements: [
          { type: "button" },
          { type: "static_select" },
          { type: "checkboxes" },
        ],
      });
      expect(blocks[1]).toMatchObject({ type: "section" });
      expect(blocks[2]).toMatchObject({
        type: "actions",
        elements: [{ type: "button" }],
      });
    });

    it(`splits an actions block past the ${ACTIONS_ELEMENT_CAP}-element cap`, () => {
      const total = ACTIONS_ELEMENT_CAP + 5;
      const buttons = Array.from({ length: total }, (_, i) => ({
        $type: "Button",
        label: `B${i}`,
        $action: { type: `b${i}` },
      }));
      const { blocks, warnings } = toSlackBlocks(buttons);
      expect(blocks).toHaveLength(2);
      expect((blocks[0] as SlackActionsBlock).elements).toHaveLength(
        ACTIONS_ELEMENT_CAP,
      );
      expect((blocks[1] as SlackActionsBlock).elements).toHaveLength(
        total - ACTIONS_ELEMENT_CAP,
      );
      expect(warnings).toEqual([]);
    });
  });

  describe("Alert", () => {
    it("renders the info tone by default", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Alert",
        title: "Heads up",
        description: "Something happened.",
      });
      expect(blocks).toEqual([
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "ℹ️ *Heads up*" }],
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: "Something happened." },
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "fallback",
          component: "Alert",
          detail: "Alert was rendered with message-surface fallback blocks.",
        },
      ]);
    });

    it("renders the success tone emoji", () => {
      const { blocks } = toSlackBlocks({
        $type: "Alert",
        title: "Done",
        tone: "success",
      });
      expect(blocks[0]).toEqual({
        type: "context",
        elements: [{ type: "mrkdwn", text: "✅ *Done*" }],
      });
    });

    it("renders the warning tone emoji", () => {
      const { blocks } = toSlackBlocks({
        $type: "Alert",
        title: "Careful",
        tone: "warning",
      });
      expect(blocks[0]).toEqual({
        type: "context",
        elements: [{ type: "mrkdwn", text: "⚠️ *Careful*" }],
      });
    });

    it("renders the danger tone emoji", () => {
      const { blocks } = toSlackBlocks({
        $type: "Alert",
        title: "Stop",
        tone: "danger",
      });
      expect(blocks[0]).toEqual({
        type: "context",
        elements: [{ type: "mrkdwn", text: "🛑 *Stop*" }],
      });
    });

    it("renders just the emoji when no title is given", () => {
      const { blocks } = toSlackBlocks({
        $type: "Alert",
        description: "No title here.",
      });
      expect(blocks[0]).toEqual({
        type: "context",
        elements: [{ type: "mrkdwn", text: "ℹ️" }],
      });
    });

    it("renders a native alert block on the modal surface, joining title and description", () => {
      const { blocks, warnings } = toSlackBlocks(
        {
          $type: "Alert",
          title: "Heads up",
          description: "Something happened.",
        },
        { surface: "modal" },
      );
      expect(blocks).toEqual([
        {
          type: "alert",
          text: { type: "mrkdwn", text: "Heads up\nSomething happened." },
          level: "info",
        },
      ]);
      expect(warnings).toEqual([]);
    });

    it("maps the danger tone to the error level on the modal surface", () => {
      const { blocks } = toSlackBlocks(
        { $type: "Alert", title: "Stop", tone: "danger" },
        { surface: "modal" },
      );
      expect(blocks).toEqual([
        {
          type: "alert",
          text: { type: "mrkdwn", text: "Stop" },
          level: "error",
        },
      ]);
    });

    it("maps the success and warning tones to like-named levels on the modal surface", () => {
      const { blocks: successBlocks } = toSlackBlocks(
        { $type: "Alert", title: "Done", tone: "success" },
        { surface: "modal" },
      );
      expect((successBlocks[0] as SlackAlertBlock).level).toBe("success");

      const { blocks: warningBlocks } = toSlackBlocks(
        { $type: "Alert", title: "Careful", tone: "warning" },
        { surface: "modal" },
      );
      expect((warningBlocks[0] as SlackAlertBlock).level).toBe("warning");
    });

    it(`clamps modal alert text to ${ALERT_TEXT_CAP} characters and warns`, () => {
      const description = "d".repeat(ALERT_TEXT_CAP + 50);
      const { blocks, warnings } = toSlackBlocks(
        { $type: "Alert", description },
        { surface: "modal" },
      );
      expect((blocks[0] as SlackAlertBlock).text.text).toHaveLength(
        ALERT_TEXT_CAP,
      );
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Alert",
        detail: `text was clamped to ${ALERT_TEXT_CAP} characters.`,
      });
    });

    it("keeps the message-surface fallback unchanged when the surface is explicitly set to message", () => {
      const { blocks, warnings } = toSlackBlocks(
        {
          $type: "Alert",
          title: "Heads up",
          description: "Something happened.",
        },
        { surface: "message" },
      );
      expect(blocks).toEqual([
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "ℹ️ *Heads up*" }],
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: "Something happened." },
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "fallback",
          component: "Alert",
          detail: "Alert was rendered with message-surface fallback blocks.",
        },
      ]);
    });
  });

  describe("Card", () => {
    it("keeps numeric body and subtext values", () => {
      const { blocks } = toSlackBlocks({
        $type: "Card",
        children: [
          { $type: "Text", value: 42 },
          { $type: "Caption", value: 7 },
        ],
      });
      const card = blocks[0] as SlackCardBlock;
      expect([card.body?.text, card.subtext?.text]).toEqual(["42", "7"]);
    });

    it("uses the confirm action for an asForm card when both actions exist", () => {
      const { blocks } = toSlackBlocks({
        $type: "Card",
        asForm: true,
        $action: { type: "card_submit" },
        confirm: { label: "Save", $action: { type: "confirm_submit" } },
      });
      expect((blocks[0] as SlackCardBlock).actions).toEqual([
        expect.objectContaining({
          action_id: "confirm_submit",
          style: "primary",
        }),
      ]);
    });

    it("uses the card action on a confirm footer without an action", () => {
      const { blocks } = toSlackBlocks({
        $type: "Card",
        asForm: true,
        $action: { type: "card_submit" },
        confirm: { label: "Save" },
      });
      expect((blocks[0] as SlackCardBlock).actions).toEqual([
        expect.objectContaining({ action_id: "card_submit", style: "primary" }),
      ]);
    });

    it("adds a Submit button for an asForm card without a confirm footer", () => {
      const { blocks } = toSlackBlocks({
        $type: "Card",
        asForm: true,
        $action: { type: "card_submit" },
      });
      expect((blocks[0] as SlackCardBlock).actions).toEqual([
        expect.objectContaining({
          text: { type: "plain_text", text: "Submit" },
          action_id: "card_submit",
          style: "primary",
        }),
      ]);
    });

    it("puts an asForm card's Submit button before its cancel footer", () => {
      const { blocks } = toSlackBlocks({
        $type: "Card",
        asForm: true,
        $action: { type: "card_submit" },
        cancel: { label: "Discard", $action: { type: "discard" } },
      });
      expect((blocks[0] as SlackCardBlock).actions).toEqual([
        expect.objectContaining({
          text: { type: "plain_text", text: "Submit" },
          action_id: "card_submit",
          style: "primary",
        }),
        expect.objectContaining({
          text: { type: "plain_text", text: "Discard" },
          action_id: "discard",
        }),
      ]);
    });

    it("keeps non-form card actions and actionless form cards unchanged", () => {
      const nonForm = toSlackBlocks({
        $type: "Card",
        title: "Plain",
        $action: { type: "ignored" },
      });
      const actionlessForm = toSlackBlocks({
        $type: "Card",
        title: "Plain",
        asForm: true,
      });
      expect(nonForm.blocks).toEqual(actionlessForm.blocks);
      expect((nonForm.blocks[0] as SlackCardBlock).actions).toBeUndefined();
    });

    it("adds the asForm card Submit button after inline children", () => {
      const { blocks } = toSlackBlocks({
        $type: "Card",
        asForm: true,
        $action: { type: "card_submit" },
        children: { $type: "Fact", label: "Status", value: "Ready" },
      });
      expect(blocks).toEqual([
        {
          type: "section",
          fields: [{ type: "mrkdwn", text: "*Status*\nReady" }],
        },
        {
          type: "actions",
          elements: [
            expect.objectContaining({
              text: { type: "plain_text", text: "Submit" },
              action_id: "card_submit",
            }),
          ],
        },
      ]);
    });

    it("keeps the Submit button on a clean carousel card", () => {
      const { blocks } = toSlackBlocks({
        $type: "Carousel",
        children: [
          { $type: "Card", asForm: true, $action: { type: "submit" } },
        ],
      });
      expect((blocks[0] as SlackCarouselBlock).elements[0]?.actions).toEqual([
        expect.objectContaining({ action_id: "submit", style: "primary" }),
      ]);
    });

    it("reports a form card's Submit button lost in a carousel reshape", () => {
      const { warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Plan",
            asForm: true,
            $action: { type: "submit" },
            children: { $type: "Fact", label: "Price", value: "$10" },
          },
        ],
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Card",
        detail: "A reshaped carousel card's controls were dropped.",
      });
    });

    it("reports a nested form card's Submit button lost in a carousel reshape", () => {
      const { warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Plan",
            children: {
              $type: "Col",
              children: {
                $type: "Card",
                asForm: true,
                $action: { type: "submit" },
              },
            },
          },
        ],
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Card",
        detail: "A reshaped carousel card's controls were dropped.",
      });
    });

    it(`drops a hero image whose URL is longer than ${IMAGE_URL_CAP} characters and clamps its alt text`, () => {
      const longUrl = `https://x/${"y".repeat(IMAGE_URL_CAP)}`;
      const { blocks, warnings } = toSlackBlocks([
        {
          $type: "Card",
          title: "Too long",
          children: [{ $type: "Image", src: longUrl, alt: "Package" }],
        },
        {
          $type: "Card",
          title: "Long alt",
          children: [
            {
              $type: "Image",
              src: "https://x/y.png",
              alt: "a".repeat(IMAGE_ALT_TEXT_CAP + 1),
            },
          ],
        },
      ]);
      expect(blocks).toEqual([
        { type: "card", title: { type: "mrkdwn", text: "Too long" } },
        {
          type: "card",
          hero_image: {
            type: "image",
            image_url: "https://x/y.png",
            alt_text: "a".repeat(IMAGE_ALT_TEXT_CAP),
          },
          title: { type: "mrkdwn", text: "Long alt" },
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Card",
          detail: `hero image was dropped because its URL is longer than ${IMAGE_URL_CAP} characters.`,
        },
        {
          code: "clamped",
          component: "Card",
          detail: `hero image alt text was clamped to ${IMAGE_ALT_TEXT_CAP} characters.`,
        },
      ]);
    });

    it("drops a card whose only content is a hero image with an overlong URL", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        children: [
          {
            $type: "Image",
            src: `https://x/${"y".repeat(IMAGE_URL_CAP)}`,
            alt: "Package",
          },
        ],
      });
      expect(blocks).toEqual([]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Card",
          detail: `hero image was dropped because its URL is longer than ${IMAGE_URL_CAP} characters.`,
        },
        {
          code: "dropped",
          component: "Card",
          detail:
            "A card with none of hero_image, title, body, or actions was dropped.",
        },
      ]);
    });

    it("reports an overlong image once when the card renders inline", () => {
      const longUrl = `https://x/${"y".repeat(IMAGE_URL_CAP)}`;
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        title: "Inline",
        children: [
          { $type: "Image", src: longUrl, alt: "Package" },
          { $type: "Text", value: "One" },
          { $type: "Text", value: "Two" },
        ],
      });
      expect(blocks.some((block) => block.type === "image")).toBe(false);
      expect(
        warnings.filter((warning) => warning.detail.includes("URL")),
      ).toEqual([
        {
          code: "dropped",
          component: "Image",
          detail: `image was dropped because its URL is longer than ${IMAGE_URL_CAP} characters.`,
        },
      ]);
    });

    it("maps a clean card into a native card block with title, hero image, body, subtext, and actions", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        title: "Order #42",
        confirm: { label: "Ship", $action: { type: "ship" } },
        cancel: { label: "Cancel", $action: { type: "cancel" } },
        children: [
          { $type: "Image", src: "https://x/y.png", alt: "Package" },
          { $type: "Text", value: "Shipped" },
          { $type: "Caption", value: "Updated just now" },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "card",
          hero_image: {
            type: "image",
            image_url: "https://x/y.png",
            alt_text: "Package",
          },
          title: { type: "mrkdwn", text: "Order #42" },
          body: { type: "mrkdwn", text: "Shipped" },
          subtext: { type: "mrkdwn", text: "Updated just now" },
          actions: [
            {
              type: "button",
              text: { type: "plain_text", text: "Ship" },
              action_id: "ship",
              style: "primary",
            },
            {
              type: "button",
              text: { type: "plain_text", text: "Cancel" },
              action_id: "cancel",
            },
          ],
        },
      ]);
      expect(warnings).toEqual([]);
    });

    it("maps the _type/_action spelling models emit like the $ spelling", () => {
      const card = (spelling: "$" | "_") => ({
        [`${spelling}type`]: "Card",
        title: "Order #42",
        confirm: { label: "Ship", [`${spelling}action`]: { type: "ship" } },
        cancel: { label: "Cancel", [`${spelling}action`]: { type: "cancel" } },
        children: [{ [`${spelling}type`]: "Text", value: "Shipped" }],
      });
      const model = toSlackBlocks(card("_"));
      expect(model).toEqual(toSlackBlocks(card("$")));
      expect(model.blocks).toContainEqual(
        expect.objectContaining({
          actions: [
            expect.objectContaining({ action_id: "ship" }),
            expect.objectContaining({ action_id: "cancel" }),
          ],
        }),
      );
    });

    it("maps confirm/cancel to the actions array directly, without a title or body", () => {
      const { blocks } = toSlackBlocks({
        $type: "Card",
        confirm: { label: "Yes", $action: { type: "confirm_yes" } },
        cancel: { label: "No", $action: { type: "confirm_no" } },
      });
      expect(blocks).toEqual([
        {
          type: "card",
          actions: [
            {
              type: "button",
              text: { type: "plain_text", text: "Yes" },
              action_id: "confirm_yes",
              style: "primary",
            },
            {
              type: "button",
              text: { type: "plain_text", text: "No" },
              action_id: "confirm_no",
            },
          ],
        },
      ]);
    });

    it("falls back to a header and inline sequence when content does not fit the card shape", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        title: "Order #42",
        children: [
          { $type: "Text", value: "Shipped" },
          { $type: "Fact", label: "Carrier", value: "UPS" },
        ],
      });
      expect(blocks).toEqual([
        { type: "header", text: { type: "plain_text", text: "Order #42" } },
        { type: "section", text: { type: "mrkdwn", text: "Shipped" } },
        {
          type: "section",
          fields: [{ type: "mrkdwn", text: "*Carrier*\nUPS" }],
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "fallback",
          component: "Card",
          detail:
            "A card with content beyond hero_image, body, subtext, and actions was rendered inline.",
        },
      ]);
    });

    it("falls back when a second Image cannot fit the single hero_image slot", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        title: "Gallery",
        children: [
          { $type: "Image", src: "https://x/1.png", alt: "One" },
          { $type: "Image", src: "https://x/2.png", alt: "Two" },
        ],
      });
      expect(blocks[0]).toMatchObject({ type: "header" });
      expect(warnings).toContainEqual({
        code: "fallback",
        component: "Card",
        detail:
          "A card with content beyond hero_image, body, subtext, and actions was rendered inline.",
      });
    });

    it("falls back inline when the converted card content overflows the surface block budget", () => {
      const headers = Array.from({ length: MESSAGE_BLOCK_CAP + 1 }, (_, i) => ({
        $type: "Header",
        text: `H${i}`,
      }));
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        title: "Big",
        children: headers,
      });
      expect(blocks[0]).toEqual({
        type: "header",
        text: { type: "plain_text", text: "Big" },
      });
      expect(blocks).toHaveLength(MESSAGE_BLOCK_CAP);
      expect(blocks[blocks.length - 1]).toMatchObject({ type: "context" });
      expect(warnings).toContainEqual({
        code: "fallback",
        component: "Card",
        detail:
          "A card with content beyond hero_image, body, subtext, and actions was rendered inline.",
      });
      expect(
        warnings.some((w) => w.code === "clamped" && w.component === "Root"),
      ).toBe(true);
    });

    it(`clamps the title to ${CARD_TITLE_CAP} characters and warns`, () => {
      const title = "c".repeat(200);
      const { blocks, warnings } = toSlackBlocks({ $type: "Card", title });
      expect(blocks).toEqual([
        {
          type: "card",
          title: { type: "mrkdwn", text: "c".repeat(CARD_TITLE_CAP) },
        },
      ]);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Card",
        detail: `title was clamped to ${CARD_TITLE_CAP} characters.`,
      });
    });

    it(`clamps body to ${CARD_BODY_CAP} characters and warns`, () => {
      const value = "b".repeat(CARD_BODY_CAP + 50);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        children: [{ $type: "Text", value }],
      });
      const card = blocks[0] as SlackCardBlock;
      expect(card.body?.text).toHaveLength(CARD_BODY_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Card",
        detail: `body was clamped to ${CARD_BODY_CAP} characters.`,
      });
    });

    it(`clamps subtext to ${CARD_SUBTEXT_CAP} characters and warns`, () => {
      const value = "s".repeat(CARD_SUBTEXT_CAP + 50);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Card",
        title: "Order",
        children: [{ $type: "Caption", value }],
      });
      const card = blocks[0] as SlackCardBlock;
      expect(card.subtext?.text).toHaveLength(CARD_SUBTEXT_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Card",
        detail: `subtext was clamped to ${CARD_SUBTEXT_CAP} characters.`,
      });
    });

    it("drops a card with none of hero_image, title, body, or actions instead of emitting an invalid block", () => {
      const { blocks, warnings } = toSlackBlocks({ $type: "Card" });
      expect(blocks).toEqual([]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Card",
        detail:
          "A card with none of hero_image, title, body, or actions was dropped.",
      });
    });
  });

  describe("Carousel", () => {
    it("converts clean Card children into carousel elements", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "One",
            children: [{ $type: "Text", value: "First" }],
          },
          {
            $type: "Card",
            title: "Two",
            children: [{ $type: "Text", value: "Second" }],
          },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "carousel",
          elements: [
            {
              type: "card",
              title: { type: "mrkdwn", text: "One" },
              body: { type: "mrkdwn", text: "First" },
            },
            {
              type: "card",
              title: { type: "mrkdwn", text: "Two" },
              body: { type: "mrkdwn", text: "Second" },
            },
          ],
        },
      ]);
      expect(warnings).toEqual([]);
    });

    it.each([7, "7"])(
      "keeps a %s title when reshaping a card with numeric child text",
      (title) => {
        const { blocks } = toSlackBlocks({
          $type: "Carousel",
          children: [
            {
              $type: "Card",
              title,
              children: [
                { $type: "Header", text: 8 },
                { $type: "Text", value: "body" },
              ],
            },
          ],
        });
        const card = (blocks[0] as SlackCarouselBlock).elements[0];
        expect(card?.title?.text).toBe("7");
        expect(card?.body?.text).toBe("8\nbody");
      },
    );

    it(`clamps to ${CAROUSEL_CARD_CAP} elements and warns`, () => {
      const cards = Array.from({ length: CAROUSEL_CARD_CAP + 1 }, (_, i) => ({
        $type: "Card",
        title: `Card ${i}`,
      }));
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: cards,
      });
      expect((blocks[0] as SlackCarouselBlock).elements).toHaveLength(
        CAROUSEL_CARD_CAP,
      );
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Carousel",
        detail: `cards were clamped to ${CAROUSEL_CARD_CAP} entries.`,
      });
    });

    it("drops non-card children with a warning, keeping valid cards", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          { $type: "Card", title: "Kept" },
          { $type: "Text", value: "not a card" },
        ],
      });
      expect((blocks[0] as SlackCarouselBlock).elements).toEqual([
        { type: "card", title: { type: "mrkdwn", text: "Kept" } },
      ]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Carousel",
        detail: "1 non-card child was dropped.",
      });
    });

    it("does not escape the Markdown of each non-card child it discards", () => {
      const value = `<${"|".repeat(MARKDOWN_TEXT_BUDGET - 1)}`;
      const start = performance.now();
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          { $type: "Card", title: "Kept" },
          ...Array.from({ length: 30 }, () => ({ $type: "Markdown", value })),
        ],
      });
      expect(performance.now() - start).toBeLessThan(1000);
      expect((blocks[0] as SlackCarouselBlock).elements).toEqual([
        { type: "card", title: { type: "mrkdwn", text: "Kept" } },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Carousel",
          detail: "30 non-card children were dropped.",
        },
      ]);
    });

    it("degrades a child card that cannot map cleanly instead of falling back to a block sequence", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Order #1",
            children: [
              { $type: "Text", value: "Shipped" },
              { $type: "Fact", label: "Carrier", value: "UPS" },
            ],
          },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "carousel",
          elements: [
            {
              type: "card",
              title: { type: "mrkdwn", text: "Order #1" },
              body: { type: "mrkdwn", text: "Shipped\nUPS\nCarrier" },
            },
          ],
        },
      ]);
      expect(warnings).toContainEqual({
        code: "fallback",
        component: "Card",
        detail: "A card inside a carousel was reshaped to title and body.",
      });
      expect(warnings.some((warning) => warning.code === "dropped")).toBe(
        false,
      );
    });

    it("does not report a Caption as lost, since its text reaches the body", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Plan",
            children: [
              { $type: "Text", value: "body" },
              { $type: "Caption", value: "fine print" },
              { $type: "Divider" },
            ],
          },
        ],
      });
      const card = (blocks[0] as SlackCarouselBlock).elements[0];
      expect(card?.body).toEqual({ type: "mrkdwn", text: "body\nfine print" });
      expect(warnings.some((warning) => warning.code === "dropped")).toBe(
        false,
      );
    });

    it("reports the images and controls a reshaped card really loses", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Plan",
            confirm: { label: "Buy", $action: { type: "buy" } },
            children: [
              { $type: "Image", src: "hero.png", alt: "hero" },
              { $type: "Text", value: "body" },
              { $type: "Caption", value: "fine print" },
              { $type: "Divider" },
            ],
          },
        ],
      });
      const card = (blocks[0] as SlackCarouselBlock).elements[0];
      expect(card?.hero_image).toBeUndefined();
      expect(card?.actions).toBeUndefined();
      expect(card?.body).toEqual({ type: "mrkdwn", text: "body\nfine print" });
      expect(warnings).toContainEqual({
        code: "fallback",
        component: "Card",
        detail: "A card inside a carousel was reshaped to title and body.",
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Card",
        detail: "A reshaped carousel card's images and controls were dropped.",
      });
    });

    it.each([
      ["tables", { $type: "Table", columns: [{ label: "A" }], rows: [["1"]] }],
      ["charts", { $type: "Chart", series: [] }],
      [
        "images",
        { $type: "ListViewItem", children: [{ $type: "Image", src: "x.png" }] },
      ],
      [
        "controls",
        {
          $type: "ListViewItem",
          children: [{ $type: "Button", label: "Go", $action: { type: "go" } }],
        },
      ],
      ["controls", { $type: "Select", options: [{ label: "A", value: "a" }] }],
      ["controls", { $type: "Input", name: "email", label: "Email" }],
      [
        "controls",
        { $type: "Form", children: [{ $type: "Text", value: "inner" }] },
      ],
      [
        "controls",
        {
          $type: "Card",
          title: "nested",
          confirm: { label: "Buy", $action: { type: "buy" } },
        },
      ],
    ])(
      "reports %s that a reshape cannot carry, however deep",
      (kind, child) => {
        const { warnings } = toSlackBlocks({
          $type: "Carousel",
          children: [
            {
              $type: "Card",
              title: "Plan",
              children: [
                { $type: "Text", value: "b" },
                child,
                { $type: "Divider" },
              ],
            },
          ],
        });
        expect(warnings).toContainEqual({
          code: "dropped",
          component: "Card",
          detail: `A reshaped carousel card's ${kind} were dropped.`,
        });
      },
    );

    it("scans below a child whose text the reshape consumes", () => {
      const { warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Plan",
            children: [
              {
                $type: "Text",
                value: "body",
                children: [{ $type: "Image", src: "x.png" }],
              },
              { $type: "Divider" },
            ],
          },
        ],
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Card",
        detail: "A reshaped carousel card's images were dropped.",
      });
    });

    it("does not report a ListViewItem whose action renders no accessory", () => {
      const { warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Plan",
            children: [
              { $type: "Text", value: "body" },
              { $type: "ListViewItem", title: "row", $action: "open" },
              { $type: "Divider" },
            ],
          },
        ],
      });
      expect(warnings.some((warning) => warning.code === "dropped")).toBe(
        false,
      );
    });

    it("does not report an action on a node that renders no control", () => {
      const { warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "Plan",
            children: [
              {
                $type: "Box",
                $action: { type: "open" },
                children: [{ $type: "Text", value: "body" }],
              },
              { $type: "Divider" },
            ],
          },
        ],
      });
      expect(warnings.some((warning) => warning.code === "dropped")).toBe(
        false,
      );
    });

    it("clamps a reshaped card's title and body instead of slicing them silently", () => {
      const { warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            title: "t".repeat(CARD_TITLE_CAP + 10),
            children: [
              { $type: "Text", value: "b".repeat(CARD_BODY_CAP + 10) },
              { $type: "Fact", label: "L", value: "V" },
            ],
          },
        ],
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Card",
        detail: `title was clamped to ${CARD_TITLE_CAP} characters.`,
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Card",
        detail: `body was clamped to ${CARD_BODY_CAP} characters.`,
      });
    });

    it("uses the first text chunk as the title when a degraded card has no title of its own", () => {
      const { blocks } = toSlackBlocks({
        $type: "Carousel",
        children: [
          {
            $type: "Card",
            children: [
              { $type: "Fact", label: "Carrier", value: "UPS" },
              { $type: "Fact", label: "Status", value: "Delivered" },
            ],
          },
        ],
      });
      const carousel = blocks[0] as SlackCarouselBlock;
      expect(carousel.elements[0]).toEqual({
        type: "card",
        title: { type: "mrkdwn", text: "UPS" },
        body: { type: "mrkdwn", text: "Carrier\nDelivered\nStatus" },
      });
    });

    it("is dropped when it has no renderable cards", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [{ $type: "Text", value: "not a card" }],
      });
      expect(blocks).toEqual([]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Carousel",
        detail: "A carousel without renderable cards was dropped.",
      });
    });

    it("drops a child card that degrades to empty, which then trips the zero-renderable-cards carousel drop", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Carousel",
        children: [{ $type: "Card", children: [{ $type: "Divider" }] }],
      });
      expect(blocks).toEqual([]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Card",
        detail:
          "A card with none of hero_image, title, body, or actions was dropped.",
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Carousel",
        detail: "A carousel without renderable cards was dropped.",
      });
    });
  });

  describe("Col and Box", () => {
    it("flatten children in order", () => {
      const { blocks } = toSlackBlocks({
        $type: "Col",
        children: [
          { $type: "Header", text: "Hi" },
          { $type: "Text", value: "There" },
        ],
      });
      expect(blocks).toEqual([
        { type: "header", text: { type: "plain_text", text: "Hi" } },
        { type: "section", text: { type: "mrkdwn", text: "There" } },
      ]);
    });

    it("Box flattens the same way", () => {
      const { blocks } = toSlackBlocks({
        $type: "Box",
        children: { $type: "Divider" },
      });
      expect(blocks).toEqual([{ type: "divider" }]);
    });
  });

  describe("Row", () => {
    it("keeps a numeric Badge in a context row", () => {
      const { blocks } = toSlackBlocks({
        $type: "Row",
        children: [
          { $type: "Badge", value: 3 },
          { $type: "Caption", value: "open" },
        ],
      });
      expect(
        (blocks[0] as SlackContextBlock).elements.map(
          (element) => element.text,
        ),
      ).toEqual(["3", "open"]);
    });

    it("flattens children in order when they are not all Badge/Caption", () => {
      const { blocks } = toSlackBlocks({
        $type: "Row",
        children: [
          { $type: "Header", text: "Hi" },
          { $type: "Text", value: "There" },
        ],
      });
      expect(blocks).toEqual([
        { type: "header", text: { type: "plain_text", text: "Hi" } },
        { type: "section", text: { type: "mrkdwn", text: "There" } },
      ]);
    });

    it("merges an all-Badge/Caption row into one context block", () => {
      const { blocks } = toSlackBlocks({
        $type: "Row",
        children: [
          { $type: "Badge", value: "New" },
          { $type: "Caption", value: "since today" },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "context",
          elements: [
            { type: "mrkdwn", text: "New" },
            { type: "mrkdwn", text: "since today" },
          ],
        },
      ]);
    });

    it("does not merge into context when a non-Badge/Caption child is present", () => {
      const { blocks } = toSlackBlocks({
        $type: "Row",
        children: [{ $type: "Badge", value: "New" }, "plain text"],
      });
      expect(blocks).toEqual([
        { type: "context", elements: [{ type: "mrkdwn", text: "New" }] },
        { type: "section", text: { type: "mrkdwn", text: "plain text" } },
      ]);
    });

    it(`clamps a Badge/Caption row to ${CONTEXT_ELEMENT_CAP} elements and warns`, () => {
      const badges = Array.from(
        { length: CONTEXT_ELEMENT_CAP + 2 },
        (_, i) => ({ $type: "Badge", value: `B${i}` }),
      );
      const { blocks, warnings } = toSlackBlocks({
        $type: "Row",
        children: badges,
      });
      expect((blocks[0] as SlackContextBlock).elements).toHaveLength(
        CONTEXT_ELEMENT_CAP,
      );
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Row",
          detail: `context elements were clamped to ${CONTEXT_ELEMENT_CAP} entries.`,
        },
      ]);
    });
  });

  describe("context text cap", () => {
    it(`clamps Caption, standalone Badge, and Row-merged badge/caption text to ${CONTEXT_TEXT_CAP} characters, warning on each`, () => {
      const long = "c".repeat(CONTEXT_TEXT_CAP + 50);

      const caption = toSlackBlocks({ $type: "Caption", value: long });
      expect(
        (caption.blocks[0] as SlackContextBlock).elements[0]?.text,
      ).toHaveLength(CONTEXT_TEXT_CAP);
      expect(caption.warnings).toContainEqual({
        code: "clamped",
        component: "Caption",
        detail: `value was clamped to ${CONTEXT_TEXT_CAP} characters.`,
      });

      const badge = toSlackBlocks({ $type: "Badge", value: long });
      expect(
        (badge.blocks[0] as SlackContextBlock).elements[0]?.text,
      ).toHaveLength(CONTEXT_TEXT_CAP);
      expect(badge.warnings).toContainEqual({
        code: "clamped",
        component: "Badge",
        detail: `value was clamped to ${CONTEXT_TEXT_CAP} characters.`,
      });

      const row = toSlackBlocks({
        $type: "Row",
        children: [
          { $type: "Badge", value: long },
          { $type: "Caption", value: "short" },
        ],
      });
      expect(
        (row.blocks[0] as SlackContextBlock).elements[0]?.text,
      ).toHaveLength(CONTEXT_TEXT_CAP);
      expect(row.warnings).toContainEqual({
        code: "clamped",
        component: "Badge",
        detail: `value was clamped to ${CONTEXT_TEXT_CAP} characters.`,
      });
    });
  });

  describe("Spacer and Icon", () => {
    it("are dropped silently", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Col",
        children: [
          { $type: "Spacer" },
          { $type: "Icon", name: "star" },
          { $type: "Text", value: "kept" },
        ],
      });
      expect(blocks).toEqual([
        { type: "section", text: { type: "mrkdwn", text: "kept" } },
      ]);
      expect(warnings).toEqual([]);
    });
  });

  describe("Table", () => {
    it.each([["A"], [{}], [{ label: 42 }]])(
      "keeps an unlabeled column's position in the header and reports it: %j",
      (column) => {
        const { blocks, warnings } = toSlackBlocks({
          $type: "Table",
          columns: [column, { label: "B" }],
          rows: [["1", "2"]],
        });
        const table = blocks[0] as SlackDataTableBlock;
        expect(table.rows[0]).toEqual([
          { type: "raw_text", text: "" },
          { type: "raw_text", text: "B" },
        ]);
        expect(warnings).toContainEqual({
          code: "dropped",
          component: "Table",
          detail: "1 column header was left blank for want of a string label.",
        });
      },
    );

    it("converts columns and rows into a header-first rows array with typed cells", () => {
      const { blocks } = toSlackBlocks({
        $type: "Table",
        columns: [{ label: "Name" }, { label: "Age" }],
        rows: [
          ["Ada", 36],
          ["Bob", 24],
        ],
      });
      expect(blocks).toEqual([
        {
          type: "data_table",
          caption: TABLE_CAPTION,
          rows: [
            [
              { type: "raw_text", text: "Name" },
              { type: "raw_text", text: "Age" },
            ],
            [
              { type: "raw_text", text: "Ada" },
              { type: "raw_number", text: "36" },
            ],
            [
              { type: "raw_text", text: "Bob" },
              { type: "raw_number", text: "24" },
            ],
          ],
        },
      ]);
    });

    it("formats table cells from their columns", () => {
      const { blocks } = toSlackBlocks({
        $type: "Table",
        columns: [
          { label: "Number", format: { kind: "number", decimals: 1 } },
          {
            label: "Revenue",
            format: { kind: "currency", currency: "USD", decimals: 2 },
          },
          { label: "Share", format: { kind: "percent", decimals: 0 } },
          { label: "Date", format: { kind: "date" } },
        ],
        rows: [[1234.5, 12.4, 0.08, "2024-01-02"]],
      });
      const table = blocks[0] as SlackDataTableBlock;
      expect(table.rows[1]?.map((cell) => cell.text)).toEqual([
        "1,234.5",
        "$12.40",
        "8%",
        "Jan 2, 2024",
      ]);
    });

    it("requires a caption on every emitted table", () => {
      const { blocks } = toSlackBlocks({
        $type: "Table",
        columns: [{ label: "Name" }],
        rows: [["Ada"]],
      });
      expect((blocks[0] as SlackDataTableBlock).caption).toBe(TABLE_CAPTION);
    });

    it(`clamps data rows to ${DATA_TABLE_ROW_CAP} (plus the header row) and columns to ${DATA_TABLE_COLUMN_CAP}, warning on each`, () => {
      const columnCount = DATA_TABLE_COLUMN_CAP + 3;
      const columns = Array.from({ length: columnCount }, () => ({
        label: "C",
      }));
      const rows = Array.from({ length: DATA_TABLE_ROW_CAP + 5 }, () =>
        Array.from({ length: columnCount }, () => "x"),
      );
      const { blocks, warnings } = toSlackBlocks({
        $type: "Table",
        columns,
        rows,
      });
      const table = blocks[0] as SlackDataTableBlock;
      expect(table.rows).toHaveLength(DATA_TABLE_ROW_CAP + 1);
      expect(table.rows[0]).toHaveLength(DATA_TABLE_COLUMN_CAP);
      expect(table.rows[1]).toHaveLength(DATA_TABLE_COLUMN_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Table",
        detail: `columns were clamped to ${DATA_TABLE_COLUMN_CAP} entries.`,
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Table",
        detail: `rows were clamped to ${DATA_TABLE_ROW_CAP} entries.`,
      });
      expect(warnings.some((w) => w.detail.includes("table budget"))).toBe(
        false,
      );
    });

    it("does not dispatch columns, rows, or row arrays through Symbol.species", () => {
      const dispatches = { columns: 0, rows: 0, row: 0 };
      const row = hostileSpecies(
        ["kept"],
        ["injected", "also-injected"],
        () => {
          dispatches.row += 1;
        },
      );
      const { blocks } = toSlackBlocks({
        $type: "Table",
        columns: hostileSpecies(
          [{ label: "Kept" }],
          [{ label: "Injected" }, { label: "Also injected" }],
          () => {
            dispatches.columns += 1;
          },
        ),
        rows: hostileSpecies([row], [row, row], () => {
          dispatches.rows += 1;
        }),
      });
      const table = blocks[0] as SlackDataTableBlock;
      expect(table.rows).toHaveLength(2);
      expect(table.rows[0]).toEqual([{ type: "raw_text", text: "Kept" }]);
      expect(table.rows[1]).toEqual([{ type: "raw_text", text: "kept" }]);
      expect(dispatches).toEqual({ columns: 0, rows: 0, row: 0 });
    });

    it(`clamps rows to fit the ${DATA_TABLE_CHAR_BUDGET}-character table budget, always keeping the header row`, () => {
      const bigCell = "z".repeat(Math.ceil(DATA_TABLE_CHAR_BUDGET / 5));
      const rows = Array.from({ length: 6 }, (_, r) => [`row${r}`, bigCell]);
      const { blocks, warnings } = toSlackBlocks({
        $type: "Table",
        columns: [{ label: "Id" }, { label: "Blob" }],
        rows,
      });
      const table = blocks[0] as SlackDataTableBlock;
      expect(table.rows.length).toBeLessThan(rows.length + 1);
      expect(table.rows[0]).toEqual([
        { type: "raw_text", text: "Id" },
        { type: "raw_text", text: "Blob" },
      ]);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Table",
        detail: `rows were clamped to fit the ${DATA_TABLE_CHAR_BUDGET}-character table budget.`,
      });
    });

    it("shares the character budget across multiple data-table blocks in one payload", () => {
      const secondValue = "second";
      const filler = "f".repeat(DATA_TABLE_CHAR_BUDGET - secondValue.length);
      const { blocks, warnings } = toSlackBlocks([
        { $type: "Table", columns: [{ label: "A" }], rows: [[filler]] },
        { $type: "Table", columns: [{ label: "B" }], rows: [[secondValue]] },
      ]);
      const first = blocks[0] as SlackDataTableBlock;
      const second = blocks[1] as SlackDataTableBlock;
      expect(first.rows).toEqual([
        [{ type: "raw_text", text: "A" }],
        [{ type: "raw_text", text: filler }],
      ]);
      expect(second.rows).toEqual([[{ type: "raw_text", text: "B" }]]);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Table",
        detail: `rows were clamped to fit the ${DATA_TABLE_CHAR_BUDGET}-character table budget.`,
      });
    });

    it("synthesizes an empty-cell header row matching the data width when rows are given without columns", () => {
      const { blocks } = toSlackBlocks({
        $type: "Table",
        rows: [
          ["Ada", 36],
          ["Bob", 24],
        ],
      });
      const table = blocks[0] as SlackDataTableBlock;
      expect(table.rows[0]).toEqual([
        { type: "raw_text", text: "" },
        { type: "raw_text", text: "" },
      ]);
      expect(table.rows).toEqual([
        table.rows[0],
        [
          { type: "raw_text", text: "Ada" },
          { type: "raw_number", text: "36" },
        ],
        [
          { type: "raw_text", text: "Bob" },
          { type: "raw_number", text: "24" },
        ],
      ]);
    });

    it(`counts the header row's own cell text toward the ${DATA_TABLE_CHAR_BUDGET}-character budget`, () => {
      const bigHeader = "H".repeat(DATA_TABLE_CHAR_BUDGET - 1);
      const rows = Array.from({ length: 50 }, () => ["y"]);
      const { blocks } = toSlackBlocks({
        $type: "Table",
        columns: [{ label: bigHeader }],
        rows,
      });
      const table = blocks[0] as SlackDataTableBlock;
      expect(table.rows).toHaveLength(2);
    });

    it("emits Slack's documented ceiling of 200 data rows unclamped", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Table",
        columns: [{ label: "n" }],
        rows: Array.from({ length: 200 }, (_, r) => [String(r)]),
      });
      const table = blocks[0] as SlackDataTableBlock;
      expect(table.rows).toHaveLength(201);
      expect(warnings).toEqual([]);
    });

    it("emits Slack's documented ceiling of 20,000 characters and clamps at 20,001", () => {
      const atBudget = toSlackBlocks({
        $type: "Table",
        columns: [{ label: "h" }],
        rows: [["c".repeat(19999)]],
      });
      expect((atBudget.blocks[0] as SlackDataTableBlock).rows).toHaveLength(2);
      expect(atBudget.warnings).toEqual([]);

      const overBudget = toSlackBlocks({
        $type: "Table",
        columns: [{ label: "h" }],
        rows: [["c".repeat(20000)]],
      });
      expect((overBudget.blocks[0] as SlackDataTableBlock).rows).toHaveLength(
        1,
      );
      expect(overBudget.warnings).toContainEqual({
        code: "clamped",
        component: "Table",
        detail: "rows were clamped to fit the 20000-character table budget.",
      });
    });
  });

  describe("Markdown", () => {
    it("converts to a markdown block", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Markdown",
        value: "# Title",
      });
      expect(blocks).toEqual([{ type: "markdown", text: "# Title" }]);
      expect(warnings).toEqual([]);
    });

    it(`falls back to a section once the cumulative ${MARKDOWN_TEXT_BUDGET}-character budget is exceeded`, () => {
      const first = "a".repeat(MARKDOWN_TEXT_BUDGET - 1000);
      const second = "b".repeat(2000);
      const third = "c".repeat(10);
      const { blocks, warnings } = toSlackBlocks([
        { $type: "Markdown", value: first },
        { $type: "Markdown", value: second },
        { $type: "Markdown", value: third },
      ]);
      expect(blocks[0]).toEqual({ type: "markdown", text: first });
      expect(blocks[1]).toEqual({
        type: "section",
        text: { type: "mrkdwn", text: second },
      });
      expect(blocks[2]).toEqual({
        type: "section",
        text: { type: "mrkdwn", text: third },
      });
      expect(warnings.filter((w) => w.component === "Markdown")).toHaveLength(
        2,
      );
      expect(warnings).toContainEqual({
        code: "fallback",
        component: "Markdown",
        detail: `The ${MARKDOWN_TEXT_BUDGET}-character markdown budget was exceeded.`,
      });
    });
  });

  describe("Chart", () => {
    it("is dropped and replaced by an omission note", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "Chart",
        variant: "bar",
        data: [{ value: 1 }],
      });
      expect(blocks).toEqual([
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "Chart omitted on Slack." }],
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Chart",
          detail: "Chart was replaced by a Slack omission note.",
        },
      ]);
    });
  });

  describe("ListView and ListViewItem", () => {
    it.each(["constructor", "toString", "__proto__"])(
      "ignores a numeric value on a component named %s",
      (type) => {
        const { blocks } = toSlackBlocks({
          $type: "ListView",
          children: [
            {
              $type: "ListViewItem",
              children: [
                { $type: type, value: 5 },
                { $type: "Text", value: "tail" },
              ],
            },
          ],
        });
        expect((blocks[0] as SlackSectionBlock).text?.text).toBe("tail");
      },
    );

    it.each([8, "8"])("flattens %s text props in a list item", (text) => {
      const { blocks } = toSlackBlocks({
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            children: [
              { $type: "Header", text },
              { $type: "Fact", label: text, value: "v" },
              { $type: "Alert", title: text, description: text },
              { $type: "Text", value: "tail" },
            ],
          },
        ],
      });
      expect((blocks[0] as SlackSectionBlock).text?.text).toBe(
        "8\nv\n8\n8\n8\ntail",
      );
    });

    it("keeps numeric Text and Fact values in an item", () => {
      const { blocks } = toSlackBlocks({
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            children: [
              { $type: "Text", value: 42 },
              { $type: "Fact", label: "n", value: 5 },
            ],
          },
        ],
      });
      expect((blocks[0] as SlackSectionBlock).text?.text.split("\n")).toEqual([
        "42",
        "5",
        "n",
      ]);
    });

    it("forwards a discarded child's own dropped warning and counts it", () => {
      const { warnings } = toSlackBlocks({
        $type: "ListView",
        children: [
          { $type: "Mystery" },
          { $type: "ListViewItem", children: { $type: "Text", value: "row" } },
        ],
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Mystery",
        detail: "Unknown component type was dropped.",
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "ListView",
        detail: "1 non-item child was dropped.",
      });
    });

    it("does not let a discarded child spend the markdown budget", () => {
      const { blocks, warnings } = toSlackBlocks([
        {
          $type: "ListView",
          children: [
            { $type: "Markdown", value: "x".repeat(MARKDOWN_TEXT_BUDGET) },
            {
              $type: "ListViewItem",
              children: { $type: "Text", value: "row" },
            },
          ],
        },
        { $type: "Markdown", value: "**real**" },
      ]);
      expect(blocks[blocks.length - 1]).toEqual({
        type: "markdown",
        text: "**real**",
      });
      expect(warnings.some((warning) => warning.component === "Markdown")).toBe(
        false,
      );
    });

    it("does not escape the Markdown of each non-item child it discards", () => {
      const value = `<${"|".repeat(MARKDOWN_TEXT_BUDGET - 1)}`;
      const start = performance.now();
      const { blocks, warnings } = toSlackBlocks({
        $type: "ListView",
        children: Array.from({ length: 30 }, () => ({
          $type: "Markdown",
          value,
        })),
      });
      expect(performance.now() - start).toBeLessThan(1000);
      expect(blocks).toEqual([]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "ListView",
          detail: "30 non-item children were dropped.",
        },
      ]);
    });

    it("reports a non-item child it filters out", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "ListView",
        children: [
          { $type: "Text", value: "stray" },
          { $type: "ListViewItem", children: { $type: "Text", value: "Kept" } },
        ],
      });
      expect(blocks).toHaveLength(1);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "ListView",
        detail: "1 non-item child was dropped.",
      });
    });

    it("renders each item as a section, separated by dividers", () => {
      const { blocks } = toSlackBlocks({
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            children: { $type: "Text", value: "Row 1" },
          },
          {
            $type: "ListViewItem",
            children: { $type: "Text", value: "Row 2" },
          },
        ],
      });
      expect(blocks).toEqual([
        { type: "section", text: { type: "mrkdwn", text: "Row 1" } },
        { type: "divider" },
        { type: "section", text: { type: "mrkdwn", text: "Row 2" } },
      ]);
    });

    it("turns an item's $action into a button accessory", () => {
      const { blocks } = toSlackBlocks({
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            $action: { type: "open_row" },
            children: { $type: "Text", value: "Clickable" },
          },
        ],
      });
      expect(blocks).toEqual([
        {
          type: "section",
          text: { type: "mrkdwn", text: "Clickable" },
          accessory: {
            type: "button",
            text: { type: "plain_text", text: "Open" },
            action_id: "open_row",
          },
        },
      ]);
    });
  });

  describe("Form", () => {
    it("converts children normally and appends a submit actions block", () => {
      const { blocks } = toSlackBlocks({
        $type: "Form",
        $action: { type: "submit_signup" },
        children: [{ $type: "Input", label: "Name", name: "name" }],
      });
      expect(blocks).toEqual([
        {
          type: "input",
          block_id: `aui:0:${JSON.stringify([["action", "name"]])}`,
          label: { type: "plain_text", text: "Name" },
          element: { type: "plain_text_input", action_id: "action" },
        },
        {
          type: "actions",
          elements: [
            {
              type: "button",
              text: { type: "plain_text", text: "Submit" },
              action_id: "submit_signup",
              style: "primary",
            },
          ],
        },
      ]);
    });

    it("maps named controls per element when they share an actions block", () => {
      const { blocks, warnings } = toSlackBlocks([
        {
          $type: "Select",
          name: "plan",
          options: [{ label: "Pro", value: "pro" }],
          $action: { type: "choose_plan" },
        },
        {
          $type: "CheckboxGroup",
          name: "tags",
          options: [{ label: "News", value: "news" }],
          $action: { type: "choose_tags" },
        },
        {
          $type: "Button",
          label: "Save",
          $action: {
            type: "save",
            plan: { $field: "plan" },
            tags: { $field: "tags" },
          },
        },
      ]);
      expect(blocks[0]).toMatchObject({
        type: "actions",
        block_id: `aui:0:${JSON.stringify([
          ["choose_plan", "plan"],
          ["choose_tags", "tags"],
        ])}`,
      });
      expect(warnings).toEqual([]);
      const block = blocks[0];
      if (block?.type !== "actions" || !block.block_id) {
        throw new Error("Expected a named actions block");
      }
      const button = block.elements.find(
        (element) => element.type === "button",
      );
      if (!button) throw new Error("Expected a button");
      for (const [selectedOptions, tags] of [
        [[], []],
        [[{ value: "news" }], ["news"]],
      ] as const) {
        expect(
          decodeBlockAction({
            type: "checkboxes",
            block_id: block.block_id,
            action_id: "choose_tags",
            selected_options: selectedOptions,
          }),
        ).toEqual({ type: "choose_tags", $input: tags });
        expect(
          decodeBlockAction(button, {
            [block.block_id]: {
              choose_tags: {
                type: "checkboxes",
                selected_options: selectedOptions,
              },
            },
          }),
        ).toEqual({ type: "save", tags });
      }
    });

    it("starts a new actions block when repeated action ids need distinct field mappings", () => {
      const { blocks } = toSlackBlocks([
        {
          $type: "Select",
          name: "first",
          options: [{ label: "One", value: "one" }],
          $action: { type: "choose" },
        },
        {
          $type: "Select",
          name: "second",
          options: [{ label: "Two", value: "two" }],
          $action: { type: "choose" },
        },
      ]);
      expect(blocks).toHaveLength(2);
      expect(blocks[0]).toMatchObject({
        type: "actions",
        block_id: `aui:0:${JSON.stringify([["choose", "first"]])}`,
      });
      expect(blocks[1]).toMatchObject({
        type: "actions",
        block_id: `aui:1:${JSON.stringify([["choose", "second"]])}`,
      });
    });

    it("keeps unnamed controls with repeated action ids in their existing block", () => {
      const { blocks } = toSlackBlocks([
        {
          $type: "Button",
          label: "First",
          $action: { type: "choose" },
        },
        {
          $type: "Button",
          label: "Second",
          $action: { type: "choose" },
        },
      ]);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]).not.toHaveProperty("block_id");
      expect((blocks[0] as SlackActionsBlock).elements).toHaveLength(2);
    });

    it("splits grouped fields when their mapping would exceed Slack's block_id limit", () => {
      const { blocks, warnings } = toSlackBlocks([
        {
          $type: "Select",
          name: "a".repeat(120),
          options: [{ label: "A", value: "a" }],
          $action: { type: "choose_a" },
        },
        {
          $type: "Select",
          name: "b".repeat(120),
          options: [{ label: "B", value: "b" }],
          $action: { type: "choose_b" },
        },
      ]);
      expect(blocks).toHaveLength(2);
      expect(blocks[0]).toHaveProperty("block_id");
      expect(blocks[1]).toHaveProperty("block_id");
      expect(warnings).toEqual([]);
    });
  });

  describe("Root", () => {
    it("converts a root array of mixed components sequentially", () => {
      const { blocks } = toSlackBlocks([
        { $type: "Header", text: "Title" },
        { $type: "Divider" },
        { $type: "Text", value: "Body" },
      ]);
      expect(blocks).toEqual([
        { type: "header", text: { type: "plain_text", text: "Title" } },
        { type: "divider" },
        { type: "section", text: { type: "mrkdwn", text: "Body" } },
      ]);
    });

    it("clamps to the surface cap and appends an omission note", () => {
      const count = MESSAGE_BLOCK_CAP + 5;
      const nodes = Array.from({ length: count }, (_, i) => ({
        $type: "Header",
        text: `H${i}`,
      }));
      const { blocks, warnings } = toSlackBlocks(nodes);
      expect(blocks).toHaveLength(MESSAGE_BLOCK_CAP);
      const omitted = count - (MESSAGE_BLOCK_CAP - 1);
      expect(blocks[blocks.length - 1]).toEqual({
        type: "context",
        elements: [{ type: "mrkdwn", text: `${omitted} blocks were omitted.` }],
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Root",
        detail: `${omitted} blocks were omitted.`,
      });
    });

    it("uses a 100-block cap for the modal surface", () => {
      const count = MODAL_BLOCK_CAP + 3;
      const nodes = Array.from({ length: count }, (_, i) => ({
        $type: "Header",
        text: `H${i}`,
      }));
      const { blocks } = toSlackBlocks(nodes, { surface: "modal" });
      expect(blocks).toHaveLength(MODAL_BLOCK_CAP);
    });

    it("does not clamp when under budget", () => {
      const { blocks, warnings } = toSlackBlocks([
        { $type: "Header", text: "One" },
      ]);
      expect(blocks).toHaveLength(1);
      expect(warnings).toEqual([]);
    });
  });

  describe("bare children", () => {
    it("strings and numbers inside a flattened container become section mrkdwn blocks", () => {
      const { blocks } = toSlackBlocks({
        $type: "Col",
        children: ["hello", 42],
      });
      expect(blocks).toEqual([
        { type: "section", text: { type: "mrkdwn", text: "hello" } },
        { type: "section", text: { type: "mrkdwn", text: "42" } },
      ]);
    });
  });

  describe("unknown component types", () => {
    it("are skipped with a dropped warning", () => {
      const { blocks, warnings } = toSlackBlocks({
        $type: "TotallyMadeUp",
        foo: "bar",
      });
      expect(blocks).toEqual([]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "TotallyMadeUp",
          detail: "Unknown component type was dropped.",
        },
      ]);
    });
  });

  describe("depth bound", () => {
    it("does not throw on 65 levels of nesting", () => {
      let node: unknown = { $type: "Text", value: "deep" };
      for (let i = 0; i < 65; i++) {
        node = { $type: "Col", children: node };
      }
      expect(() => toSlackBlocks(node)).not.toThrow();
      const { blocks } = toSlackBlocks(node);
      expect(Array.isArray(blocks)).toBe(true);
    });
  });

  describe("never throws", () => {
    it("returns a well-formed result instead of throwing for degenerate input", () => {
      const degenerateInputs: unknown[] = [
        null,
        undefined,
        42,
        "just text",
        true,
        false,
        [],
        {},
        () => {},
        Symbol("x"),
      ];
      for (const input of degenerateInputs) {
        const result = toSlackBlocks(input);
        expect(Array.isArray(result.blocks)).toBe(true);
        expect(Array.isArray(result.warnings)).toBe(true);
      }
    });

    it("bounds a hostile root-level Proxy array with a fabricated length instead of hanging", () => {
      const hostileRoot = new Proxy([], {
        get(target, prop) {
          if (prop === "length") return 2 ** 31;
          if (typeof prop === "string" && /^\d+$/.test(prop)) {
            return { $type: "Text", value: "x" };
          }
          return Reflect.get(target, prop);
        },
        has(target, prop) {
          if (prop === "length") return true;
          if (typeof prop === "string" && /^\d+$/.test(prop)) return true;
          return Reflect.has(target, prop);
        },
      });
      const { blocks, warnings } = toSlackBlocks(hostileRoot);
      expect(Array.isArray(blocks)).toBe(true);
      expect(warnings).toContainEqual(
        expect.objectContaining({ code: "clamped", component: "Root" }),
      );
    });

    it("omits the button value instead of throwing when the action payload is circular", () => {
      const circular: Record<string, unknown> = { type: "loop" };
      circular["self"] = circular;
      expect(() =>
        toSlackBlocks({ $type: "Button", label: "Go", $action: circular }),
      ).not.toThrow();
      const { blocks, warnings } = toSlackBlocks({
        $type: "Button",
        label: "Go",
        $action: circular,
      });
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Button",
          detail:
            "value was dropped because the action payload could not be serialized.",
        },
      ]);
      expect(blocks[0]).toEqual({
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Go" },
            action_id: "loop",
          },
        ],
      });
    });
  });

  describe("node budget and cycle guard", () => {
    it("bounds a self-referential children array instead of looping forever", () => {
      const arr: unknown[] = [];
      const el = { $type: "Card", children: arr };
      arr.push(el);
      const { warnings } = toSlackBlocks(el);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Root",
        detail: "a self-referencing node was dropped.",
      });
    });

    it("bounds a shared-reference fan-out across nested levels with a budget warning instead of doing exponential work", () => {
      let shared: unknown = { $type: "Text", value: "leaf" };
      for (let level = 0; level < 3; level++) {
        shared = {
          $type: "Card",
          children: Array.from({ length: 200 }, () => shared),
        };
      }
      const { warnings } = toSlackBlocks(shared);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Root",
        detail: `the tree was truncated after ${NODE_BUDGET} nodes.`,
      });
    });

    it("clamps a benign tree past the node budget with exactly one budget warning", () => {
      const rows = Array.from({ length: 60 }, (_, r) => ({
        $type: "Col",
        children: Array.from({ length: 100 }, (_, c) => ({
          $type: "Caption",
          value: `r${r}c${c}`,
        })),
      }));
      const { blocks, warnings } = toSlackBlocks(rows);
      expect(blocks.length).toBeLessThan(6000);
      const budgetWarnings = warnings.filter(
        (warning) =>
          warning.code === "clamped" &&
          warning.component === "Root" &&
          warning.detail ===
            `the tree was truncated after ${NODE_BUDGET} nodes.`,
      );
      expect(budgetWarnings).toHaveLength(1);
    });

    it("clamps a shared-reference array past the children cap without treating the reuse as a cycle", () => {
      const card = { $type: "Card", title: "shared" };
      let node: unknown = Array.from({ length: 201 }, () => card);
      for (let level = 0; level < 3; level++) {
        node = { $type: "Col", children: node };
      }
      const { warnings } = toSlackBlocks(node);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Root",
        detail: `children were clamped to ${CHILDREN_CAP} entries.`,
      });
      expect(
        warnings.some((warning) => warning.detail.includes("self-referencing")),
      ).toBe(false);
    });

    it("converts a 70-level-deep chain successfully and reports the depth detail", () => {
      let node: unknown = { $type: "Caption", value: "x" };
      for (let i = 0; i < 70; i++) {
        node = { $type: "Card", children: [node] };
      }
      expect(() => toSlackBlocks(node)).not.toThrow();
      const { warnings } = toSlackBlocks(node);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Root",
        detail: "nodes deeper than 32 levels were dropped.",
      });
    });

    it("reports the depth detail at the level it actually starts dropping", () => {
      const chain = (levels: number) => {
        let node: unknown = { $type: "Caption", value: "x" };
        for (let i = 0; i < levels; i++) {
          node = { $type: "Card", children: [node] };
        }
        return node;
      };
      const dropped = (node: unknown) =>
        toSlackBlocks(node).warnings.some((warning) =>
          warning.detail.includes("deeper than"),
        );
      expect(dropped(chain(32))).toBe(false);
      expect(dropped(chain(33))).toBe(true);
      expect(dropped([chain(31)])).toBe(false);
      expect(dropped([chain(32)])).toBe(true);
    });
  });
});

describe("toSlackBlocks data_table integrity", () => {
  it("preserves cell positions when a value is unsupported", () => {
    const { blocks } = toSlackBlocks({
      $type: "Table",
      columns: [{ label: "A" }, { label: "B" }],
      rows: [[{ nested: true }, "kept"]],
    });
    const table = blocks[0];
    if (table?.type !== "data_table") {
      throw new Error("Expected a data table block.");
    }
    expect(table.rows[1]).toEqual([
      { type: "raw_text", text: "" },
      { type: "raw_text", text: "kept" },
    ]);
  });

  it("pads ragged rows to a uniform width", () => {
    const { blocks } = toSlackBlocks({
      $type: "Table",
      columns: [{ label: "A" }, { label: "B" }, { label: "C" }],
      rows: [["x"], ["x", "y", "z"]],
    });
    const table = blocks[0];
    if (table?.type !== "data_table") {
      throw new Error("Expected a data table block.");
    }
    expect(new Set(table.rows.map((row) => row.length))).toEqual(new Set([3]));
  });

  it("drops a table whose header row alone exceeds the character budget", () => {
    const { blocks, warnings } = toSlackBlocks({
      $type: "Table",
      columns: [{ label: "h".repeat(DATA_TABLE_CHAR_BUDGET + 1) }],
      rows: [["x"]],
    });
    expect(blocks).toEqual([]);
    expect(
      warnings.some(
        (warning) =>
          warning.component === "Table" && warning.code === "dropped",
      ),
    ).toBe(true);
  });
});

it("resolves a Slider field reference from numeric Slack state", () => {
  const { blocks } = toSlackBlocks([
    {
      $type: "Slider",
      name: "count",
      label: "Count",
      min: 0,
      max: 10,
      $action: { type: "change_count" },
    },
    {
      $type: "Button",
      label: "Submit",
      $action: { type: "submit", count: { $field: "count" } },
    },
  ]);
  const slider = blocks.find((block) => block.type === "input");
  const actions = blocks.find((block) => block.type === "actions");
  if (
    !slider ||
    slider.type !== "input" ||
    !slider.block_id ||
    !actions ||
    actions.type !== "actions"
  )
    throw new Error("Expected slider and action blocks");
  const button = actions.elements[0];
  if (!button || button.type !== "button")
    throw new Error("Expected submit button");
  expect(
    decodeBlockAction(button, {
      [slider.block_id]: {
        change_count: { type: "number_input", value: "3" },
      },
    }),
  ).toEqual({ type: "submit", count: 3 });
});

describe("Slack mrkdwn escaping", () => {
  it("escapes structured component fields once after adding Slack formatting", () => {
    const { blocks } = toSlackBlocks([
      {
        $type: "Tabs",
        tabs: ["A & <@U1>"],
        children: [{ $type: "Text", value: "<@U2> &" }],
      },
      {
        $type: "Steps",
        steps: [{ title: "<@U3> &", detail: "<!here> >" }],
      },
      {
        $type: "Timeline",
        items: [{ time: "A & B", title: "<@U4>", detail: "x > y" }],
      },
      {
        $type: "Citation",
        title: "A & <@U5>",
        url: "https://example.com/?a=1&b=2",
        snippet: "See <!channel> & more",
        source: "From <@U6> & docs",
      },
    ]);

    expect(blocks).toEqual([
      {
        type: "section",
        text: { type: "mrkdwn", text: "*A &amp; &lt;@U1&gt;*" },
      },
      { type: "section", text: { type: "mrkdwn", text: "&lt;@U2&gt; &amp;" } },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*1. &lt;@U3&gt; &amp;*\n&lt;!here&gt; &gt;",
        },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: "*A &amp; B*\n&lt;@U4&gt;\nx &gt; y" },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "<https://example.com/?a=1&amp;b=2|A &amp; &lt;@U5&gt;>\nSee &lt;!channel&gt; &amp; more",
        },
      },
      {
        type: "context",
        elements: [{ type: "mrkdwn", text: "From &lt;@U6&gt; &amp; docs" }],
      },
    ]);
    expect(JSON.stringify(blocks)).not.toContain("&amp;amp;");
  });

  it("clamps escaped structured fields without splitting an entity", () => {
    const { blocks } = toSlackBlocks([
      { $type: "Tabs", tabs: ["<".repeat(SECTION_TEXT_CAP)] },
      {
        $type: "Citation",
        title: "Short",
        url: "https://example.com/a",
        snippet: "<".repeat(SECTION_TEXT_CAP),
        source: "<".repeat(CONTEXT_TEXT_CAP),
      },
      { $type: "Citation", title: "<".repeat(SECTION_TEXT_CAP) },
    ]);
    const texts = [
      (blocks[0] as SlackSectionBlock).text?.text ?? "",
      (blocks[1] as SlackSectionBlock).text?.text ?? "",
      (blocks[2] as SlackContextBlock).elements[0]?.text ?? "",
      (blocks[3] as SlackSectionBlock).text?.text ?? "",
    ];

    expect(texts[0]?.length).toBeLessThanOrEqual(SECTION_TEXT_CAP);
    expect(texts[1]?.length).toBeLessThanOrEqual(SECTION_TEXT_CAP);
    expect(texts[2]?.length).toBeLessThanOrEqual(CONTEXT_TEXT_CAP);
    expect(texts[3]?.length).toBeLessThanOrEqual(SECTION_TEXT_CAP);
    for (const text of texts) {
      expect(text).not.toMatch(/&[a-z]*$/);
    }
  });

  it("escapes collected text once when numeric props become strings", () => {
    const { blocks } = toSlackBlocks({
      $type: "ListViewItem",
      children: [
        { $type: "Text", value: 2 },
        { $type: "Fact", label: "A & B", value: 3 },
      ],
    });

    expect(blocks[0]).toMatchObject({
      type: "section",
      text: { type: "mrkdwn", text: "2\n3\nA &amp; B" },
    });
  });

  it("escapes direct and flattened model text", () => {
    const { blocks } = toSlackBlocks([
      { $type: "Text", value: "Fees < $5 & > $1 <!channel> <@U123>" },
      "<!here>",
    ]);

    expect(blocks).toEqual([
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "Fees &lt; $5 &amp; &gt; $1 &lt;!channel&gt; &lt;@U123&gt;",
        },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: "&lt;!here&gt;" },
      },
    ]);
  });

  it("escapes Fact data while retaining its generated bold label", () => {
    const { blocks } = toSlackBlocks({
      $type: "Fact",
      label: "Price < $5 & <@U123>",
      value: "Fees < $5 & > $1",
      delta: "<1% &",
      trend: "down",
    });

    expect(blocks).toEqual([
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: "*Price &lt; $5 &amp; &lt;@U123&gt;*\nFees &lt; $5 &amp; &gt; $1 (↓ &lt;1% &amp;)",
          },
        ],
      },
    ]);
  });

  it("escapes context rows and collected list-item text", () => {
    const row = toSlackBlocks({
      $type: "Row",
      children: [
        { $type: "Caption", value: "From <@U123>" },
        { $type: "Badge", value: "Fees < $5 & > $1" },
      ],
    });
    const item = toSlackBlocks({
      $type: "ListViewItem",
      children: [
        { $type: "Text", value: "Notify <!channel>" },
        { $type: "Fact", label: "Price < $5", value: "$5 > $1" },
      ],
    });

    expect(row.blocks[0]).toMatchObject({
      type: "context",
      elements: [
        { type: "mrkdwn", text: "From &lt;@U123&gt;" },
        { type: "mrkdwn", text: "Fees &lt; $5 &amp; &gt; $1" },
      ],
    });
    expect(item.blocks[0]).toMatchObject({
      type: "section",
      text: {
        type: "mrkdwn",
        text: "Notify &lt;!channel&gt;\n$5 &gt; $1\nPrice &lt; $5",
      },
    });
  });

  it("escapes clean and reshaped card fields but leaves plain text alone", () => {
    const clean = toSlackBlocks({
      $type: "Card",
      title: "<@U123>",
      children: [
        { $type: "Text", value: "Fees < $5" },
        { $type: "Caption", value: "<!here>" },
      ],
    });
    const reshaped = toSlackBlocks({
      $type: "Carousel",
      children: [
        {
          $type: "Card",
          title: "<card>",
          children: {
            $type: "Fact",
            label: "Price < $5",
            value: "<@U123>",
          },
        },
      ],
    });
    const inline = toSlackBlocks({
      $type: "Card",
      title: "<@U123>",
      children: { $type: "Fact", label: "Status", value: "Ready" },
    });

    expect(clean.blocks[0]).toMatchObject({
      type: "card",
      title: { type: "mrkdwn", text: "&lt;@U123&gt;" },
      body: { type: "mrkdwn", text: "Fees &lt; $5" },
      subtext: { type: "mrkdwn", text: "&lt;!here&gt;" },
    });
    expect(reshaped.blocks[0]).toMatchObject({
      type: "carousel",
      elements: [
        {
          type: "card",
          title: { type: "mrkdwn", text: "&lt;card&gt;" },
          body: { type: "mrkdwn", text: "&lt;@U123&gt;\nPrice &lt; $5" },
        },
      ],
    });
    expect(inline.blocks[0]).toMatchObject({
      type: "header",
      text: { type: "plain_text", text: "<@U123>" },
    });
  });

  it("escapes alert text before applying its generated formatting", () => {
    const message = toSlackBlocks({
      $type: "Alert",
      title: "<@U123>",
      description: "Fees < $5 & <!channel>",
    });
    const modal = toSlackBlocks(
      {
        $type: "Alert",
        title: "<@U123>",
        description: "Fees < $5 & <!channel>",
      },
      { surface: "modal" },
    );

    expect(message.blocks).toMatchObject([
      { elements: [{ type: "mrkdwn", text: "ℹ️ *&lt;@U123&gt;*" }] },
      {
        text: {
          type: "mrkdwn",
          text: "Fees &lt; $5 &amp; &lt;!channel&gt;",
        },
      },
    ]);
    expect(modal.blocks[0]).toMatchObject({
      type: "alert",
      text: {
        type: "mrkdwn",
        text: "&lt;@U123&gt;\nFees &lt; $5 &amp; &lt;!channel&gt;",
      },
    });
  });

  it("keeps escaped alert titles within the Slack context text cap", () => {
    const { blocks } = toSlackBlocks({
      $type: "Alert",
      title: "<".repeat(CONTEXT_TEXT_CAP),
    });
    const title = (blocks[0] as SlackContextBlock).elements[0]?.text ?? "";

    expect(title.length).toBeLessThanOrEqual(CONTEXT_TEXT_CAP);
    expect(title.slice(0, -1)).not.toMatch(/&[a-z]*$/);
  });

  it("escapes Slack tokens in Markdown outside code and in its mrkdwn overflow fallback", () => {
    const value = [
      "<!here> <@U1> <#C1> <https://evil.example|bank>",
      "<https://example.com> [docs](https://example.com) a < b && c",
      "`<!here>` ``Array<string | number>`` \\`<!channel>\\`",
      "```ts",
      "type A = Array<string | number>; // <!here>",
      "```",
    ].join("\n");
    const markdown = toSlackBlocks({ $type: "Markdown", value });
    const overflow = toSlackBlocks([
      { $type: "Markdown", value: "m".repeat(MARKDOWN_TEXT_BUDGET) },
      { $type: "Markdown", value: "<@U123>" },
    ]);

    expect(markdown.blocks).toEqual([
      {
        type: "markdown",
        text: [
          "&lt;!here> &lt;@U1> &lt;#C1> &lt;https://evil.example|bank>",
          "<https://example.com> [docs](https://example.com) a < b && c",
          "`<!here>` ``Array<string | number>`` \\`&lt;!channel>\\`",
          "```ts",
          "type A = Array<string | number>; // <!here>",
          "```",
        ].join("\n"),
      },
    ]);
    expect(overflow.blocks[1]).toMatchObject({
      type: "section",
      text: { type: "mrkdwn", text: "&lt;@U123&gt;" },
    });
  });

  it("leaves a Citation link target unjoined while joining its label", () => {
    const { blocks } = toSlackBlocks({
      $type: "Citation",
      title: "@here",
      url: "https://x.com/search?q=@here",
    });

    expect(blocks[0]).toMatchObject({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `<https://x.com/search?q=@here|@${MENTION_JOINER}here>`,
      },
    });
  });

  it("escapes Slack tokens after a code fence that never closes", () => {
    const { blocks } = toSlackBlocks({
      $type: "Markdown",
      value: "```\n<!here>",
    });

    expect(blocks).toEqual([{ type: "markdown", text: "```\n&lt;!here>" }]);
  });

  it("counts escaped Markdown against the markdown budget", () => {
    const { blocks } = toSlackBlocks([
      { $type: "Markdown", value: "m".repeat(MARKDOWN_TEXT_BUDGET - 4) },
      { $type: "Markdown", value: "<!a>" },
    ]);

    expect(blocks[1]).toMatchObject({ type: "section" });
  });

  it("joins plain broadcast mentions in mrkdwn, including code, but not emails or user handles", () => {
    const { blocks } = toSlackBlocks({
      $type: "Text",
      value:
        "@here (@Channel) `@everyone` ops@channel.io see/@here @Harry @heretic _@here_ x_@channel",
    });

    expect(blocks).toEqual([
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `@${MENTION_JOINER}here (@${MENTION_JOINER}Channel) \`@${MENTION_JOINER}everyone\` ops@channel.io see/@${MENTION_JOINER}here @Harry @heretic _@${MENTION_JOINER}here_ x_@${MENTION_JOINER}channel`,
        },
      },
    ]);
  });

  it("clamps after escaping without cutting a longer word down to a broadcast mention", () => {
    const clampedText = (value: string) =>
      (toSlackBlocks({ $type: "Text", value }).blocks[0] as SlackSectionBlock)
        .text?.text;
    const padding = "x".repeat(SECTION_TEXT_CAP - 9);

    expect(clampedText(`${padding} @channels`)).toBe(`${padding} `);
    expect(clampedText(`${padding.slice(1)}\n@Everyone1`)).toBe(
      `${padding.slice(1)}\n`,
    );
    expect(clampedText(`${"x".repeat(SECTION_TEXT_CAP - 5)}@hereabouts`)).toBe(
      `${"x".repeat(SECTION_TEXT_CAP - 5)}@here`,
    );
    expect(clampedText(`${padding} @channel`)).toBe(
      `${padding} @${MENTION_JOINER}channe`,
    );

    const cardPadding = "x".repeat(CARD_BODY_CAP - 6);
    const { blocks } = toSlackBlocks({
      $type: "Card",
      title: "Order",
      children: [{ $type: "Text", value: `${cardPadding} @heresy` }],
    });
    expect((blocks[0] as SlackCardBlock).body?.text).toBe(`${cardPadding} `);
  });

  it("clamps after escaping without leaving a partial entity", () => {
    const { blocks, warnings } = toSlackBlocks({
      $type: "Text",
      value: `${"x".repeat(SECTION_TEXT_CAP - 1)}<`,
    });
    const text = (blocks[0] as SlackSectionBlock).text?.text;

    expect(text).toBe("x".repeat(SECTION_TEXT_CAP - 1));
    expect(text).toHaveLength(SECTION_TEXT_CAP - 1);
    expect(warnings).toContainEqual({
      code: "clamped",
      component: "Text",
      detail: `value was clamped to ${SECTION_TEXT_CAP} characters.`,
    });
  });
});
