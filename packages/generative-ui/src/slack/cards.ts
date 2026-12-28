import { readReserved } from "../constants";
import { MAX_TRAVERSAL_DEPTH } from "../convert/boundSpec";
import { copyBounded } from "../convert/copyBounded";
import { isElement } from "../convert/isElement";
import { normalizedList } from "../convert/normalizedList";
import { asTextValue, isRecord } from "../convert/readers";
import type { NormalizedUIElement, NormalizedUINode } from "../ir";
import { buttonElement } from "./button";
import { collectText } from "./collectText";
import {
  CARD_ACTIONS_CAP,
  CARD_BODY_CAP,
  CARD_SUBTEXT_CAP,
  CARD_TITLE_CAP,
  buildCardBlock,
} from "./constants";
import { INTERACTIVE_TYPES } from "./controls";
import { warn, type ConversionContext } from "./conversionContext";
import { imageFrom } from "./image";
import { clampMrkdwn } from "./text";
import type {
  SlackButtonElement,
  SlackCardBlock,
  SlackTextObject,
} from "./types";

/**
 * Types whose control disappears when a card is reshaped to text. `Input` and
 * `Form` are not in {@link INTERACTIVE_TYPES} because they emit their own
 * block rather than an actions element, but a reshape loses them the same way,
 * and a `Form` gets a Submit button whether or not it carries an action.
 */
const CONTROL_TYPES = new Set([
  ...INTERACTIVE_TYPES,
  "Input",
  "Slider",
  "Form",
]);

export const cardActionButtons = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackButtonElement[] => {
  const { confirm, cancel } = element.props;
  const formAction =
    element.props["asForm"] === true ? element.action : undefined;
  const buttons: SlackButtonElement[] = [];
  if (isRecord(confirm)) {
    buttons.push(
      buttonElement(
        asTextValue(confirm["label"]),
        "primary",
        readReserved(confirm, "action") ?? formAction,
        "Card",
        context,
      ),
    );
  } else if (formAction !== undefined) {
    buttons.push(
      buttonElement("Submit", "primary", formAction, "Card", context),
    );
  }
  if (isRecord(cancel)) {
    buttons.push(
      buttonElement(
        asTextValue(cancel["label"]),
        undefined,
        readReserved(cancel, "action"),
        "Card",
        context,
      ),
    );
  }
  return buttons;
};

const cardHasButtons = (element: NormalizedUIElement): boolean =>
  isRecord(element.props["confirm"]) ||
  isRecord(element.props["cancel"]) ||
  (element.props["asForm"] === true && element.action !== undefined);

export const cardTitleText = (
  props: Readonly<Record<string, unknown>>,
): string | undefined => {
  const rawTitle = asTextValue(props["title"]);
  return rawTitle || undefined;
};

const isCardNoOp = (node: NormalizedUINode): boolean =>
  isElement(node) && (node.type === "Spacer" || node.type === "Icon");

type CardFields = {
  /** The props of the first `Image` child, which becomes the hero image. */
  readonly heroImageProps: Readonly<Record<string, unknown>> | undefined;
  readonly bodyRaw: string | undefined;
  readonly subtextRaw: string | undefined;
  readonly leftover: readonly NormalizedUINode[];
};

/**
 * Scans a card's children for the pieces the native card block shape can
 * carry (a hero image, body text, and subtext), each taken from the first
 * matching child. Anything left over means the card cannot map cleanly onto
 * the native shape.
 */
export const extractCardFields = (element: NormalizedUIElement): CardFields => {
  const children = normalizedList(element.children);
  let heroImageProps: Readonly<Record<string, unknown>> | undefined;
  let bodyRaw: string | undefined;
  let subtextRaw: string | undefined;
  const leftover: NormalizedUINode[] = [];
  for (const child of children) {
    if (
      heroImageProps === undefined &&
      isElement(child) &&
      child.type === "Image"
    ) {
      heroImageProps = child.props;
      continue;
    }
    if (
      bodyRaw === undefined &&
      isElement(child) &&
      (child.type === "Text" || child.type === "Markdown")
    ) {
      bodyRaw = asTextValue(child.props["value"]);
      continue;
    }
    if (
      subtextRaw === undefined &&
      isElement(child) &&
      child.type === "Caption"
    ) {
      subtextRaw = asTextValue(child.props["value"]);
      continue;
    }
    if (isCardNoOp(child)) continue;
    leftover.push(child);
  }
  return { heroImageProps, bodyRaw, subtextRaw, leftover };
};

/** Assembles a native card block, clamping its hero image, body and subtext. */
export const assembleCleanCard = (
  titleText: string | undefined,
  fields: CardFields,
  buttons: readonly SlackButtonElement[],
  context: ConversionContext,
): SlackCardBlock => {
  const heroImage =
    fields.heroImageProps !== undefined
      ? imageFrom(fields.heroImageProps, "Card", "hero image", context)
      : undefined;
  const body: SlackTextObject | undefined =
    fields.bodyRaw !== undefined
      ? {
          type: "mrkdwn",
          text: clampMrkdwn(
            fields.bodyRaw,
            CARD_BODY_CAP,
            "Card",
            "body",
            context,
          ),
        }
      : undefined;
  const subtext: SlackTextObject | undefined =
    fields.subtextRaw !== undefined
      ? {
          type: "mrkdwn",
          text: clampMrkdwn(
            fields.subtextRaw,
            CARD_SUBTEXT_CAP,
            "Card",
            "subtext",
            context,
          ),
        }
      : undefined;
  const { items: boundedButtons, truncated } = copyBounded(
    buttons,
    CARD_ACTIONS_CAP,
  );
  if (truncated) {
    warn(
      context,
      "clamped",
      "Card",
      `actions were clamped to ${CARD_ACTIONS_CAP} entries.`,
    );
  }
  return buildCardBlock({
    ...(heroImage !== undefined ? { heroImage } : {}),
    ...(titleText !== undefined
      ? {
          title: {
            type: "mrkdwn",
            text: clampMrkdwn(
              titleText,
              CARD_TITLE_CAP,
              "Card",
              "title",
              context,
            ),
          },
        }
      : {}),
    ...(body !== undefined ? { body } : {}),
    ...(subtext !== undefined ? { subtext } : {}),
    ...(boundedButtons.length > 0 ? { actions: boundedButtons } : {}),
  });
};

/**
 * A card requires at least one of `hero_image`, `title`, `body`, or `actions`
 * (see {@link SlackCardBlock}); a card with none of them is not a valid
 * native block and must be dropped instead of emitted.
 */
export const isEmptyCard = (card: SlackCardBlock): boolean =>
  card.hero_image === undefined &&
  card.title === undefined &&
  card.body === undefined &&
  (card.actions === undefined || card.actions.length === 0);

/** The content kinds a reshaped carousel card cannot carry, in report order. */
const LOST_CONTENT_KINDS = ["images", "tables", "charts", "controls"] as const;

const listPhrase = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/**
 * Collects the kinds of content a reshape drops, walking the same tree
 * {@link collectText} does so a node nested below the top level counts too.
 * These are exactly the pieces text cannot represent: an image has no text, a
 * table and a chart carry theirs in array props, and a control is behavior,
 * whether or not it carries an action of its own. An `$action` counts only on
 * a node that renders a control from it, since a `Box` or a `Row` carrying one
 * renders no control on the clean path either.
 */
const scanLostContent = (
  node: NormalizedUINode | undefined,
  into: Set<string>,
  depth: number,
): void => {
  if (depth > MAX_TRAVERSAL_DEPTH) return;
  if (Array.isArray(node)) {
    for (const child of node) scanLostContent(child, into, depth + 1);
    return;
  }
  if (node === undefined || !isElement(node)) return;
  if (
    CONTROL_TYPES.has(node.type) ||
    (node.type === "ListViewItem" && isRecord(node.action)) ||
    (node.type === "Card" && cardHasButtons(node))
  ) {
    into.add("controls");
  }
  if (node.type === "Image") into.add("images");
  if (node.type === "Table") into.add("tables");
  if (node.type === "Chart") into.add("charts");
  scanLostContent(node.children, into, depth + 1);
};

/**
 * Degrades a card that cannot map cleanly into a title-and-body card block.
 * A carousel cannot fall back to a block sequence like a standalone card can,
 * so the card is reshaped to the two text fields the block has. Text reachable
 * by {@link collectText} survives at any depth; an image, a table, a chart,
 * and a control do not, and are reported separately from the reshape itself.
 */
const degradeCard = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackCardBlock => {
  const rawTitle = asTextValue(element.props["title"]);
  const textChunks = collectText(element.children, depth + 1);
  const titleSource = rawTitle || textChunks[0] || "";
  const bodyChunks = rawTitle ? textChunks : textChunks.slice(1);
  const titleText = clampMrkdwn(
    titleSource,
    CARD_TITLE_CAP,
    "Card",
    "title",
    context,
  );
  const bodyText = clampMrkdwn(
    bodyChunks.join("\n"),
    CARD_BODY_CAP,
    "Card",
    "body",
    context,
  );
  warn(
    context,
    "fallback",
    "Card",
    "A card inside a carousel was reshaped to title and body.",
  );
  const lostKinds = new Set<string>();
  if (cardHasButtons(element)) {
    lostKinds.add("controls");
  }
  scanLostContent(element.children, lostKinds, depth + 1);
  const lost = LOST_CONTENT_KINDS.filter((kind) => lostKinds.has(kind));
  if (lost.length > 0) {
    warn(
      context,
      "dropped",
      "Card",
      `A reshaped carousel card's ${listPhrase(lost)} were dropped.`,
    );
  }
  return buildCardBlock({
    ...(titleText ? { title: { type: "mrkdwn", text: titleText } } : {}),
    ...(bodyText ? { body: { type: "mrkdwn", text: bodyText } } : {}),
  });
};

export const convertCarouselCard = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackCardBlock | undefined => {
  const fields = extractCardFields(element);
  const card =
    fields.leftover.length === 0
      ? assembleCleanCard(
          cardTitleText(element.props),
          fields,
          cardActionButtons(element, context),
          context,
        )
      : degradeCard(element, context, depth);
  if (isEmptyCard(card)) {
    warn(
      context,
      "dropped",
      "Card",
      "A card with none of hero_image, title, body, or actions was dropped.",
    );
    return undefined;
  }
  return card;
};
