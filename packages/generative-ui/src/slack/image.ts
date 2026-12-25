import { asString } from "../convert/readers";
import { IMAGE_ALT_TEXT_CAP, IMAGE_URL_CAP } from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import { clampText } from "./text";
import type { SlackImageBlock } from "./types";

/**
 * The image block for an `Image` element's `src` and `alt`, with the alt text
 * clamped. An image whose URL is longer than Slack accepts is dropped, since a
 * shortened URL would point somewhere else.
 */
export const imageFrom = (
  props: Readonly<Record<string, unknown>>,
  component: string,
  field: string,
  context: ConversionContext,
): SlackImageBlock | undefined => {
  const imageUrl = asString(props["src"]);
  if (imageUrl.length > IMAGE_URL_CAP) {
    warn(
      context,
      "dropped",
      component,
      `${field} was dropped because its URL is longer than ${IMAGE_URL_CAP} characters.`,
    );
    return undefined;
  }
  return {
    type: "image",
    image_url: imageUrl,
    alt_text: clampText(
      asString(props["alt"]),
      IMAGE_ALT_TEXT_CAP,
      component,
      `${field} alt text`,
      context,
    ),
  };
};
