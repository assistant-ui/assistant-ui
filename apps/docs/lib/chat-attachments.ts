import { DEFAULT_MODEL_ID, MODELS, readsPdf } from "@/lib/model";

export const CHAT_IMAGE_TYPES: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
];

export const PDF_TYPE = "application/pdf";

/** The file types a chat model behind `/api/chat` reads. */
export const chatFileTypes = (modelId: string = DEFAULT_MODEL_ID) =>
  readsPdf(modelId) ? [...CHAT_IMAGE_TYPES, PDF_TYPE] : CHAT_IMAGE_TYPES;

export function unsupportedChatFileMessage(
  mediaType?: string,
  modelId: string = DEFAULT_MODEL_ID,
) {
  if (mediaType === PDF_TYPE && !readsPdf(modelId)) {
    const name = MODELS.find((model) => model.value === modelId)?.name;
    return `${name ?? "This model"} can't read PDFs. Choose another model to use one.`;
  }
  return `The assistant can't read this type of file. Attach a PNG, JPEG, GIF or WebP image${readsPdf(modelId) ? ", a PDF" : ""} or a text file.`;
}

export const UNSUPPORTED_DOCS_FILE_MESSAGE =
  "Only PNG, JPEG, GIF and WebP images can be attached";
