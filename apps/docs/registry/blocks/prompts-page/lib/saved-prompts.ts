import { createStore, useStore } from "@/registry/blocks/full-chat/lib/store";

export interface SavedPrompt {
  id: string;
  title: string;
  prompt: string;
  command?: string;
}

export type SavedPromptInput = Omit<SavedPrompt, "id">;

const KEY = "fullchat.prompts";

export const savedPrompts = createStore<SavedPrompt[]>([]);

let loaded = false;

const readPrompt = (value: unknown): SavedPrompt | undefined => {
  if (!value || typeof value !== "object") return undefined;
  const { id, title, prompt, command } = value as Record<string, unknown>;
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof prompt !== "string"
  )
    return undefined;
  return typeof command === "string" && command
    ? { id, title, prompt, command }
    : { id, title, prompt };
};

/** Reads saved prompts once the page is in the browser. */
export function loadSavedPrompts() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved: unknown = JSON.parse(
      window.localStorage.getItem(KEY) ?? "null",
    );
    if (Array.isArray(saved))
      savedPrompts.set(saved.flatMap((entry) => readPrompt(entry) ?? []));
  } catch {
    // Unreadable or blocked storage starts with no saved prompts.
  }
}

function save(next: SavedPrompt[]) {
  savedPrompts.set(next);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The change holds until the page reloads.
  }
}

const tidy = ({ title, prompt, command }: SavedPromptInput) => {
  const slug = (command ?? "")
    .trim()
    .replace(/^\/+/, "")
    .toLowerCase()
    .replace(/\s+/g, "-");
  return {
    title: title.trim(),
    prompt: prompt.trim(),
    ...(slug ? { command: slug } : {}),
  };
};

export function addSavedPrompt(input: SavedPromptInput): SavedPrompt {
  const entry: SavedPrompt = {
    id: `mine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    ...tidy(input),
  };
  save([entry, ...savedPrompts.get()]);
  return entry;
}

export function updateSavedPrompt(id: string, input: SavedPromptInput) {
  save(
    savedPrompts
      .get()
      .map((entry) => (entry.id === id ? { id, ...tidy(input) } : entry)),
  );
}

export function deleteSavedPrompt(id: string) {
  save(savedPrompts.get().filter((entry) => entry.id !== id));
}

export const useSavedPrompts = () => useStore(savedPrompts);
