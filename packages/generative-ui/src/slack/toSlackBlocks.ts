import {
  CHILDREN_CAP,
  MAX_TRAVERSAL_DEPTH,
  boundSpec,
  clampReasonDetail,
} from "../convert/boundSpec";
import { convertDiscarded } from "../convert/convertDiscarded";
import { copyBounded } from "../convert/copyBounded";
import { isElement } from "../convert/isElement";
import { normalizedList } from "../convert/normalizedList";
import { asString, asTextValue, isRecord } from "../convert/readers";
import { takeRun } from "../convert/takeRun";
import {
  normalizeSpec,
  type NormalizedUIElement,
  type NormalizedUINode,
} from "../ir";
import { factTrend, formatFactDelta } from "../vocabulary/formatValue";
import { tabLabels } from "../vocabulary/structureValues";
import { buttonElement, collectOmittedPasswordNames } from "./button";
import {
  assembleCleanCard,
  cardActionButtons,
  cardTitleText,
  convertCarouselCard,
  extractCardFields,
  isEmptyCard,
} from "./cards";
import { collectText } from "./collectText";
import {
  ALERT_FALLBACK_TITLE_MARKUP_LENGTH,
  ALERT_TEXT_CAP,
  CARD_TITLE_CAP,
  CAROUSEL_CARD_CAP,
  CAROUSEL_CARD_MIN,
  CONTEXT_ELEMENT_CAP,
  CONTEXT_TEXT_CAP,
  FACT_FIELD_CAP,
  FACT_FIELD_TEXT_CAP,
  HEADER_TEXT_CAP,
  MARKDOWN_TEXT_BUDGET,
  MESSAGE_BLOCK_CAP,
  MODAL_BLOCK_CAP,
  SECTION_TEXT_CAP,
  buildAlertBlock,
  buildAlertFallback,
  buildBlockBudgetNote,
  buildCarouselBlock,
} from "./constants";
import { INTERACTIVE_TYPES, convertActions } from "./controls";
import { warn, type ConversionContext } from "./conversionContext";
import { imageFrom } from "./image";
import { convertInput, convertSlider } from "./inputs";
import {
  convertCitation,
  convertDiagram,
  convertMap,
  convertSteps,
  convertTimeline,
} from "./structures";
import { convertTable } from "./table";
import {
  clampEscapedMrkdwn,
  clampMrkdwn,
  clampText,
  escapeMarkdown,
  escapeMrkdwn,
  escapedSection,
  plainText,
} from "./text";
import type {
  SlackBlock,
  SlackBlocksResult,
  SlackCardBlock,
  ToSlackBlocksOptions,
} from "./types";

const convertFacts = (
  facts: readonly NormalizedUIElement[],
  context: ConversionContext,
): SlackBlock[] => {
  const fields = facts.map((fact) => {
    const label = escapeMrkdwn(asTextValue(fact.props["label"]));
    const value = escapeMrkdwn(asTextValue(fact.props["value"]));
    const delta = fact.props["delta"];
    const deltaText =
      typeof delta === "string"
        ? escapeMrkdwn(
            formatFactDelta(delta, factTrend(delta, fact.props["trend"])),
          )
        : undefined;
    return {
      type: "mrkdwn" as const,
      text: clampEscapedMrkdwn(
        `*${label}*\n${deltaText === undefined ? value : `${value} (${deltaText})`}`,
        FACT_FIELD_TEXT_CAP,
        "Fact",
        "field",
        context,
      ),
    };
  });
  const blocks: SlackBlock[] = [];
  for (let index = 0; index < fields.length; index += FACT_FIELD_CAP) {
    blocks.push({
      type: "section",
      fields: fields.slice(index, index + FACT_FIELD_CAP),
    });
  }
  return blocks;
};

const convertFormChildren = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const wasInForm = context.inForm;
  context.inForm = true;
  try {
    return convertSequence(element.children, context, depth + 1);
  } finally {
    context.inForm = wasInForm;
  }
};

const convertCard = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const titleText = cardTitleText(element.props);
  const fields = extractCardFields(element);
  const buttons = cardActionButtons(element, context);

  if (fields.leftover.length > 0) {
    warn(
      context,
      "fallback",
      "Card",
      "A card with content beyond hero_image, body, subtext, and actions was rendered inline.",
    );
    return [
      ...(titleText
        ? [
            {
              type: "header" as const,
              text: plainText(
                clampText(titleText, CARD_TITLE_CAP, "Card", "title", context),
              ),
            },
          ]
        : []),
      ...(element.props["asForm"] === true
        ? convertFormChildren(element, context, depth)
        : convertSequence(element.children, context, depth + 1)),
      ...(buttons.length > 0
        ? [{ type: "actions" as const, elements: buttons }]
        : []),
    ];
  }
  const card = assembleCleanCard(titleText, fields, buttons, context);
  if (isEmptyCard(card)) {
    warn(
      context,
      "dropped",
      "Card",
      "A card with none of hero_image, title, body, or actions was dropped.",
    );
    return [];
  }
  return [card];
};

const isBadgeOrCaption = (
  node: NormalizedUINode,
): node is NormalizedUIElement =>
  isElement(node) && (node.type === "Badge" || node.type === "Caption");

const contextRow = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackBlock[] | undefined => {
  const allChildren = normalizedList(element.children);
  const children = allChildren.filter(isBadgeOrCaption);
  if (allChildren.length === 0 || children.length !== allChildren.length) {
    return undefined;
  }
  const { items: boundedChildren, truncated } = copyBounded(
    children,
    CONTEXT_ELEMENT_CAP,
  );
  if (truncated) {
    warn(
      context,
      "clamped",
      "Row",
      `context elements were clamped to ${CONTEXT_ELEMENT_CAP} entries.`,
    );
  }
  return [
    {
      type: "context",
      elements: boundedChildren.map((child) => ({
        type: "mrkdwn",
        text: clampMrkdwn(
          asTextValue(child.props["value"]),
          CONTEXT_TEXT_CAP,
          child.type,
          "value",
          context,
        ),
      })),
    },
  ];
};

const convertListItem = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const text = clampMrkdwn(
    collectText(element.children, depth + 1).join("\n"),
    SECTION_TEXT_CAP,
    "ListViewItem",
    "text",
    context,
  );
  const accessory = isRecord(element.action)
    ? buttonElement("Open", undefined, element.action, "ListViewItem", context)
    : undefined;
  if (!text.trim()) {
    if (accessory) {
      warn(
        context,
        "fallback",
        "ListViewItem",
        "A list item without text was rendered as a button.",
      );
      return [{ type: "actions", elements: [accessory] }];
    }
    warn(
      context,
      "dropped",
      "ListViewItem",
      "A list item without text or an action was dropped.",
    );
    return [];
  }
  return [
    {
      type: "section",
      text: { type: "mrkdwn", text },
      ...(accessory !== undefined ? { accessory } : {}),
    },
  ];
};

/**
 * Converts a child whose output is thrown away, and reports whether anything
 * was lost with it. A scratch context keeps the throwaway out of the shared
 * markdown and data-table budgets that surviving blocks still need. The scratch
 * markdown budget starts out spent: a `Markdown` yields one block with or
 * without it, so the answer is the same, while an open budget would pay for a
 * full native escape on every discarded child.
 */
const discardedChild = (
  child: NormalizedUINode,
  context: ConversionContext,
  depth: number,
): boolean =>
  convertDiscarded(context.warnings, (warnings) =>
    convertSequence(
      child,
      { ...context, warnings, markdownExhausted: true },
      depth,
    ),
  );

const convertListView = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const items: NormalizedUIElement[] = [];
  let discarded = 0;
  for (const child of normalizedList(element.children)) {
    if (isElement(child) && child.type === "ListViewItem") {
      items.push(child);
      continue;
    }
    if (discardedChild(child, context, depth + 1)) discarded += 1;
  }
  if (discarded > 0) {
    warn(
      context,
      "dropped",
      "ListView",
      `${discarded} non-item ${discarded === 1 ? "child was" : "children were"} dropped.`,
    );
  }
  const blocks = items.flatMap((item) =>
    convertListItem(item, context, depth + 1),
  );
  return blocks.flatMap((block, index) =>
    index === 0 ? [block] : [{ type: "divider" as const }, block],
  );
};

const convertCarousel = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const cardChildren: NormalizedUIElement[] = [];
  let droppedCards = 0;
  for (const child of normalizedList(element.children)) {
    if (isElement(child) && child.type === "Card") {
      cardChildren.push(child);
      continue;
    }
    if (discardedChild(child, context, depth + 1)) droppedCards += 1;
  }
  if (droppedCards > 0) {
    warn(
      context,
      "dropped",
      "Carousel",
      `${droppedCards} non-card ${droppedCards === 1 ? "child was" : "children were"} dropped.`,
    );
  }
  const { items: boundedCards, truncated } = copyBounded(
    cardChildren,
    CAROUSEL_CARD_CAP,
  );
  if (truncated) {
    warn(
      context,
      "clamped",
      "Carousel",
      `cards were clamped to ${CAROUSEL_CARD_CAP} entries.`,
    );
  }
  const cards = boundedCards
    .map((card) => convertCarouselCard(card, context, depth + 1))
    .filter((card): card is SlackCardBlock => card !== undefined);
  if (cards.length < CAROUSEL_CARD_MIN) {
    warn(
      context,
      "dropped",
      "Carousel",
      "A carousel without renderable cards was dropped.",
    );
    return [];
  }
  return [buildCarouselBlock(cards)];
};

const convertElement = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const { props } = element;
  switch (element.type) {
    case "Header":
      return [
        {
          type: "header",
          text: plainText(
            clampText(
              asTextValue(props["text"]),
              HEADER_TEXT_CAP,
              "Header",
              "text",
              context,
            ),
          ),
        },
      ];
    case "Text":
      return [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: clampMrkdwn(
              asTextValue(props["value"]),
              SECTION_TEXT_CAP,
              "Text",
              "value",
              context,
            ),
          },
        },
      ];
    case "Caption":
    case "Badge":
      return [
        {
          type: "context",
          elements: [
            {
              type: "mrkdwn",
              text: clampMrkdwn(
                asTextValue(props["value"]),
                CONTEXT_TEXT_CAP,
                element.type,
                "value",
                context,
              ),
            },
          ],
        },
      ];
    case "Fact":
      return convertFacts([element], context);
    case "Image": {
      const image = imageFrom(props, "Image", "image", context);
      return image === undefined ? [] : [image];
    }
    case "Divider":
      return [{ type: "divider" }];
    case "Button":
    case "Select":
    case "DatePicker":
    case "Checkbox":
    case "CheckboxGroup":
    case "RadioGroup":
      return convertActions([element], context);
    case "Slider":
      return convertSlider(element, context);
    case "Input":
      return convertInput(element, context);
    case "Alert": {
      const tone =
        props["tone"] === "success" ||
        props["tone"] === "warning" ||
        props["tone"] === "danger"
          ? props["tone"]
          : "info";
      const titleText = asTextValue(props["title"]);
      const description = asTextValue(props["description"]);
      if (!titleText && !description) {
        warn(
          context,
          "dropped",
          "Alert",
          "Alert was dropped because it has neither title nor description.",
        );
        return [];
      }
      if (context.surface === "modal") {
        const combined = [titleText, description].filter(Boolean).join("\n");
        return [
          buildAlertBlock(
            clampMrkdwn(combined, ALERT_TEXT_CAP, "Alert", "text", context),
            tone,
          ),
        ];
      }
      warn(
        context,
        "fallback",
        "Alert",
        "Alert was rendered with message-surface fallback blocks.",
      );
      return [
        ...buildAlertFallback(
          clampMrkdwn(
            titleText,
            CONTEXT_TEXT_CAP - ALERT_FALLBACK_TITLE_MARKUP_LENGTH,
            "Alert",
            "title",
            context,
          ),
          clampMrkdwn(
            description,
            SECTION_TEXT_CAP,
            "Alert",
            "description",
            context,
          ),
          tone,
        ),
      ];
    }
    case "Card":
      return convertCard(element, context, depth);
    case "Carousel":
      return convertCarousel(element, context, depth);
    case "Col":
    case "Box":
      return convertSequence(element.children, context, depth + 1);
    case "Row":
      return (
        contextRow(element, context) ??
        convertSequence(element.children, context, depth + 1)
      );
    case "Spacer":
    case "Icon":
      return [];
    case "Table":
      return convertTable(element, context);
    case "Markdown": {
      const value = asString(props["value"]);
      const escaped =
        !context.markdownExhausted &&
        context.markdownCharacters + value.length <= MARKDOWN_TEXT_BUDGET
          ? escapeMarkdown(value)
          : undefined;
      if (
        escaped !== undefined &&
        context.markdownCharacters + escaped.length <= MARKDOWN_TEXT_BUDGET
      ) {
        context.markdownCharacters += escaped.length;
        return [{ type: "markdown", text: escaped }];
      }
      context.markdownExhausted = true;
      warn(
        context,
        "fallback",
        "Markdown",
        `The ${MARKDOWN_TEXT_BUDGET}-character markdown budget was exceeded.`,
      );
      return [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: clampMrkdwn(
              value,
              SECTION_TEXT_CAP,
              "Markdown",
              "fallback text",
              context,
            ),
          },
        },
      ];
    }
    case "Chart":
      warn(
        context,
        "dropped",
        "Chart",
        "Chart was replaced by a Slack omission note.",
      );
      return [
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "Chart omitted on Slack." }],
        },
      ];
    case "ListView":
      return convertListView(element, context, depth);
    case "ListViewItem":
      return convertListItem(element, context, depth);
    case "Tabs": {
      const panels = normalizedList(element.children);
      const { items: given, truncated } = copyBounded(
        Array.isArray(props["tabs"]) ? props["tabs"] : [],
        CHILDREN_CAP,
      );
      if (truncated)
        warn(
          context,
          "clamped",
          "Tabs",
          `tabs were clamped to ${CHILDREN_CAP} entries.`,
        );
      const labels = tabLabels(given, panels.length);
      return labels.flatMap((label, index) => [
        escapedSection(`*${escapeMrkdwn(label)}*`, "Tabs", context),
        ...(panels[index] !== undefined
          ? convertSequence(panels[index], context, depth + 1)
          : []),
      ]);
    }
    case "Steps":
      return convertSteps(props, context);
    case "Timeline":
      return convertTimeline(props, context);
    case "Citation":
      return convertCitation(props, context);
    case "Diagram":
      return convertDiagram(props, context);
    case "Map":
      return convertMap(props, context);
    case "Form":
      return [
        ...convertFormChildren(element, context, depth),
        {
          type: "actions",
          elements: [
            buttonElement("Submit", "primary", element.action, "Form", context),
          ],
        },
      ];
    default:
      warn(
        context,
        "dropped",
        element.type,
        "Unknown component type was dropped.",
      );
      return [];
  }
};

function convertSequence(
  node: NormalizedUINode | undefined,
  context: ConversionContext,
  depth: number,
): SlackBlock[] {
  if (node === undefined || node === null || depth > MAX_TRAVERSAL_DEPTH) {
    return [];
  }
  const nodes = Array.isArray(node) ? node : [node];
  const blocks: SlackBlock[] = [];
  for (let index = 0; index < nodes.length;) {
    const current = nodes[index];
    if (current === undefined || current === null) {
      index += 1;
      continue;
    }
    if (isElement(current) && current.type === "Fact") {
      const { run: facts, next } = takeRun(
        nodes,
        index,
        (candidate) => candidate.type === "Fact",
      );
      index = next;
      blocks.push(...convertFacts(facts, context));
      continue;
    }
    if (isElement(current) && INTERACTIVE_TYPES.has(current.type)) {
      const { run: controls, next } = takeRun(nodes, index, (candidate) =>
        INTERACTIVE_TYPES.has(candidate.type),
      );
      index = next;
      blocks.push(...convertActions(controls, context));
      continue;
    }
    if (typeof current === "string" || typeof current === "number") {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: clampMrkdwn(
            String(current),
            SECTION_TEXT_CAP,
            "Text",
            "value",
            context,
          ),
        },
      });
    } else if (Array.isArray(current)) {
      blocks.push(...convertSequence(current, context, depth + 1));
    } else {
      blocks.push(
        ...convertElement(current as NormalizedUIElement, context, depth + 1),
      );
    }
    index += 1;
  }
  return blocks;
}

/** Converts a generative-UI tree into Slack Block Kit JSON and downgrade warnings. */
export function toSlackBlocks(
  node: unknown,
  options?: ToSlackBlocksOptions,
): SlackBlocksResult {
  const surface = options?.surface === "modal" ? "modal" : "message";
  const context: ConversionContext = {
    blockCap: surface === "modal" ? MODAL_BLOCK_CAP : MESSAGE_BLOCK_CAP,
    surface,
    warnings: [],
    omittedPasswordNames: new Set(),
    widePayloadKeys: new WeakMap(),
    fieldBlockIdSequence: 0,
    dateTimePairSequence: 0,
    markdownCharacters: 0,
    markdownExhausted: false,
    dataTableCharacters: 0,
    inForm: false,
  };
  try {
    const bounded = boundSpec(node, (reason) =>
      warn(context, "clamped", "Root", clampReasonDetail(reason)),
    );
    const { root } = normalizeSpec(bounded as never);
    collectOmittedPasswordNames(root, context.omittedPasswordNames);
    const converted = convertSequence(root, context, 0);
    if (converted.length <= context.blockCap) {
      return { blocks: converted, warnings: context.warnings };
    }
    const kept = converted.slice(0, context.blockCap - 1);
    const omitted = converted.length - kept.length;
    warn(
      context,
      "clamped",
      "Root",
      `${omitted} ${omitted === 1 ? "block was" : "blocks were"} omitted.`,
    );
    return {
      blocks: [...kept, buildBlockBudgetNote(omitted)],
      warnings: context.warnings,
    };
  } catch {
    return {
      blocks: [],
      warnings: [
        {
          code: "dropped",
          component: "Root",
          detail: "Input could not be converted.",
        },
      ],
    };
  }
}
