import { createStore, useStore } from "./store";

/* What the in-memory chat list doesn't record on its own. */

/** When each chat last had a message. */
const chatTimes = createStore<Readonly<Record<string, number>>>({});

export function touchChat(id: string) {
  chatTimes.set((times) => ({ ...times, [id]: Date.now() }));
}

export const useChatTimes = () => useStore(chatTimes);

/** How a run ended while another chat or a page was open: it finished, it waits on the person, or it failed. */
export type ChatStatus = "unread" | "needs-you" | "failed";

const statuses = createStore<Readonly<Record<string, ChatStatus>>>({});

export function setChatStatus(id: string, status: ChatStatus) {
  statuses.set((all) => (all[id] === status ? all : { ...all, [id]: status }));
}

export function clearChatStatus(id: string) {
  statuses.set((all) => {
    if (!(id in all)) return all;
    const { [id]: _cleared, ...rest } = all;
    return rest;
  });
}

export const useChatStatuses = () => useStore(statuses);

/** The first thing said in each chat, for search previews. */
const previews = createStore<Readonly<Record<string, string>>>({});

export function setPreview(id: string, text: string) {
  previews.set((all) => (all[id] === text ? all : { ...all, [id]: text }));
}

export const usePreviews = () => useStore(previews);

export function since(time: number | undefined) {
  if (time === undefined) return "";
  const seconds = (Date.now() - time) / 1000;
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

export interface Span {
  id: string;
  name: string;
  start: number;
  end?: number;
}

/** Per reply, when each part started and finished, for its trace. */
const traces = createStore<Readonly<Record<string, readonly Span[]>>>({});

export const traceStore = traces;

export function recordSpan(messageId: string, span: Span) {
  traces.set((all) => {
    const spans = all[messageId] ?? [];
    const at = spans.findIndex((entry) => entry.id === span.id);
    if (at === -1) return { ...all, [messageId]: [...spans, span] };
    const current = spans[at]!;
    if (current.end === span.end && current.name === span.name) return all;
    const next = [...spans];
    next[at] = { ...current, ...span, start: current.start };
    return { ...all, [messageId]: next };
  });
}

export const useTrace = (messageId: string) =>
  useStore(traces)[messageId] ?? EMPTY;

const EMPTY: readonly Span[] = [];

/** Messages sent today, for the daily allowance. */
const DAY_KEY = "fullchat.sent";
export const DAILY_LIMIT = 40;

const today = () => new Date().toISOString().slice(0, 10);

const sentToday = createStore(0);

export function loadSent() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(DAY_KEY) ?? "null");
    sentToday.set(saved?.day === today() ? Number(saved.count) || 0 : 0);
  } catch {
    sentToday.set(0);
  }
}

export function countSent() {
  sentToday.set((count) => {
    const next = count + 1;
    try {
      window.localStorage.setItem(
        DAY_KEY,
        JSON.stringify({ day: today(), count: next }),
      );
    } catch {
      // Storage can be refused; the count still holds for this visit.
    }
    return next;
  });
}

export const useSentToday = () => useStore(sentToday);

/** Unsaved message drafts, per chat, kept across reloads. */
const DRAFT_KEY = "fullchat.drafts";

export interface Draft {
  text: string;
  savedAt: number;
}

export function readDrafts(): Record<string, Draft> {
  try {
    return JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function writeDraft(threadId: string, text: string) {
  try {
    const drafts = readDrafts();
    if (text.trim()) drafts[threadId] = { text, savedAt: Date.now() };
    else delete drafts[threadId];
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  } catch {
    // Without storage, drafts last only as long as the page.
  }
}
