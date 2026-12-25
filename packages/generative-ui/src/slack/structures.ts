import { CHILDREN_CAP } from "../convert/boundSpec";
import { copyBounded } from "../convert/copyBounded";
import { asString, asTextValue } from "../convert/readers";
import {
  linkHost,
  linkHref,
  mapPlaces,
  placeHref,
  sequenceItems,
} from "../vocabulary/structureValues";
import { CONTEXT_TEXT_CAP, SECTION_TEXT_CAP } from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import {
  clampEscapedMrkdwn,
  escapeMrkdwn,
  escapeMrkdwnEntities,
  escapedSection,
} from "./text";
import type { SlackBlock } from "./types";

// An OpenStreetMap link stays under 100 characters, so these caps keep a place's section under Slack's limit with its link intact.
const PLACE_LABEL_CAP = 500;
const PLACE_DETAIL_CAP = 2000;

export const convertSteps = (
  props: Readonly<Record<string, unknown>>,
  context: ConversionContext,
): SlackBlock[] => {
  const { items: raw, truncated } = copyBounded(
    Array.isArray(props["steps"]) ? props["steps"] : [],
    CHILDREN_CAP,
  );
  if (truncated)
    warn(
      context,
      "clamped",
      "Steps",
      `steps were clamped to ${CHILDREN_CAP} entries.`,
    );
  const steps = sequenceItems(raw);
  const dropped = raw.length - steps.length;
  if (dropped > 0)
    warn(
      context,
      "dropped",
      "Steps",
      `${dropped} malformed ${dropped === 1 ? "entry was" : "entries were"} dropped.`,
    );
  return steps.map((step, index) =>
    escapedSection(
      `*${index + 1}. ${escapeMrkdwn(step.title)}*${step.detail !== undefined ? `\n${escapeMrkdwn(step.detail)}` : ""}`,
      "Steps",
      context,
    ),
  );
};

export const convertTimeline = (
  props: Readonly<Record<string, unknown>>,
  context: ConversionContext,
): SlackBlock[] => {
  const { items: raw, truncated } = copyBounded(
    Array.isArray(props["items"]) ? props["items"] : [],
    CHILDREN_CAP,
  );
  if (truncated)
    warn(
      context,
      "clamped",
      "Timeline",
      `items were clamped to ${CHILDREN_CAP} entries.`,
    );
  const items = sequenceItems(raw);
  const dropped = raw.length - items.length;
  if (dropped > 0)
    warn(
      context,
      "dropped",
      "Timeline",
      `${dropped} malformed ${dropped === 1 ? "entry was" : "entries were"} dropped.`,
    );
  return items.map((item) =>
    escapedSection(
      [
        ...(item.time !== undefined ? [`*${escapeMrkdwn(item.time)}*`] : []),
        escapeMrkdwn(item.title),
        ...(item.detail !== undefined ? [escapeMrkdwn(item.detail)] : []),
      ].join("\n"),
      "Timeline",
      context,
    ),
  );
};

export const convertCitation = (
  props: Readonly<Record<string, unknown>>,
  context: ConversionContext,
): SlackBlock[] => {
  const href = linkHref(props["url"]);
  const target =
    href === undefined
      ? undefined
      : escapeMrkdwnEntities(href).replace(/\|/g, "%7C");
  const linked = target !== undefined && target.length + 3 < SECTION_TEXT_CAP;
  const title = clampEscapedMrkdwn(
    escapeMrkdwn(asTextValue(props["title"])),
    SECTION_TEXT_CAP - (linked ? target.length + 3 : 0),
    "Citation",
    "title",
    context,
  );
  const head = linked ? `<${target}|${title}>` : title;
  const room = SECTION_TEXT_CAP - head.length - 1;
  const snippetText = asTextValue(props["snippet"]);
  const quoted = snippetText ? escapeMrkdwn(snippetText) : undefined;
  if (quoted !== undefined && room <= 0)
    warn(
      context,
      "dropped",
      "Citation",
      "snippet did not fit beside the title.",
    );
  const snippet =
    quoted !== undefined && room > 0
      ? clampEscapedMrkdwn(quoted, room, "Citation", "snippet", context)
      : undefined;
  const sourceText = asTextValue(props["source"]);
  const source =
    sourceText ||
    (props["source"] === "" || !href ? undefined : linkHost(href));
  return [
    escapedSection(
      snippet !== undefined ? `${head}\n${snippet}` : head,
      "Citation",
      context,
    ),
    ...(source !== undefined
      ? [
          {
            type: "context" as const,
            elements: [
              {
                type: "mrkdwn" as const,
                text: clampEscapedMrkdwn(
                  escapeMrkdwn(source),
                  CONTEXT_TEXT_CAP,
                  "Citation",
                  "source",
                  context,
                ),
              },
            ],
          },
        ]
      : []),
  ];
};

export const convertDiagram = (
  props: Readonly<Record<string, unknown>>,
  context: ConversionContext,
): SlackBlock[] => {
  // A fence inside the source would close the code block early, so a zero-width space splits it.
  const code = clampEscapedMrkdwn(
    escapeMrkdwn(asString(props["code"])).replace(
      /``(?=`)/g,
      `\`\`${String.fromCharCode(0x200b)}`,
    ),
    SECTION_TEXT_CAP - 8,
    "Diagram",
    "code",
    context,
  );
  const title = asTextValue(props["title"]);
  return [
    escapedSection(`\`\`\`\n${code}\n\`\`\``, "Diagram", context),
    ...(title
      ? [
          {
            type: "context" as const,
            elements: [
              {
                type: "mrkdwn" as const,
                text: clampEscapedMrkdwn(
                  escapeMrkdwn(title),
                  CONTEXT_TEXT_CAP,
                  "Diagram",
                  "title",
                  context,
                ),
              },
            ],
          },
        ]
      : []),
  ];
};

export const convertMap = (
  props: Readonly<Record<string, unknown>>,
  context: ConversionContext,
): SlackBlock[] => {
  const { items: raw, truncated } = copyBounded(
    Array.isArray(props["places"]) ? props["places"] : [],
    CHILDREN_CAP,
  );
  if (truncated)
    warn(
      context,
      "clamped",
      "Map",
      `places were clamped to ${CHILDREN_CAP} entries.`,
    );
  const places = mapPlaces(raw);
  const dropped = raw.length - places.length;
  if (dropped > 0)
    warn(
      context,
      "dropped",
      "Map",
      `${dropped} malformed ${dropped === 1 ? "entry was" : "entries were"} dropped.`,
    );
  return places.map((place) =>
    escapedSection(
      `<${escapeMrkdwnEntities(placeHref(place))}|${clampEscapedMrkdwn(escapeMrkdwn(place.label), PLACE_LABEL_CAP, "Map", "label", context)}>${place.detail !== undefined ? `\n${clampEscapedMrkdwn(escapeMrkdwn(place.detail), PLACE_DETAIL_CAP, "Map", "detail", context)}` : ""}`,
      "Map",
      context,
    ),
  );
};
