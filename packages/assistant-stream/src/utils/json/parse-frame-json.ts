import sjson from "secure-json-parse";

// A frame is delivered with its unsafe keys stripped, because rejecting them
// loses the whole frame and a lost tool-call approval leaves its call ungated.
export const parseFrameJson = (text: string) =>
  sjson.parse(text, { protoAction: "remove", constructorAction: "remove" });
