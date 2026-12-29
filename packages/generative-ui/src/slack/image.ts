import { asString } from "../convert/readers";
import { IMAGE_ALT_TEXT_CAP, IMAGE_URL_CAP } from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import { clampText } from "./text";
import type { SlackImageBlock } from "./types";

const isHttpUrl = (value: string): boolean => {
  try {
    return /^https?:$/.test(new URL(value).protocol);
  } catch {
    return false;
  }
};

/**
 * The image block for an `Image` element's `src` and `alt`, with the alt text
 * clamped. An image without a valid `http` or `https` URL, or whose URL is
 * longer than Slack accepts, is dropped; missing or blank alt text falls back
 * to `"Image"` so `alt_text` is never empty.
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
  if (!isHttpUrl(imageUrl)) {
    warn(
      context,
      "dropped",
      component,
      imageUrl.trim()
        ? `${field} was dropped because its URL is not a valid http or https URL.`
        : `${field} was dropped because it has no URL.`,
    );
    return undefined;
  }
  const alt = clampText(
    asString(props["alt"]),
    IMAGE_ALT_TEXT_CAP,
    component,
    `${field} alt text`,
    context,
  );
  return {
    type: "image",
    image_url: imageUrl,
    alt_text: alt.trim() ? alt : "Image",
  };
};
