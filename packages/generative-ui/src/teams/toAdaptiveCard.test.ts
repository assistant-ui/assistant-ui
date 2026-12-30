import { describe, expect, it } from "vitest";
import { CHILDREN_CAP, NODE_BUDGET } from "../convert/boundSpec";
import { toAdaptiveCard } from "./toAdaptiveCard";
import { toTeamsAttachments } from "./toTeamsAttachments";
import {
  CAROUSEL_ATTACHMENT_CAP,
  CHOICE_OPTION_CAP,
  INPUT_ID_CAP,
  PAYLOAD_SOFT_CAP,
  PRIMARY_ACTION_CAP,
  TABLE_COLUMN_CAP,
  TABLE_ROW_CAP,
} from "./constants";
import type {
  TeamsActionSet,
  TeamsColumnSet,
  TeamsContainer,
  TeamsFactSet,
  TeamsImage,
  TeamsInputChoiceSet,
  TeamsInputDate,
  TeamsInputText,
  TeamsInputToggle,
  TeamsTable,
  TeamsCardElement,
  TeamsTextBlock,
} from "./types";
import { fabricatedLength, hostileSpecies } from "../tests/array-fixtures";

const throwingNode = () =>
  new Proxy(
    {},
    {
      get() {
        throw new Error("boom");
      },
    },
  );

describe("toAdaptiveCard", () => {
  it("ignores text length constraints on a numeric Input without a warning", () => {
    const { card, warnings } = toAdaptiveCard([
      {
        $type: "Input",
        name: "amount",
        inputType: "number",
        minLength: 2,
        maxLength: 8,
      },
    ]);
    expect(card.body).toEqual([{ type: "Input.Text", id: "amount" }]);
    expect(warnings).toEqual([]);
  });

  it.each([-1, 1.5, 0])(
    "drops and warns for malformed maxLength %j",
    (value) => {
      const { card, warnings } = toAdaptiveCard([
        { $type: "Input", name: "name", maxLength: value },
      ]);
      expect(card.body[0]).not.toHaveProperty("maxLength");
      expect(warnings).toEqual([
        expect.objectContaining({ component: "Input", code: "dropped" }),
      ]);
    },
  );
  it("maps required and maximum text length, warning for unsupported bounds", () => {
    const { card, warnings } = toAdaptiveCard([
      {
        $type: "Input",
        name: "name",
        required: true,
        minLength: 2,
        maxLength: 8,
      },
      {
        $type: "Select",
        name: "size",
        required: true,
        options: [{ label: "A", value: "a" }],
      },
      { $type: "Input", inputType: "number", min: 1, max: 5 },
    ]);
    expect(card.body[0]).toMatchObject({
      type: "Input.Text",
      isRequired: true,
      maxLength: 8,
    });
    expect(card.body[1]).toMatchObject({
      type: "Input.ChoiceSet",
      isRequired: true,
    });
    expect(warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          component: "Input",
          code: "dropped",
          detail: expect.stringContaining("minLength"),
        }),
        expect.objectContaining({
          component: "Input",
          code: "dropped",
          detail: expect.stringContaining("min and max"),
        }),
      ]),
    );
  });
  describe("numeric text props", () => {
    it("stringifies numeric labels and descriptions", () => {
      const { card } = toAdaptiveCard([
        { $type: "Header", text: 101 },
        { $type: "Alert", title: 102, description: 103 },
        { $type: "Fact", label: 104, value: "ready" },
        {
          $type: "Card",
          title: 105,
          confirm: { label: 106 },
          cancel: { label: 107 },
        },
        { $type: "Select", options: [], placeholder: 108 },
        { $type: "Checkbox", label: 109 },
        { $type: "Button", label: 110 },
      ]);
      expect((card.body[0] as TeamsTextBlock).text).toBe("101");
      const alert = card.body[1] as TeamsContainer;
      expect((alert.items[0] as TeamsTextBlock).text).toBe("102");
      expect((alert.items[1] as TeamsTextBlock).text).toBe("103");
      expect((card.body[2] as TeamsFactSet).facts[0]?.title).toBe("104");
      expect(
        ((card.body[3] as TeamsContainer).items[0] as TeamsTextBlock).text,
      ).toBe("105");
      const footer = card.body[4] as TeamsActionSet;
      expect(footer.actions[0]?.title).toBe("106");
      expect(footer.actions[1]?.title).toBe("107");
      expect((card.body[5] as TeamsInputChoiceSet).placeholder).toBe("108");
      expect((card.body[6] as TeamsInputToggle).title).toBe("109");
      expect((card.body[7] as TeamsActionSet).actions[0]?.title).toBe("110");
    });
  });

  describe("structure components", () => {
    it("renders numeric Citation title, source, and snippet", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Citation",
        title: 0,
        url: "https://example.com",
        source: 12,
        snippet: 34,
      });
      expect(card.body).toMatchObject([
        {
          items: [
            { text: "12" },
            { text: "[0](https://example.com)" },
            { text: "34" },
          ],
        },
      ]);
      expect(warnings).toEqual([]);
    });

    it("keeps explicitly empty Citation source and snippet text", () => {
      const { card } = toAdaptiveCard({
        $type: "Citation",
        title: "Reference",
        url: "https://example.com",
        source: "",
        snippet: "",
      });
      expect(card.body).toMatchObject([
        {
          items: [
            { text: "" },
            { text: "[Reference](https://example.com)" },
            { text: "" },
          ],
        },
      ]);
    });

    it("renders every Tabs panel in order with a bolder label", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Tabs",
        tabs: ["First"],
        children: [
          { $type: "Text", value: "one" },
          { $type: "Text", value: "two" },
        ],
      });
      expect(card.body).toEqual([
        { type: "TextBlock", text: "First", wrap: true, weight: "bolder" },
        { type: "TextBlock", text: "one", wrap: true },
        { type: "TextBlock", text: "2", wrap: true, weight: "bolder" },
        { type: "TextBlock", text: "two", wrap: true },
      ]);
      expect(warnings).toEqual([]);
    });

    it("keeps a Tabs label even when its panel is missing", () => {
      const { card } = toAdaptiveCard({
        $type: "Tabs",
        tabs: ["One", "Two"],
        children: [{ $type: "Text", value: "First panel" }],
      });
      expect(card.body).toEqual([
        { type: "TextBlock", text: "One", wrap: true, weight: "bolder" },
        { type: "TextBlock", text: "First panel", wrap: true },
        { type: "TextBlock", text: "Two", wrap: true, weight: "bolder" },
      ]);
    });

    it("renders numbered Steps with subtle details and skips malformed entries", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Steps",
        steps: [
          { detail: "invalid" },
          { title: "Open", detail: "Carefully" },
          { title: "Finish" },
        ],
      });
      expect(card.body).toEqual([
        { type: "TextBlock", text: "1. Open", wrap: true, weight: "bolder" },
        { type: "TextBlock", text: "Carefully", wrap: true, isSubtle: true },
        { type: "TextBlock", text: "2. Finish", wrap: true, weight: "bolder" },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Steps",
          detail: "1 malformed entry was dropped.",
        },
      ]);
    });

    it("renders Timeline entries as containers with their available fields", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Timeline",
        items: [
          { time: "Day 1", title: "Arrive", detail: "At noon" },
          { detail: "invalid" },
          { title: "Leave" },
        ],
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [
            {
              type: "TextBlock",
              text: "Day 1",
              wrap: true,
              size: "small",
              isSubtle: true,
            },
            { type: "TextBlock", text: "Arrive", wrap: true, weight: "bolder" },
            { type: "TextBlock", text: "At noon", wrap: true },
          ],
        },
        {
          type: "Container",
          items: [
            { type: "TextBlock", text: "Leave", wrap: true, weight: "bolder" },
          ],
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Timeline",
          detail: "1 malformed entry was dropped.",
        },
      ]);
    });

    it("keeps markdown links in plain text props as literal text", () => {
      const zeroWidthSpace = String.fromCharCode(0x200b);
      const link = "[https://sso.example](https://other.example)";
      const literal = `[https://sso.example]${zeroWidthSpace}(https://other.example)`;
      const { card } = toAdaptiveCard([
        { $type: "Header", text: link },
        { $type: "Text", value: link },
        { $type: "Caption", value: link },
        { $type: "Badge", value: link },
        { $type: "Fact", label: link, value: link },
        {
          $type: "Citation",
          title: link,
          source: `Source ${link}`,
          snippet: `See ${link}.`,
        },
        { $type: "Markdown", value: link },
      ]);
      expect(card.body).toMatchObject([
        { text: literal },
        { text: literal },
        { text: literal },
        { text: literal },
        { type: "FactSet", facts: [{ title: literal, value: literal }] },
        {
          items: [
            { text: `Source ${literal}` },
            { text: literal },
            { text: `See ${literal}.` },
          ],
        },
        { text: link },
      ]);
    });

    it("links an http Citation and leaves a non-http Citation unlinked", () => {
      const { card } = toAdaptiveCard([
        {
          $type: "Citation",
          title: "A [source]",
          url: "https://www.example.com/a(b)",
          snippet: "Summary",
        },
        {
          $type: "Citation",
          title: "Local",
          url: "javascript:alert(1)",
          source: "Notes",
          snippet: "Read me",
        },
      ]);
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [
            {
              type: "TextBlock",
              text: "example.com",
              wrap: true,
              size: "small",
              isSubtle: true,
            },
            {
              type: "TextBlock",
              text: "[A \\[source\\]](https://www.example.com/a%28b%29)",
              wrap: true,
            },
            { type: "TextBlock", text: "Summary", wrap: true, isSubtle: true },
          ],
        },
        {
          type: "Container",
          items: [
            {
              type: "TextBlock",
              text: "Notes",
              wrap: true,
              size: "small",
              isSubtle: true,
            },
            { type: "TextBlock", text: "Local", wrap: true },
            { type: "TextBlock", text: "Read me", wrap: true, isSubtle: true },
          ],
        },
      ]);
    });

    it("renders a Citation without optional fields and forwards dropped panel warnings", () => {
      const { card, warnings } = toAdaptiveCard([
        { $type: "Citation", title: "Unlinked" },
        { $type: "Tabs", tabs: ["Missing"], children: [{ $type: "Unknown" }] },
      ]);
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [{ type: "TextBlock", text: "Unlinked", wrap: true }],
        },
        { type: "TextBlock", text: "Missing", wrap: true, weight: "bolder" },
      ]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Unknown",
        detail: "Unknown component type was dropped.",
      });
    });

    it("shows Diagram source line by line, as written, with only links broken", () => {
      const space = String.fromCharCode(0xa0);
      const zeroWidthSpace = String.fromCharCode(0x200b);
      const { card, warnings } = toAdaptiveCard({
        $type: "Diagram",
        code: "flowchart LR\n  user_id --> order_id\n\n  A[home](https://example.com)\nA[You & me] --> B[Done]",
        title: "Plan <today>, see [map](https://example.com)",
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [
            "flowchart LR",
            `${space}${space}user_id --> order_id`,
            space,
            `${space}${space}A[home]${zeroWidthSpace}(https://example.com)`,
            "A[You & me] --> B[Done]",
          ].map((text, index) => ({
            type: "TextBlock",
            text,
            wrap: true,
            fontType: "Monospace",
            ...(index > 0 ? { spacing: "none" } : {}),
          })),
        },
        {
          type: "TextBlock",
          text: `Plan <today>, see [map]${zeroWidthSpace}(https://example.com)`,
          wrap: true,
          size: "small",
          isSubtle: true,
        },
      ]);
      expect(warnings).toEqual([]);
    });

    it("clamps a Diagram to its first 200 lines", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Diagram",
        code: "\n".repeat(400),
      });
      expect(card.body[0]).toHaveProperty("items.length", 200);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Diagram",
        detail: "code was clamped to 200 lines.",
      });
    });

    it("captions a Diagram with a numeric title and skips an empty one", () => {
      const caption = (title: unknown) =>
        toAdaptiveCard({ $type: "Diagram", code: "flowchart LR", title }).card
          .body[1];
      expect(caption(2024)).toEqual({
        type: "TextBlock",
        text: "2024",
        wrap: true,
        size: "small",
        isSubtle: true,
      });
      expect(caption("")).toBeUndefined();
    });

    it.each([
      ["to the 3000-character cap", "x".repeat(3001), "x".repeat(3000)],
      [
        "before a surrogate pair that straddles the cap",
        `${"x".repeat(2999)}😀tail`,
        "x".repeat(2999),
      ],
    ])("clamps untitled Diagram source %s", (_boundary, code, expected) => {
      const { card, warnings } = toAdaptiveCard({ $type: "Diagram", code });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [
            {
              type: "TextBlock",
              text: expected,
              wrap: true,
              fontType: "Monospace",
            },
          ],
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Diagram",
          detail: "code was clamped to 3000 characters.",
        },
      ]);
    });

    it("clamps an input id without leaving half of a surrogate pair at the cap", () => {
      const prefix = "a".repeat(254);
      const { card, warnings } = toAdaptiveCard({
        $type: "Input",
        name: `${prefix}😀tail`,
      });
      expect(card.body[0]).toMatchObject({
        type: "Input.Text",
        id: prefix,
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Input",
        detail: "the input id was clamped to 255 characters.",
      });
    });

    it("links valid Map places and warns for invalid coordinates", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Map",
        places: [
          { label: "A [place]", lat: 25, lng: 121, detail: "Meet <here>" },
          { label: "Invalid", lat: 91, lng: 0 },
          { label: "Second", lat: -3, lng: 4 },
        ],
        route: true,
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [
            {
              type: "TextBlock",
              text: "[A \\[place\\]](https://www.openstreetmap.org/?mlat=25&mlon=121#map=14/25/121)",
              wrap: true,
            },
            { type: "TextBlock", text: "Meet <here>", wrap: true },
          ],
        },
        {
          type: "Container",
          items: [
            {
              type: "TextBlock",
              text: "[Second](https://www.openstreetmap.org/?mlat=-3&mlon=4#map=14/-3/4)",
              wrap: true,
            },
          ],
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

    it("renders an absent Map places list without warnings", () => {
      const { card, warnings } = toAdaptiveCard({ $type: "Map" });
      expect(card.body).toEqual([]);
      expect(warnings).toEqual([]);
    });

    it("passes structured text through like Text and escapes only a citation's link text", () => {
      const { card } = toAdaptiveCard([
        {
          $type: "Tabs",
          tabs: ["Option (a)"],
          children: [
            {
              $type: "Steps",
              steps: [
                { title: "Open the box (carefully)", detail: "Keep it dry" },
              ],
            },
          ],
        },
        {
          $type: "Citation",
          title: "Specs [2024]",
          url: "https://example.com/specs",
        },
      ]);
      expect(card.body).toMatchObject([
        { text: "Option (a)" },
        { text: "1. Open the box (carefully)" },
        { text: "Keep it dry" },
        {
          items: [
            { text: "example.com" },
            { text: "[Specs \\[2024\\]](https://example.com/specs)" },
          ],
        },
      ]);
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
      const { card, warnings } = toAdaptiveCard({
        $type: component,
        [prop]: entries,
      });
      expect(card.body).toHaveLength(CHILDREN_CAP);
      expect(warnings).toContainEqual({
        code: "clamped",
        component,
        detail: `${field} were clamped to ${CHILDREN_CAP} entries.`,
      });
    });
  });
  describe("Header", () => {
    it("renders a heading TextBlock", () => {
      const { card } = toAdaptiveCard({ $type: "Header", text: "Title" });
      expect(card.body).toEqual([
        {
          type: "TextBlock",
          text: "Title",
          wrap: true,
          size: "large",
          weight: "bolder",
          style: "heading",
        },
      ]);
    });
  });

  describe("Text", () => {
    it("renders a wrapped TextBlock with no size/weight/isSubtle by default", () => {
      const { card } = toAdaptiveCard({ $type: "Text", value: "Hello" });
      expect(card.body).toEqual([
        { type: "TextBlock", text: "Hello", wrap: true },
      ]);
    });

    it("renders a numeric value", () => {
      const { card } = toAdaptiveCard({ $type: "Text", value: 42 });
      expect((card.body[0] as TeamsTextBlock).text).toBe("42");
    });

    it.each([
      ["sm", "small"],
      ["lg", "medium"],
      ["xl", "large"],
      ["2xl", "extraLarge"],
      ["3xl", "extraLarge"],
    ] as const)("maps size %s to %s", (size, expected) => {
      const { card } = toAdaptiveCard({ $type: "Text", value: "x", size });
      expect((card.body[0] as TeamsTextBlock).size).toBe(expected);
    });

    it("omits size for md", () => {
      const { card } = toAdaptiveCard({
        $type: "Text",
        value: "x",
        size: "md",
      });
      expect((card.body[0] as TeamsTextBlock).size).toBeUndefined();
    });

    it.each(["constructor", "toString", "__proto__"])(
      "omits an unsupported size %s",
      (size) => {
        const { card } = toAdaptiveCard({ $type: "Text", value: "x", size });
        expect((card.body[0] as TeamsTextBlock).size).toBeUndefined();
      },
    );

    it.each(["medium", "semibold", "bold"] as const)(
      "maps weight %s to bolder",
      (weight) => {
        const { card } = toAdaptiveCard({ $type: "Text", value: "x", weight });
        expect((card.body[0] as TeamsTextBlock).weight).toBe("bolder");
      },
    );

    it("omits weight for normal", () => {
      const { card } = toAdaptiveCard({
        $type: "Text",
        value: "x",
        weight: "normal",
      });
      expect((card.body[0] as TeamsTextBlock).weight).toBeUndefined();
    });

    it.each([
      "secondary",
      "alpha-70",
      "white",
      "white-70",
      "white-50",
    ] as const)("marks color %s as isSubtle", (color) => {
      const { card } = toAdaptiveCard({ $type: "Text", value: "x", color });
      expect((card.body[0] as TeamsTextBlock).isSubtle).toBe(true);
    });

    it("does not mark emphasis as isSubtle", () => {
      const { card } = toAdaptiveCard({
        $type: "Text",
        value: "x",
        color: "emphasis",
      });
      expect((card.body[0] as TeamsTextBlock).isSubtle).toBeUndefined();
    });
  });

  describe("Caption", () => {
    it("renders a small subtle TextBlock", () => {
      const { card } = toAdaptiveCard({
        $type: "Caption",
        value: "Fine print",
      });
      expect(card.body).toEqual([
        {
          type: "TextBlock",
          text: "Fine print",
          wrap: true,
          size: "small",
          isSubtle: true,
        },
      ]);
    });

    it("renders a numeric value", () => {
      const { card } = toAdaptiveCard({ $type: "Caption", value: 42 });
      expect((card.body[0] as TeamsTextBlock).text).toBe("42");
    });
  });

  describe("Badge", () => {
    it("degrades to a small subtle TextBlock", () => {
      const { card } = toAdaptiveCard({ $type: "Badge", value: "New" });
      expect(card.body).toEqual([
        {
          type: "TextBlock",
          text: "New",
          wrap: true,
          size: "small",
          isSubtle: true,
        },
      ]);
    });

    it("renders a numeric value", () => {
      const { card } = toAdaptiveCard({ $type: "Badge", value: 42 });
      expect((card.body[0] as TeamsTextBlock).text).toBe("42");
    });
  });

  describe("Markdown", () => {
    it("passes text through unwrapped, with no syntax transformation", () => {
      const { card } = toAdaptiveCard({
        $type: "Markdown",
        value: "# Heading\n**bold**",
      });
      expect(card.body).toEqual([
        { type: "TextBlock", text: "# Heading\n**bold**", wrap: true },
      ]);
    });
  });

  describe("Fact", () => {
    it("renders a single fact as a one-entry FactSet", () => {
      const { card } = toAdaptiveCard({
        $type: "Fact",
        label: "Status",
        value: "Active",
      });
      expect(card.body).toEqual([
        { type: "FactSet", facts: [{ title: "Status", value: "Active" }] },
      ]);
    });

    it("renders a numeric value", () => {
      const { card } = toAdaptiveCard({
        $type: "Fact",
        label: "Count",
        value: 42,
      });
      expect((card.body[0] as TeamsFactSet).facts[0]?.value).toBe("42");
    });

    it("appends a directional fact delta to the value text", () => {
      const { card } = toAdaptiveCard({
        $type: "Fact",
        label: "Revenue",
        value: "$12.4k",
        delta: "8%",
        trend: "down",
      });
      expect(card.body).toEqual([
        {
          type: "FactSet",
          facts: [{ title: "Revenue", value: "$12.4k (↓ 8%)" }],
        },
      ]);
    });

    it("merges consecutive Fact siblings and starts a new FactSet after a non-Fact sibling", () => {
      const { card } = toAdaptiveCard([
        { $type: "Fact", label: "A", value: "1" },
        { $type: "Fact", label: "B", value: "2" },
        { $type: "Fact", label: "C", value: "3" },
        { $type: "Fact", label: "D", value: "4" },
        { $type: "Fact", label: "E", value: "5" },
        { $type: "Text", value: "between" },
        { $type: "Fact", label: "F", value: "6" },
      ]);
      expect(card.body).toEqual([
        {
          type: "FactSet",
          facts: [
            { title: "A", value: "1" },
            { title: "B", value: "2" },
            { title: "C", value: "3" },
            { title: "D", value: "4" },
            { title: "E", value: "5" },
          ],
        },
        { type: "TextBlock", text: "between", wrap: true },
        { type: "FactSet", facts: [{ title: "F", value: "6" }] },
      ]);
    });
  });

  describe("Image", () => {
    it.each([
      ["sm", "small"],
      ["md", "medium"],
      ["lg", "large"],
    ] as const)("maps size %s to %s", (size, expected) => {
      const { card } = toAdaptiveCard({
        $type: "Image",
        src: "https://x/y.png",
        alt: "A photo",
        size,
      });
      expect(card.body).toEqual([
        {
          type: "Image",
          url: "https://x/y.png",
          altText: "A photo",
          size: expected,
        },
      ]);
    });

    it("drops a numeric size with a warning", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Image",
        src: "https://x/y.png",
        alt: "A photo",
        size: 48,
      });
      expect((card.body[0] as TeamsImage).size).toBeUndefined();
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Image",
        detail: "A numeric size was dropped.",
      });
    });

    it("drops an image without a src URL and keeps data URIs", () => {
      const { card, warnings } = toAdaptiveCard([
        { $type: "Image", alt: "Missing" },
        { $type: "Image", src: "", size: 48 },
        { $type: "Image", src: "   " },
        { $type: "Image", src: "data:image/png;base64,abc", alt: "Inline" },
        { $type: "Image", src: "  https://x/y.png  ", alt: "Trimmed" },
      ]);
      expect(card.body).toEqual([
        {
          type: "Image",
          url: "data:image/png;base64,abc",
          altText: "Inline",
        },
        {
          type: "Image",
          url: "https://x/y.png",
          altText: "Trimmed",
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Image",
          detail: "Image was dropped because it has no URL.",
        },
        {
          code: "dropped",
          component: "Image",
          detail: "Image was dropped because it has no URL.",
        },
        {
          code: "dropped",
          component: "Image",
          detail: "Image was dropped because it has no URL.",
        },
      ]);
    });

    it("keeps the image when round is dropped silently", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Image",
        src: "https://x/y.png",
        alt: "A photo",
        round: true,
      });
      expect(card.body).toEqual([
        { type: "Image", url: "https://x/y.png", altText: "A photo" },
      ]);
      expect(warnings).toEqual([]);
    });
  });

  describe("Divider and Spacer", () => {
    it.each([
      ["Divider", { separator: true }],
      ["Spacer", { spacing: "large" }],
    ] as const)(
      "applies a %s to the next sibling only and drops a trailing one silently",
      ($type, applied) => {
        const { card, warnings } = toAdaptiveCard([
          { $type },
          { $type: "Text", value: "After" },
          { $type: "Text", value: "Before" },
          { $type },
        ]);
        expect(card.body).toEqual([
          { type: "TextBlock", text: "After", wrap: true, ...applied },
          { type: "TextBlock", text: "Before", wrap: true },
        ]);
        expect(warnings).toEqual([]);
      },
    );

    it("carries the separator past a dropped child to the next emitted sibling", () => {
      const { card, warnings } = toAdaptiveCard([
        { $type: "Divider" },
        { $type: "Mystery" },
        { $type: "Text", value: "After" },
      ]);
      expect(card.body).toEqual([
        { type: "TextBlock", text: "After", wrap: true, separator: true },
      ]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Mystery",
        detail: "Unknown component type was dropped.",
      });
    });
  });

  describe("Button", () => {
    it("renders a single Button as a one-action ActionSet with the aui envelope", () => {
      const { card } = toAdaptiveCard({
        $type: "Button",
        label: "Buy",
        $action: { type: "buy", sku: "abc" },
      });
      expect(card.body).toEqual([
        {
          type: "ActionSet",
          actions: [
            {
              type: "Action.Submit",
              title: "Buy",
              data: { aui: { type: "buy", payload: { sku: "abc" } } },
            },
          ],
        },
      ]);
    });

    it('falls back to action type "action" and omits payload when $action is absent', () => {
      const { card } = toAdaptiveCard({ $type: "Button", label: "Go" });
      expect(card.body).toEqual([
        {
          type: "ActionSet",
          actions: [
            {
              type: "Action.Submit",
              title: "Go",
              data: { aui: { type: "action" } },
            },
          ],
        },
      ]);
    });

    it("never emits Teams style for buttonStyle (Teams ignores it)", () => {
      const { card } = toAdaptiveCard({
        $type: "Button",
        label: "Delete",
        buttonStyle: "danger",
        $action: { type: "del" },
      });
      const actionSet = card.body[0] as TeamsActionSet;
      expect(actionSet.actions[0]).not.toHaveProperty("style");
    });

    it.each([
      ["flat siblings", (button: unknown) => button],
      ["siblings in singleton arrays", (button: unknown) => [button]],
    ] as const)(
      "merges Buttons given as %s into one ActionSet, setting secondary mode beyond the primary cap",
      (_shape, wrap) => {
        const { card, warnings } = toAdaptiveCard(
          Array.from({ length: PRIMARY_ACTION_CAP + 2 }, (_, i) =>
            wrap({
              $type: "Button",
              label: `B${i}`,
              $action: { type: `act${i}` },
            }),
          ),
        );
        expect(card.body).toHaveLength(1);
        const { type, actions } = card.body[0] as TeamsActionSet;
        expect(type).toBe("ActionSet");
        expect(
          actions.map(({ title, data, mode }) => [title, data.aui.type, mode]),
        ).toEqual([
          ["B0", "act0", undefined],
          ["B1", "act1", undefined],
          ["B2", "act2", undefined],
          ["B3", "act3", undefined],
          ["B4", "act4", undefined],
          ["B5", "act5", undefined],
          ["B6", "act6", "secondary"],
          ["B7", "act7", "secondary"],
        ]);
        expect(warnings).toEqual([
          {
            code: "fallback",
            component: "Button",
            detail: "actions beyond 6 were set to secondary mode.",
          },
        ]);
      },
    );
  });

  describe("nested arrays flatten into one sibling sequence", () => {
    it("carries a Divider's separator across a nested array boundary", () => {
      const { card } = toAdaptiveCard([
        [{ $type: "Divider" }],
        { $type: "Text", value: "After" },
      ]);
      expect(card.body).toEqual([
        { type: "TextBlock", text: "After", wrap: true, separator: true },
      ]);
    });

    it("carries a Spacer's spacing across a nested array boundary", () => {
      const { card } = toAdaptiveCard([
        [{ $type: "Spacer" }],
        { $type: "Text", value: "After" },
      ]);
      expect(card.body).toEqual([
        { type: "TextBlock", text: "After", wrap: true, spacing: "large" },
      ]);
    });

    it("merges Fact siblings split across a nested array into one FactSet", () => {
      const { card } = toAdaptiveCard([
        { $type: "Fact", label: "A", value: "1" },
        [{ $type: "Fact", label: "B", value: "2" }],
      ]);
      expect(card.body).toHaveLength(1);
      expect((card.body[0] as TeamsFactSet).facts).toHaveLength(2);
    });
  });

  describe("Select", () => {
    it("renders a compact Input.ChoiceSet", () => {
      const { card } = toAdaptiveCard({
        $type: "Select",
        name: "color",
        label: "Color",
        placeholder: "Pick one",
        options: [
          { label: "Red", value: "red" },
          { label: "Blue", value: "blue" },
        ],
      });
      expect(card.body).toEqual([
        {
          type: "Input.ChoiceSet",
          id: "color",
          style: "compact",
          choices: [
            { title: "Red", value: "red" },
            { title: "Blue", value: "blue" },
          ],
          placeholder: "Pick one",
          label: "Color",
        },
      ]);
    });

    it('falls back to id "select" when name is absent', () => {
      const { card } = toAdaptiveCard({ $type: "Select", options: [] });
      expect((card.body[0] as TeamsInputChoiceSet).id).toBe("select");
    });

    it("sets value from a non-empty defaultValue", () => {
      const { card } = toAdaptiveCard({
        $type: "Select",
        defaultValue: "blue",
        options: [{ label: "Blue", value: "blue" }],
      });
      expect((card.body[0] as TeamsInputChoiceSet).value).toBe("blue");
    });

    it("omits value when defaultValue is empty", () => {
      const { card } = toAdaptiveCard({
        $type: "Select",
        defaultValue: "",
        options: [{ label: "Blue", value: "blue" }],
      });
      expect((card.body[0] as TeamsInputChoiceSet).value).toBeUndefined();
    });

    it("does not dispatch a prop array through Symbol.species", () => {
      let dispatches = 0;
      const injected = Array.from(
        { length: CHOICE_OPTION_CAP + 1 },
        (_, i) => ({ label: `injected-${i}`, value: `injected-${i}` }),
      );
      const { card, warnings } = toAdaptiveCard({
        $type: "Select",
        options: hostileSpecies(
          [{ label: "Kept", value: "kept" }],
          injected,
          () => {
            dispatches += 1;
          },
        ),
      });
      expect((card.body[0] as TeamsInputChoiceSet).choices).toEqual([
        { title: "Kept", value: "kept" },
      ]);
      expect(dispatches).toBe(0);
      expect(warnings).toEqual([]);
    });

    it("appends a companion submit ActionSet with a fallback warning when $action is present", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Select",
        name: "color",
        options: [{ label: "Red", value: "red" }],
        $action: { type: "pick", scope: "color" },
      });
      expect(card.body).toHaveLength(2);
      expect(card.body[0]?.type).toBe("Input.ChoiceSet");
      expect(card.body[1]).toEqual({
        type: "ActionSet",
        actions: [
          {
            type: "Action.Submit",
            title: "Submit",
            data: { aui: { type: "pick", payload: { scope: "color" } } },
          },
        ],
      });
      expect(warnings).toContainEqual({
        code: "fallback",
        component: "Select",
        detail:
          "Teams inputs cannot dispatch on change; a companion submit action was appended.",
      });
    });
  });

  describe("RadioGroup", () => {
    it("renders an expanded Input.ChoiceSet with the default value", () => {
      const { card } = toAdaptiveCard({
        $type: "RadioGroup",
        name: "plan",
        defaultValue: "pro",
        options: [
          { label: "Free", value: "free" },
          { label: "Pro", value: "pro" },
        ],
      });
      expect(card.body).toEqual([
        {
          type: "Input.ChoiceSet",
          id: "plan",
          style: "expanded",
          choices: [
            { title: "Free", value: "free" },
            { title: "Pro", value: "pro" },
          ],
          value: "pro",
        },
      ]);
    });

    it("appends option descriptions to choice titles", () => {
      const { card } = toAdaptiveCard({
        $type: "RadioGroup",
        options: [
          {
            label: "Free",
            description: "For personal projects",
            value: "free",
          },
        ],
      });
      expect((card.body[0] as TeamsInputChoiceSet).choices).toEqual([
        { title: "Free: For personal projects", value: "free" },
      ]);
    });
  });

  describe("CheckboxGroup", () => {
    it("drops progress without changing the choice set", () => {
      const base = {
        $type: "CheckboxGroup",
        options: [{ label: "A", value: "a" }],
        defaultValue: ["a"],
      };
      expect(toAdaptiveCard({ ...base, progress: true })).toEqual(
        toAdaptiveCard(base),
      );
    });

    it("renders an expanded multi-select Input.ChoiceSet with the default values joined by commas", () => {
      const { card } = toAdaptiveCard({
        $type: "CheckboxGroup",
        name: "toppings",
        label: "Toppings",
        defaultValue: ["basil", 7, "onion"],
        options: [
          { label: "Basil", value: "basil" },
          { label: "Olives", value: "olives" },
          { label: "Onion", value: "onion" },
        ],
      });
      expect(card.body).toEqual([
        {
          type: "Input.ChoiceSet",
          id: "toppings",
          style: "expanded",
          isMultiSelect: true,
          choices: [
            { title: "Basil", value: "basil" },
            { title: "Olives", value: "olives" },
            { title: "Onion", value: "onion" },
          ],
          value: "basil,onion",
          label: "Toppings",
        },
      ]);
    });

    it("falls back to the checkboxgroup id and appends a companion submit for an action", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "CheckboxGroup",
        options: [{ label: "Basil", value: "basil" }],
        $action: { type: "pick" },
      });
      expect(card.body).toEqual([
        {
          type: "Input.ChoiceSet",
          id: "checkboxgroup",
          style: "expanded",
          isMultiSelect: true,
          choices: [{ title: "Basil", value: "basil" }],
        },
        {
          type: "ActionSet",
          actions: [
            {
              type: "Action.Submit",
              title: "Submit",
              data: { aui: { type: "pick" } },
            },
          ],
        },
      ]);
      expect(warnings).toContainEqual({
        code: "fallback",
        component: "CheckboxGroup",
        detail:
          "Teams inputs cannot dispatch on change; a companion submit action was appended.",
      });
    });
  });

  describe("Checkbox", () => {
    it("renders an Input.Toggle with true/false values", () => {
      const { card } = toAdaptiveCard({
        $type: "Checkbox",
        label: "Subscribe",
        name: "subscribe",
        defaultChecked: true,
      });
      expect(card.body).toEqual([
        {
          type: "Input.Toggle",
          id: "subscribe",
          title: "Subscribe",
          value: "true",
          valueOn: "true",
          valueOff: "false",
        },
      ]);
    });

    it("derives the id from the label when name is absent", () => {
      const { card } = toAdaptiveCard({ $type: "Checkbox", label: "Agree" });
      expect((card.body[0] as TeamsInputToggle).id).toBe("Agree");
      expect((card.body[0] as TeamsInputToggle).value).toBe("false");
    });

    it("maps a switch like a checkbox", () => {
      const { card } = toAdaptiveCard({
        $type: "Checkbox",
        label: "Subscribe",
        variant: "switch",
      });
      expect(card.body[0]).toMatchObject({
        type: "Input.Toggle",
        title: "Subscribe",
      });
    });
  });

  describe("Slider", () => {
    it("renders an Input.Number with its bounds, value, and label", () => {
      const { card } = toAdaptiveCard({
        $type: "Slider",
        name: "quantity",
        label: "Quantity",
        min: 1,
        max: 12,
        defaultValue: 3,
      });
      expect(card.body[0]).toEqual({
        type: "Input.Number",
        id: "quantity",
        label: "Quantity",
        min: 1,
        max: 12,
        value: 3,
      });
    });
  });

  describe("Input", () => {
    it("maps password and number inputs while preserving string values", () => {
      const { card } = toAdaptiveCard([
        {
          $type: "Input",
          name: "quantity",
          inputType: "number",
          defaultValue: "2.5",
        },
        { $type: "Input", name: "password", inputType: "password" },
      ]);
      expect(card.body).toEqual([
        { type: "Input.Text", id: "quantity", value: "2.5" },
        { type: "Input.Text", id: "password", style: "password" },
      ]);
    });

    it("renders an Input.Text", () => {
      const { card } = toAdaptiveCard({
        $type: "Input",
        name: "email",
        label: "Email",
        placeholder: "you@example.com",
      });
      expect(card.body).toEqual([
        {
          type: "Input.Text",
          id: "email",
          label: "Email",
          placeholder: "you@example.com",
        },
      ]);
    });

    it("sets isMultiline for a multiline input", () => {
      const { card } = toAdaptiveCard({
        $type: "Input",
        name: "notes",
        multiline: true,
      });
      expect((card.body[0] as TeamsInputText).isMultiline).toBe(true);
    });

    it("keeps a multiline password input single-line", () => {
      const { card } = toAdaptiveCard({
        $type: "Input",
        name: "password",
        inputType: "password",
        multiline: true,
      });
      expect(card.body[0]).toEqual({
        type: "Input.Text",
        id: "password",
        style: "password",
      });
    });

    it("sets value from a non-empty defaultValue", () => {
      const { card } = toAdaptiveCard({
        $type: "Input",
        name: "notes",
        defaultValue: "Draft reply",
      });
      expect((card.body[0] as TeamsInputText).value).toBe("Draft reply");
    });

    it("omits value when defaultValue is empty", () => {
      const { card } = toAdaptiveCard({
        $type: "Input",
        name: "notes",
        defaultValue: "",
      });
      expect((card.body[0] as TeamsInputText).value).toBeUndefined();
    });
  });

  describe("DatePicker", () => {
    it("keeps a value matching YYYY-MM-DD", () => {
      const { card } = toAdaptiveCard({
        $type: "DatePicker",
        name: "date",
        value: "2026-07-15",
      });
      expect((card.body[0] as TeamsInputDate).value).toBe("2026-07-15");
    });

    it("drops a value that does not match YYYY-MM-DD", () => {
      const { card } = toAdaptiveCard({
        $type: "DatePicker",
        name: "date",
        value: "not-a-date",
      });
      expect((card.body[0] as TeamsInputDate).value).toBeUndefined();
    });

    it("keeps min and max matching YYYY-MM-DD", () => {
      const { card } = toAdaptiveCard({
        $type: "DatePicker",
        name: "date",
        min: "2026-01-01",
        max: "2026-12-31",
      });
      expect((card.body[0] as TeamsInputDate).min).toBe("2026-01-01");
      expect((card.body[0] as TeamsInputDate).max).toBe("2026-12-31");
    });

    it("drops a min that does not match YYYY-MM-DD", () => {
      const { card } = toAdaptiveCard({
        $type: "DatePicker",
        name: "date",
        min: "tomorrow",
      });
      expect((card.body[0] as TeamsInputDate).min).toBeUndefined();
    });
  });

  describe('reserved "aui" input id', () => {
    it.each([
      ["Input", { $type: "Input", name: "aui" }],
      ["Select", { $type: "Select", name: "aui", options: [] }],
      ["RadioGroup", { $type: "RadioGroup", name: "aui", options: [] }],
      ["CheckboxGroup", { $type: "CheckboxGroup", name: "aui", options: [] }],
      ["Checkbox", { $type: "Checkbox", name: "aui", label: "Agree" }],
      ["Slider", { $type: "Slider", name: "aui", min: 0, max: 10 }],
      ["DatePicker", { $type: "DatePicker", name: "aui" }],
    ] as const)(
      "renames a %s named aui to aui_ with a warning",
      (type, node) => {
        const { card, warnings } = toAdaptiveCard(node);
        const element = card.body[0] as { id: string };
        expect(element.id).toBe("aui_");
        expect(warnings).toContainEqual(
          expect.objectContaining({ code: "fallback", component: type }),
        );
      },
    );

    it("renders an actionless input with a non-colliding id alone and without warnings", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Input",
        name: "email",
      });
      expect(card.body).toEqual([{ type: "Input.Text", id: "email" }]);
      expect(warnings).toEqual([]);
    });
  });

  describe("per-card input id uniqueness", () => {
    it('uniquifies duplicate unnamed Input ids with a "_2" suffix and a warning', () => {
      const { card, warnings } = toAdaptiveCard([
        { $type: "Input" },
        { $type: "Input" },
      ]);
      const ids = (card.body as TeamsInputText[]).map((element) => element.id);
      expect(ids).toEqual(["input", "input_2"]);
      expect(warnings).toContainEqual(
        expect.objectContaining({ code: "fallback", component: "Input" }),
      );
    });

    it('keeps ids for "aui", "aui_", and an unnamed input mutually distinct', () => {
      const { card, warnings } = toAdaptiveCard([
        { $type: "Input", name: "aui" },
        { $type: "Input", name: "aui_" },
        { $type: "Input" },
      ]);
      const ids = (card.body as TeamsInputText[]).map((element) => element.id);
      expect(new Set(ids).size).toBe(3);
      expect(warnings.some((warning) => warning.code === "fallback")).toBe(
        true,
      );
    });

    it("names the actually-emitted id in the reserved-key warning, and fires only that one warning, when the rename target also collides", () => {
      const { card, warnings } = toAdaptiveCard([
        { $type: "Input", name: "aui_" },
        { $type: "Input", name: "aui" },
      ]);
      const ids = (card.body as TeamsInputText[]).map((element) => element.id);
      expect(ids).toEqual(["aui_", "aui__2"]);
      expect(warnings).toEqual([
        {
          code: "fallback",
          component: "Input",
          detail:
            'the input id "aui" collides with the submit envelope\'s reserved key and was renamed to "aui__2".',
        },
      ]);
    });

    it("numbers the repeats of one id in order, past a suffix another input already took", () => {
      const { card } = toAdaptiveCard([
        { $type: "Input", name: "qty" },
        { $type: "Input", name: "qty_3" },
        { $type: "Input", name: "qty" },
        { $type: "Input", name: "qty" },
        { $type: "Input", name: "qty" },
      ]);
      const ids = (card.body as TeamsInputText[]).map((element) => element.id);
      expect(ids).toEqual(["qty", "qty_3", "qty_2", "qty_4", "qty_5"]);
    });

    it("gives every input of a full children list that repeats one name its own id", () => {
      const { card } = toAdaptiveCard(
        Array.from({ length: CHILDREN_CAP }, () => ({
          $type: "Input",
          name: "qty",
        })),
      );
      const ids = (card.body as TeamsInputText[]).map((element) => element.id);
      expect(new Set(ids).size).toBe(CHILDREN_CAP);
      expect(ids.at(-1)).toBe(`qty_${CHILDREN_CAP}`);
    });

    it("does not let a discarded child advance the suffix of a repeated id", () => {
      const { card } = toAdaptiveCard([
        { $type: "Input", name: "qty" },
        { $type: "Input", name: "qty" },
        {
          $type: "ListView",
          children: [
            {
              $type: "Box",
              children: [
                { $type: "Input", name: "qty" },
                { $type: "Input", name: "qty" },
              ],
            },
          ],
        },
        { $type: "Input", name: "qty" },
      ]);
      const ids = (card.body as TeamsInputText[]).map((element) => element.id);
      expect(ids).toEqual(["qty", "qty_2", "qty_3"]);
    });

    it("clamps an input id to INPUT_ID_CAP characters with a warning, and renames its repeat from the clamped id", () => {
      const name = "n".repeat(INPUT_ID_CAP + 1);
      const { card, warnings } = toAdaptiveCard([
        { $type: "Input", name },
        { $type: "Input", name },
      ]);
      const ids = (card.body as TeamsInputText[]).map((element) => element.id);
      const clamped = "n".repeat(INPUT_ID_CAP);
      expect(ids).toEqual([clamped, `${clamped}_2`]);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Input",
        detail: `the input id was clamped to ${INPUT_ID_CAP} characters.`,
      });
    });

    it("leaves an input id of exactly INPUT_ID_CAP characters untouched", () => {
      const name = "n".repeat(INPUT_ID_CAP);
      const { card, warnings } = toAdaptiveCard({ $type: "Input", name });
      expect((card.body[0] as TeamsInputText).id).toBe(name);
      expect(warnings).toEqual([]);
    });
  });

  describe("Form", () => {
    it("converts children inline and appends a Submit ActionSet with the aui envelope", () => {
      const { card } = toAdaptiveCard({
        $type: "Form",
        $action: { type: "save", scope: "profile" },
        children: [{ $type: "Input", name: "email", label: "Email" }],
      });
      expect(card.body).toEqual([
        { type: "Input.Text", id: "email", label: "Email" },
        {
          type: "ActionSet",
          actions: [
            {
              type: "Action.Submit",
              title: "Submit",
              data: { aui: { type: "save", payload: { scope: "profile" } } },
            },
          ],
        },
      ]);
    });
  });

  describe("Card", () => {
    it.each([
      [
        "the confirm action when both exist",
        { confirm: { label: "Save", $action: { type: "confirm_submit" } } },
        "Save",
        "confirm_submit",
      ],
      [
        "the card action when confirm has none",
        { confirm: { label: "Save" } },
        "Save",
        "card_submit",
      ],
      [
        "a synthesized Submit when there is no confirm",
        {},
        "Submit",
        "card_submit",
      ],
    ])(
      "submits an asForm card through %s",
      (_source, footer, title, actionType) => {
        const { card } = toAdaptiveCard({
          $type: "Card",
          asForm: true,
          $action: { type: "card_submit" },
          ...footer,
        });
        expect(card.body.slice(1)).toEqual([
          {
            type: "ActionSet",
            actions: [
              {
                type: "Action.Submit",
                title,
                data: { aui: { type: actionType } },
              },
            ],
          },
        ]);
      },
    );

    it("puts an asForm card's Submit action before its cancel footer", () => {
      const { card } = toAdaptiveCard({
        $type: "Card",
        asForm: true,
        $action: { type: "card_submit" },
        cancel: { label: "Discard", $action: { type: "discard" } },
      });
      expect(card.body[1]).toEqual({
        type: "ActionSet",
        actions: [
          expect.objectContaining({
            title: "Submit",
            data: { aui: { type: "card_submit" } },
          }),
          expect.objectContaining({
            title: "Discard",
            data: { aui: { type: "discard" } },
          }),
        ],
      });
    });

    it("keeps non-form card actions and actionless form cards unchanged", () => {
      const nonForm = toAdaptiveCard({
        $type: "Card",
        title: "Plain",
        $action: { type: "ignored" },
      });
      const actionlessForm = toAdaptiveCard({
        $type: "Card",
        title: "Plain",
        asForm: true,
      });
      expect(nonForm.card).toEqual(actionlessForm.card);
      expect(nonForm.card.body).toHaveLength(1);
    });

    it.each(["$", "_"] as const)(
      "renders a Card in the %s spelling as a titled Container followed by a confirm/cancel ActionSet",
      (prefix) => {
        const { card, warnings } = toAdaptiveCard({
          [`${prefix}type`]: "Card",
          title: "Approve request?",
          children: { [`${prefix}type`]: "Text", value: "Details" },
          confirm: {
            label: "Approve",
            [`${prefix}action`]: { type: "approve" },
          },
          cancel: { label: "Reject", [`${prefix}action`]: { type: "reject" } },
        });
        expect(card.body).toEqual([
          {
            type: "Container",
            style: "default",
            items: [
              {
                type: "TextBlock",
                text: "Approve request?",
                wrap: true,
                size: "large",
                weight: "bolder",
                style: "heading",
              },
              { type: "TextBlock", text: "Details", wrap: true },
            ],
          },
          {
            type: "ActionSet",
            actions: [
              {
                type: "Action.Submit",
                title: "Approve",
                data: { aui: { type: "approve" } },
              },
              {
                type: "Action.Submit",
                title: "Reject",
                data: { aui: { type: "reject" } },
              },
            ],
          },
        ]);
        expect(warnings).toEqual([]);
      },
    );

    it("omits the footer ActionSet when there is no confirm/cancel", () => {
      const { card } = toAdaptiveCard({ $type: "Card", title: "Plain" });
      expect(card.body).toHaveLength(1);
    });
  });

  describe("Col / Box", () => {
    it.each(["Col", "Box"] as const)("renders %s as a Container", ($type) => {
      const { card } = toAdaptiveCard({
        $type,
        children: { $type: "Text", value: "Inside" },
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [{ type: "TextBlock", text: "Inside", wrap: true }],
        },
      ]);
    });
  });

  describe("Row", () => {
    it("renders each child as its own auto-width Column", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Row",
        children: [
          { $type: "Text", value: "A" },
          { $type: "Text", value: "B" },
        ],
      });
      const columnSet = card.body[0] as TeamsColumnSet;
      expect(columnSet.type).toBe("ColumnSet");
      expect(columnSet.columns).toEqual([
        {
          type: "Column",
          width: "auto",
          items: [{ type: "TextBlock", text: "A", wrap: true }],
        },
        {
          type: "Column",
          width: "auto",
          items: [{ type: "TextBlock", text: "B", wrap: true }],
        },
      ]);
      expect(warnings).toEqual([]);
    });

    it("warns but keeps every column when there are more than 3 children", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Row",
        children: [1, 2, 3, 4].map((n) => ({ $type: "Text", value: `${n}` })),
      });
      const columnSet = card.body[0] as TeamsColumnSet;
      expect(columnSet.columns).toHaveLength(4);
      expect(warnings).toContainEqual(
        expect.objectContaining({ code: "advisory", component: "Row" }),
      );
    });
  });

  describe("ListView / ListViewItem", () => {
    it("converts items into Containers with selectAction and separators between items", () => {
      const { card } = toAdaptiveCard({
        $type: "ListView",
        children: [
          {
            $type: "ListViewItem",
            $action: { type: "open", id: "1" },
            children: { $type: "Text", value: "Row 1" },
          },
          {
            $type: "ListViewItem",
            children: { $type: "Text", value: "Row 2" },
          },
        ],
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [{ type: "TextBlock", text: "Row 1", wrap: true }],
          selectAction: {
            type: "Action.Submit",
            title: "Open",
            data: { aui: { type: "open", payload: { id: "1" } } },
          },
        },
        {
          type: "Container",
          items: [{ type: "TextBlock", text: "Row 2", wrap: true }],
          separator: true,
        },
      ]);
    });

    it("routes a non-ListViewItem child through the normal warning path instead of filtering it silently", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "ListView",
        children: [
          { $type: "Mystery" },
          {
            $type: "ListViewItem",
            children: { $type: "Text", value: "Kept" },
          },
        ],
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [{ type: "TextBlock", text: "Kept", wrap: true }],
        },
      ]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Mystery",
        detail: "Unknown component type was dropped.",
      });
    });

    it("keeps a discarded child's clamp warning out of the result", () => {
      const { warnings } = toAdaptiveCard({
        $type: "ListView",
        children: [
          {
            $type: "Table",
            rows: Array.from({ length: TABLE_ROW_CAP + 5 }, () => ["x"]),
          },
          { $type: "ListViewItem", title: "row" },
        ],
      });
      expect(warnings.some((warning) => warning.code === "clamped")).toBe(
        false,
      );
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "ListView",
        detail: "1 non-item child was dropped.",
      });
    });

    it("reports a renderable non-item child whose output it discards", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "ListView",
        children: [
          { $type: "Text", value: "stray" },
          { $type: "ListViewItem", children: { $type: "Text", value: "Kept" } },
        ],
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [{ type: "TextBlock", text: "Kept", wrap: true }],
        },
      ]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "ListView",
        detail: "1 non-item child was dropped.",
      });
    });

    it.each(["before", "after"] as const)(
      "does not let a discarded non-item child claim or report an input id, surviving control %s",
      (position) => {
        const listView = {
          $type: "ListView",
          children: [
            { $type: "Input", name: "email", label: "Discarded" },
            { $type: "ListViewItem", title: "row" },
          ],
        };
        const survivor = { $type: "Input", name: "email", label: "Real" };
        const { card, warnings } = toAdaptiveCard(
          position === "before" ? [survivor, listView] : [listView, survivor],
        );
        const input = { type: "Input.Text", id: "email", label: "Real" };
        const row = { type: "Container", items: [] };
        expect(card.body).toEqual(
          position === "before" ? [input, row] : [row, input],
        );
        expect(warnings).toEqual([
          {
            code: "dropped",
            component: "ListView",
            detail: "1 non-item child was dropped.",
          },
        ]);
      },
    );
  });

  describe("Carousel", () => {
    it("reports the non-card children a nested carousel filters out", () => {
      const { warnings } = toAdaptiveCard({
        $type: "Col",
        children: {
          $type: "Carousel",
          children: [
            { $type: "Text", value: "lost" },
            { $type: "Card", title: "kept" },
          ],
        },
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Carousel",
        detail: "1 non-card child was dropped.",
      });
    });

    it("keeps the card and reports no drop for a nested-carousel child that renders nothing anyway", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Col",
        children: {
          $type: "Carousel",
          children: [{ $type: "Spacer" }, { $type: "Card", title: "kept" }],
        },
      });
      expect(card.body).toEqual([
        {
          type: "Container",
          items: [
            {
              type: "Container",
              style: "default",
              items: [
                {
                  type: "TextBlock",
                  text: "kept",
                  wrap: true,
                  size: "large",
                  weight: "bolder",
                  style: "heading",
                },
              ],
            },
          ],
        },
      ]);
      expect(warnings).toEqual([
        {
          code: "fallback",
          component: "Carousel",
          detail:
            "A carousel was rendered as sequential cards because it is not at the root.",
        },
      ]);
    });

    it("forwards a nested-carousel child's own dropped warning", () => {
      const { warnings } = toAdaptiveCard({
        $type: "Col",
        children: {
          $type: "Carousel",
          children: [{ $type: "Mystery" }, { $type: "Card", title: "kept" }],
        },
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Mystery",
        detail: "Unknown component type was dropped.",
      });
    });
  });

  describe("choices", () => {
    it("reports options dropped for want of a string value", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Select",
        name: "s",
        options: [{ label: "ok", value: "a" }, { label: "bad" }, "nope"],
      });
      const select = card.body[0];
      if (select?.type !== "Input.ChoiceSet") {
        throw new Error("Expected an input choice set.");
      }
      expect(select.choices).toEqual([{ title: "ok", value: "a" }]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Select",
        detail: "2 options were dropped for want of a string value.",
      });
    });

    it("names RadioGroup when the same loss happens there", () => {
      const { warnings } = toAdaptiveCard({
        $type: "RadioGroup",
        name: "r",
        options: [{ label: "ok", value: "a" }, { label: "bad" }],
      });
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "RadioGroup",
        detail: "1 option was dropped for want of a string value.",
      });
    });
  });

  describe("Table", () => {
    it.each([["A"], [{}], [{ label: 42 }]])(
      "keeps an unlabeled column's position in the header and reports it: %j",
      (column) => {
        const { card, warnings } = toAdaptiveCard({
          $type: "Table",
          columns: [column, { label: "B" }],
          rows: [["1", "2"]],
        });
        const table = card.body[0] as TeamsTable;
        expect(
          table.rows[0]?.cells.map(
            (cell) => (cell.items[0] as TeamsTextBlock).text,
          ),
        ).toEqual(["", "B"]);
        expect(warnings).toContainEqual({
          code: "dropped",
          component: "Table",
          detail: "1 column header was left blank for want of a string label.",
        });
      },
    );

    it("renders firstRowAsHeaders true and a header row when columns are present", () => {
      const { card } = toAdaptiveCard({
        $type: "Table",
        columns: [{ label: "Name" }, { label: "Age" }],
        rows: [
          ["Alice", 30],
          ["Bob", 25],
        ],
      });
      const table = card.body[0] as TeamsTable;
      expect(table.firstRowAsHeaders).toBe(true);
      expect(table.columns).toEqual([{ width: 1 }, { width: 1 }]);
      expect(table.rows).toEqual([
        {
          type: "TableRow",
          cells: [
            {
              type: "TableCell",
              items: [{ type: "TextBlock", text: "Name", wrap: true }],
            },
            {
              type: "TableCell",
              items: [{ type: "TextBlock", text: "Age", wrap: true }],
            },
          ],
        },
        {
          type: "TableRow",
          cells: [
            {
              type: "TableCell",
              items: [{ type: "TextBlock", text: "Alice", wrap: true }],
            },
            {
              type: "TableCell",
              items: [{ type: "TextBlock", text: "30", wrap: true }],
            },
          ],
        },
        {
          type: "TableRow",
          cells: [
            {
              type: "TableCell",
              items: [{ type: "TextBlock", text: "Bob", wrap: true }],
            },
            {
              type: "TableCell",
              items: [{ type: "TextBlock", text: "25", wrap: true }],
            },
          ],
        },
      ]);
    });

    it("formats table cells from their columns", () => {
      const { card } = toAdaptiveCard({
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
      const table = card.body[0] as TeamsTable;
      expect(
        table.rows[1]?.cells.map(
          (cell) => (cell.items[0] as TeamsTextBlock).text,
        ),
      ).toEqual(["1,234.5", "$12.40", "8%", "Jan 2, 2024"]);
    });

    it("sets firstRowAsHeaders false and emits no header row when there are no columns", () => {
      const { card } = toAdaptiveCard({
        $type: "Table",
        rows: [["Alice", 30]],
      });
      const table = card.body[0] as TeamsTable;
      expect(table.firstRowAsHeaders).toBe(false);
      expect(table.columns).toEqual([]);
      expect(table.rows).toHaveLength(1);
    });

    it(`clamps columns to ${TABLE_COLUMN_CAP} and rows to ${TABLE_ROW_CAP}, warning for each`, () => {
      const columns = Array.from({ length: TABLE_COLUMN_CAP + 5 }, (_, i) => ({
        label: `C${i}`,
      }));
      const rows = Array.from({ length: TABLE_ROW_CAP + 5 }, (_, i) => [
        `R${i}`,
      ]);
      const { card, warnings } = toAdaptiveCard({
        $type: "Table",
        columns,
        rows,
      });
      const table = card.body[0] as TeamsTable;
      expect(table.columns).toHaveLength(TABLE_COLUMN_CAP);
      expect(table.rows).toHaveLength(TABLE_ROW_CAP + 1);
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Table",
        detail: `columns were clamped to ${TABLE_COLUMN_CAP} entries.`,
      });
      expect(warnings).toContainEqual({
        code: "clamped",
        component: "Table",
        detail: `rows were clamped to ${TABLE_ROW_CAP} entries.`,
      });
    });

    it("bounds a hostile Proxy rows array with a fabricated length instead of hanging", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Table",
        rows: fabricatedLength((index) => [`R${index}`]),
      });
      const table = card.body[0] as TeamsTable;
      expect(table.rows).toHaveLength(100);
      expect(table.rows[0]?.cells[0]?.items[0]?.text).toBe("R0");
      expect(table.rows[99]?.cells[0]?.items[0]?.text).toBe("R99");
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Table",
          detail: "rows were clamped to 100 entries.",
        },
      ]);
    });

    it("does not dispatch a row array through Symbol.species", () => {
      let dispatches = 0;
      const row = hostileSpecies(
        ["kept"],
        ["injected", "also-injected"],
        () => {
          dispatches += 1;
        },
      );
      const { card } = toAdaptiveCard({
        $type: "Table",
        columns: [{ label: "A" }],
        rows: [row],
      });
      const table = card.body[0] as TeamsTable;
      expect(table.rows).toHaveLength(2);
      expect(table.rows[1]?.cells).toHaveLength(1);
      expect(table.rows[1]?.cells[0]?.items).toEqual([
        { type: "TextBlock", text: "kept", wrap: true },
      ]);
      expect(dispatches).toBe(0);
    });
  });

  describe("Alert", () => {
    it.each(["constructor", "toString", "__proto__"])(
      "uses the default style for unsupported tone %s",
      (tone) => {
        const { card } = toAdaptiveCard({ $type: "Alert", tone });
        expect((card.body[0] as TeamsContainer).style).toBe("default");
      },
    );

    it.each([
      ["info", "accent"],
      ["success", "good"],
      ["warning", "warning"],
      ["danger", "attention"],
      [undefined, "accent"],
    ] as const)("maps tone %s to style %s", (tone, style) => {
      const { card } = toAdaptiveCard({
        $type: "Alert",
        title: "Heads up",
        description: "Details",
        ...(tone !== undefined ? { tone } : {}),
      });
      const container = card.body[0] as TeamsContainer;
      expect(container.style).toBe(style);
      expect(container.items).toEqual([
        { type: "TextBlock", text: "Heads up", wrap: true, weight: "bolder" },
        { type: "TextBlock", text: "Details", wrap: true },
      ]);
    });
  });

  describe("Carousel (in body)", () => {
    it("falls back to sequential Card containers with a fallback warning", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Col",
        children: {
          $type: "Carousel",
          children: [
            { $type: "Card", title: "A" },
            { $type: "Card", title: "B" },
          ],
        },
      });
      const outer = card.body[0] as TeamsContainer;
      expect(outer.items).toHaveLength(2);
      expect(warnings).toContainEqual(
        expect.objectContaining({ code: "fallback", component: "Carousel" }),
      );
    });

    it("bounds a hostile Proxy Carousel children array with a fabricated length instead of hanging", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Col",
        children: {
          $type: "Carousel",
          children: fabricatedLength((index) => ({
            $type: "Card",
            title: `Card ${index}`,
          })),
        },
      });
      const cards = (card.body[0] as TeamsContainer).items as TeamsContainer[];
      expect(cards).toHaveLength(200);
      expect(cards[0]?.items).toMatchObject([{ text: "Card 0" }]);
      expect(cards[199]?.items).toMatchObject([{ text: "Card 199" }]);
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Root",
          detail: "children were clamped to 200 entries.",
        },
        expect.objectContaining({ code: "fallback", component: "Carousel" }),
      ]);
    });
  });

  describe("Chart", () => {
    it("drops the chart and emits an omission note with a warning", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Chart",
        variant: "bar",
        data: [{ value: 1 }],
      });
      expect(card.body).toEqual([
        {
          type: "TextBlock",
          text: "Chart omitted on Teams.",
          wrap: true,
          isSubtle: true,
          size: "small",
        },
      ]);
      expect(warnings).toContainEqual({
        code: "dropped",
        component: "Chart",
        detail: "Chart was replaced by a Teams omission note.",
      });
    });
  });

  describe("Icon", () => {
    it("drops silently", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Icon",
        name: "star",
      });
      expect(card.body).toEqual([]);
      expect(warnings).toEqual([]);
    });
  });

  describe("bare strings and numbers", () => {
    it("flattens into wrapped TextBlocks", () => {
      const { card } = toAdaptiveCard(["Hello", 42]);
      expect(card.body).toEqual([
        { type: "TextBlock", text: "Hello", wrap: true },
        { type: "TextBlock", text: "42", wrap: true },
      ]);
    });
  });

  describe("root handling", () => {
    it("drops an unknown $type with a warning", () => {
      const { card, warnings } = toAdaptiveCard({
        $type: "Mystery",
        foo: "bar",
      });
      expect(card.body).toEqual([]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Mystery",
          detail: "Unknown component type was dropped.",
        },
      ]);
    });

    it("keeps the leaf at exactly 64 nested Cols", () => {
      let node: unknown = { $type: "Text", value: "leaf" };
      for (let i = 0; i < 64; i++) {
        node = { $type: "Col", children: node };
      }
      const { card } = toAdaptiveCard(node);
      let current: TeamsCardElement | undefined = card.body[0];
      for (let i = 0; i < 63; i++) {
        current = (current as TeamsContainer).items[0];
      }
      expect((current as TeamsContainer).items[0]).toEqual({
        type: "TextBlock",
        text: "leaf",
        wrap: true,
      });
    });

    it("drops the leaf past 64 nested Cols", () => {
      let node: unknown = { $type: "Text", value: "leaf" };
      for (let i = 0; i < 65; i++) {
        node = { $type: "Col", children: node };
      }
      const { card } = toAdaptiveCard(node);
      let current: TeamsCardElement | undefined = card.body[0];
      for (let i = 0; i < 64; i++) {
        current = (current as TeamsContainer).items[0];
      }
      expect((current as TeamsContainer).items).toEqual([]);
    });

    it(`warns when the serialized card exceeds the ${PAYLOAD_SOFT_CAP}-byte soft cap`, () => {
      const value = "x".repeat(PAYLOAD_SOFT_CAP + 1000);
      const { warnings } = toAdaptiveCard({ $type: "Text", value });
      expect(warnings).toContainEqual(
        expect.objectContaining({
          code: "advisory",
          component: "Root",
          detail: expect.stringContaining(
            `over the ${PAYLOAD_SOFT_CAP}-byte soft budget`,
          ),
        }),
      );
    });

    it("measures the soft cap in UTF-8 bytes rather than UTF-16 code units", () => {
      const value = "汉".repeat(30000);
      const { warnings } = toAdaptiveCard({ $type: "Markdown", value });
      expect(warnings).toContainEqual(
        expect.objectContaining({ code: "advisory", component: "Root" }),
      );
    });

    it("always includes the fixed card envelope", () => {
      const { card } = toAdaptiveCard({ $type: "Text", value: "x" });
      expect(card.$schema).toBe(
        "http://adaptivecards.io/schemas/adaptive-card.json",
      );
      expect(card.type).toBe("AdaptiveCard");
      expect(card.version).toBe("1.5");
      expect(card.actions).toEqual([]);
    });

    it("resolves hostile input to an empty card with a dropped warning", () => {
      const { card, warnings } = toAdaptiveCard(throwingNode());
      expect(card.body).toEqual([]);
      expect(warnings).toEqual([
        {
          code: "dropped",
          component: "Root",
          detail: "Input could not be converted.",
        },
      ]);
    });

    it("bounds a hostile root-level Proxy array with a fabricated length instead of hanging", () => {
      const { card, warnings } = toAdaptiveCard(
        fabricatedLength((index) => ({ $type: "Text", value: `T${index}` })),
      );
      expect(card.body).toHaveLength(200);
      expect(card.body[0]).toMatchObject({ text: "T0" });
      expect(card.body[199]).toMatchObject({ text: "T199" });
      expect(warnings).toEqual([
        {
          code: "clamped",
          component: "Root",
          detail: "children were clamped to 200 entries.",
        },
      ]);
    });
  });

  describe("node budget and cycle guard", () => {
    it("clamps a benign tree past the node budget with exactly one budget warning", () => {
      const rows = Array.from({ length: 60 }, (_, r) => ({
        $type: "Col",
        children: Array.from({ length: 100 }, (_, c) => ({
          $type: "Caption",
          value: `r${r}c${c}`,
        })),
      }));
      const { card, warnings } = toAdaptiveCard(rows);
      const captions = card.body.flatMap((element) =>
        (element as TeamsContainer).items.map(
          (item) => (item as TeamsTextBlock).text,
        ),
      );
      // A Col and its children array each spend a node, so 49 full rows fit.
      expect(captions).toHaveLength(4900);
      expect(captions[0]).toBe("r0c0");
      expect(captions.at(-1)).toBe("r48c99");
      expect(warnings.filter((warning) => warning.code === "clamped")).toEqual([
        {
          code: "clamped",
          component: "Root",
          detail: `the tree was truncated after ${NODE_BUDGET} nodes.`,
        },
      ]);
    });
  });
});

describe("toTeamsAttachments", () => {
  it("converts a root Carousel into up to the cap of attachments with a carousel layout", () => {
    const cards = Array.from(
      { length: CAROUSEL_ATTACHMENT_CAP + 2 },
      (_, i) => ({
        $type: "Card",
        title: `Card ${i}`,
      }),
    );
    const { attachments, attachmentLayout, warnings } = toTeamsAttachments({
      $type: "Carousel",
      children: cards,
    });
    expect(attachments).toHaveLength(CAROUSEL_ATTACHMENT_CAP);
    expect(attachmentLayout).toBe("carousel");
    expect(warnings).toContainEqual({
      code: "clamped",
      component: "Carousel",
      detail: `cards were clamped to ${CAROUSEL_ATTACHMENT_CAP} entries.`,
    });
    for (const attachment of attachments) {
      expect(attachment.contentType).toBe(
        "application/vnd.microsoft.card.adaptive",
      );
      expect(attachment.content.type).toBe("AdaptiveCard");
    }
  });

  it("wraps anything else as a single attachment with no attachmentLayout", () => {
    const { attachments, attachmentLayout, warnings } = toTeamsAttachments({
      $type: "Text",
      value: "Hi",
    });
    expect(attachments).toHaveLength(1);
    expect(attachmentLayout).toBeUndefined();
    expect(attachments[0]?.content.body).toEqual([
      { type: "TextBlock", text: "Hi", wrap: true },
    ]);
    expect(warnings).toEqual([]);
  });

  it("resolves hostile input to no attachments with a dropped warning", () => {
    expect(toTeamsAttachments(throwingNode())).toEqual({
      attachments: [],
      warnings: [
        {
          code: "dropped",
          component: "Root",
          detail: "Input could not be converted.",
        },
      ],
    });
  });

  it("keeps the same unnamed input id across separate carousel cards", () => {
    const { attachments, warnings } = toTeamsAttachments({
      $type: "Carousel",
      children: [
        { $type: "Card", title: "A", children: { $type: "Input" } },
        { $type: "Card", title: "B", children: { $type: "Input" } },
      ],
    });
    const ids = attachments.map((attachment) => {
      const container = attachment.content.body.find(
        (element) => element.type === "Container",
      ) as TeamsContainer;
      const input = container.items.find(
        (item) => item.type === "Input.Text",
      ) as TeamsInputText;
      return input.id;
    });
    expect(ids).toEqual(["input", "input"]);
    expect(warnings).toEqual([]);
  });

  it("numbers the repeats of one input id from _2 again in each carousel card", () => {
    const card = (title: string) => ({
      $type: "Card",
      title,
      children: [{ $type: "Input" }, { $type: "Input" }, { $type: "Input" }],
    });
    const { attachments, warnings } = toTeamsAttachments({
      $type: "Carousel",
      children: [card("A"), card("B")],
    });
    const ids = attachments.map((attachment) => {
      const container = attachment.content.body.find(
        (element) => element.type === "Container",
      ) as TeamsContainer;
      return container.items
        .filter((item) => item.type === "Input.Text")
        .map((item) => (item as TeamsInputText).id);
    });
    expect(ids).toEqual([
      ["input", "input_2", "input_3"],
      ["input", "input_2", "input_3"],
    ]);
    const renamed = (id: string) => ({
      code: "fallback",
      component: "Input",
      detail: `the input id "input" was already used on this card and was renamed to "${id}".`,
    });
    expect(warnings).toEqual([
      renamed("input_2"),
      renamed("input_3"),
      renamed("input_2"),
      renamed("input_3"),
    ]);
  });
});

it("stringifies boolean table cells", () => {
  const { card } = toAdaptiveCard({
    $type: "Table",
    columns: [{ label: "Flag" }],
    rows: [[true], [false]],
  });
  const table = card.body.find(
    (element) => element.type === "Table",
  ) as Extract<TeamsCardElement, { type: "Table" }>;
  const texts = table.rows
    .slice(1)
    .map((row) => (row.cells[0]!.items[0] as { text: string }).text);
  expect(texts).toEqual(["true", "false"]);
});
