import { createStore } from "./store";

export interface CanvasDocument {
  /** The tool call that wrote it, so reopening the same card shows the same document. */
  id: string;
  title: string;
  /** Paragraphs in order. A line starting with "# " is a heading. */
  lines: readonly string[];
  version: number;
}

/** The document open beside the chat, or null when the canvas is closed. */
export const canvas = createStore<CanvasDocument | null>(null);

export function openCanvas(document: CanvasDocument) {
  canvas.set(document);
}

export function closeCanvas() {
  canvas.set(null);
}
