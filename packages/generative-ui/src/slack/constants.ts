import type {
  SlackAlertBlock,
  SlackButtonElement,
  SlackCardBlock,
  SlackCarouselBlock,
  SlackContextBlock,
  SlackDataTableBlock,
  SlackDataTableCell,
  SlackImageBlock,
  SlackSectionBlock,
  SlackTextObject,
} from "./types";

/** The block limit for a Slack message. */
export const MESSAGE_BLOCK_CAP = 50;

/** The block limit for a Slack modal. */
export const MODAL_BLOCK_CAP = 100;

/**
 * The maximum number of top-level blocks accepted when parsing Slack Block
 * Kit JSON back into generative UI, guarding against a hostile or malformed
 * payload.
 */
export const INBOUND_BLOCK_CAP = 200;

/** The character limit for header text. */
export const HEADER_TEXT_CAP = 150;

/** The character limit for section text. */
export const SECTION_TEXT_CAP = 3000;

/** The maximum number of fields in one section. */
export const FACT_FIELD_CAP = 10;

/** The character limit for one section field. */
export const FACT_FIELD_TEXT_CAP = 2000;

/** The character limit for button labels and option labels. */
export const INTERACTIVE_TEXT_CAP = 75;

/** The character limit for an action_id. */
export const ACTION_ID_CAP = 255;

/** The character limit for a button's serialized value payload. */
export const BUTTON_VALUE_CAP = 2000;

/** The maximum number of elements in one actions block. */
export const ACTIONS_ELEMENT_CAP = 25;

/** The character limit for an option's value. */
export const OPTION_VALUE_CAP = 150;

/** The maximum number of options in a static select. */
export const SELECT_OPTION_CAP = 100;

/** The maximum number of options in a radio-button group. */
export const RADIO_OPTION_CAP = 10;

/** The maximum number of options in a checkbox group. */
export const CHECKBOX_OPTION_CAP = 10;

/** The character limit for a select or input placeholder. */
export const PLACEHOLDER_TEXT_CAP = 150;

/** The character limit for an input's label. */
export const INPUT_LABEL_CAP = 2000;

/** The maximum number of elements in one context block. */
export const CONTEXT_ELEMENT_CAP = 10;

/** The character limit for one context element's text. */
export const CONTEXT_TEXT_CAP = 3000;

/** The character limit for an image's URL. */
export const IMAGE_URL_CAP = 3000;

/** The character limit for an image's alt text. */
export const IMAGE_ALT_TEXT_CAP = 2000;

/** The character limit for card titles and subtitles. */
export const CARD_TITLE_CAP = 150;

/** The character limit for a card's body text. */
export const CARD_BODY_CAP = 200;

/** The character limit for a card's subtext. */
export const CARD_SUBTEXT_CAP = 200;

/** The maximum number of buttons in a card's actions. */
export const CARD_ACTIONS_CAP = 3;

/** The minimum number of elements in a renderable carousel. */
export const CAROUSEL_CARD_MIN = 1;

/** The maximum number of elements in a carousel. */
export const CAROUSEL_CARD_CAP = 10;

/** The character limit for an alert's text. */
export const ALERT_TEXT_CAP = 200;

/**
 * The maximum number of data rows in a data-table block; the emitted `rows`
 * array additionally carries one header row.
 */
export const DATA_TABLE_ROW_CAP = 200;

/** The maximum number of columns in a data-table block. */
export const DATA_TABLE_COLUMN_CAP = 20;

/**
 * The cumulative character limit (summed across every cell's text) shared by
 * every data-table block in one payload.
 */
export const DATA_TABLE_CHAR_BUDGET = 20000;

/** The caption emitted on every native data-table block. */
export const TABLE_CAPTION = "Table";

/** The cumulative character limit for native markdown blocks. */
export const MARKDOWN_TEXT_BUDGET = 12000;

/** The word joiner placed after the `@` of a plain `@here`, `@channel`, or `@everyone` in mrkdwn, which Slack would otherwise turn into a mention. */
export const MENTION_JOINER = String.fromCharCode(0x2060);

const ALERT_FALLBACK_EMOJI = {
  info: "ℹ️",
  success: "✅",
  warning: "⚠️",
  danger: "🛑",
} as const;

export const ALERT_FALLBACK_TITLE_MARKUP_LENGTH = Math.max(
  ...Object.values(ALERT_FALLBACK_EMOJI).map((emoji) => `${emoji} **`.length),
);

/** Builds the message-surface fallback for an alert. */
export function buildAlertFallback(
  title: string,
  description: string,
  tone: "info" | "success" | "warning" | "danger",
): readonly (SlackContextBlock | SlackSectionBlock)[] {
  const emoji = ALERT_FALLBACK_EMOJI[tone];
  const header: SlackContextBlock = {
    type: "context",
    elements: [{ type: "mrkdwn", text: title ? `${emoji} *${title}*` : emoji }],
  };
  return description
    ? [header, { type: "section", text: { type: "mrkdwn", text: description } }]
    : [header];
}

/** Builds a 2026 Slack modal-only alert block, mapping `tone` to its `level`. */
export function buildAlertBlock(
  text: string,
  tone: "info" | "success" | "warning" | "danger",
): SlackAlertBlock {
  const level = tone === "danger" ? "error" : tone;
  return { type: "alert", text: { type: "mrkdwn", text }, level };
}

type CardBlockFields = {
  readonly heroImage?: SlackImageBlock;
  readonly title?: SlackTextObject;
  readonly subtitle?: SlackTextObject;
  readonly body?: SlackTextObject;
  readonly subtext?: SlackTextObject;
  readonly actions?: readonly SlackButtonElement[];
};

/** Builds a 2026 Slack card block from its already-clamped fields. */
export function buildCardBlock(fields: CardBlockFields): SlackCardBlock {
  const { heroImage, title, subtitle, body, subtext, actions } = fields;
  return {
    type: "card",
    ...(heroImage !== undefined ? { hero_image: heroImage } : {}),
    ...(title !== undefined ? { title } : {}),
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(body !== undefined ? { body } : {}),
    ...(subtext !== undefined ? { subtext } : {}),
    ...(actions !== undefined ? { actions } : {}),
  };
}

/** Builds a 2026 Slack carousel block. */
export function buildCarouselBlock(
  elements: readonly SlackCardBlock[],
): SlackCarouselBlock {
  return { type: "carousel", elements };
}

/** Builds a 2026 Slack data-table block; `rows[0]` must be the header row. */
export function buildDataTableBlock(
  rows: readonly (readonly SlackDataTableCell[])[],
): SlackDataTableBlock {
  return { type: "data_table", caption: TABLE_CAPTION, rows };
}

/** Builds the final note used when a surface block budget is exceeded. */
export function buildBlockBudgetNote(omitted: number): SlackContextBlock {
  return {
    type: "context",
    elements: [
      {
        type: "mrkdwn",
        text: `${omitted} ${omitted === 1 ? "block was" : "blocks were"} omitted.`,
      },
    ],
  };
}
