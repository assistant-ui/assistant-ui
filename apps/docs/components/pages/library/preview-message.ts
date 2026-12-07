/** What the viewer and the frame it shows say to each other about the demo. */
export const PREVIEW_MESSAGE = "aui-library-preview";

export type PreviewMessage = { type: typeof PREVIEW_MESSAGE } & (
  | { playing: boolean }
  | { action: "pause" }
  /** The look the viewer's switch picked, for a demo that draws every look itself. */
  | { look: string }
  /** The state the demo is in now, for the caption under it. */
  | { status: { label: string; note: string } }
);

export function isPreviewMessage(data: unknown): data is PreviewMessage {
  return (
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    data.type === PREVIEW_MESSAGE &&
    ("playing" in data ||
      "action" in data ||
      "look" in data ||
      "status" in data)
  );
}
