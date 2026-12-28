import sjson from "secure-json-parse";

// A frame is delivered with its unsafe keys stripped, because rejecting them
// loses the whole frame and a lost tool-call approval leaves its call ungated.
export const parseFrameJson = (text: string) =>
  sjson.parse(text, { protoAction: "remove", constructorAction: "remove" });

const PREVIEW_LIMIT = 200;

export const framePreview = (text: string) => {
  if (text.length <= PREVIEW_LIMIT) return text;
  const splitsPair = text.codePointAt(PREVIEW_LIMIT - 1)! > 0xffff;
  return text.slice(0, splitsPair ? PREVIEW_LIMIT - 1 : PREVIEW_LIMIT);
};
