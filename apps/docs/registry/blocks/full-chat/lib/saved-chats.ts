import {
  useAui,
  type RemoteThreadListAdapter,
  type ThreadHistoryAdapter,
} from "@assistant-ui/react";
import { createAssistantStream } from "assistant-stream";
import { useMemo } from "react";

/*
 * Chats saved in this browser (IndexedDB), so they survive a reload. The
 * runtime's remote thread list calls this adapter for the list of chats, and
 * the history adapter below loads and saves the messages of the open chat.
 */

interface ChatRow {
  remoteId: string;
  title?: string;
  /** The first thing said, for search. */
  preview?: string;
  status: "regular" | "archived";
  lastMessageAt?: Date;
  createdAt: number;
}

interface MessageRow {
  /** `${remoteId}:${messageId}` */
  key: string;
  remoteId: string;
  parentId: string | null;
  format: string;
  content: unknown;
  /** Keeps messages in the order they were first saved. */
  order: number;
}

let opening: Promise<IDBDatabase> | null = null;

function database() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("fullchat", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("chats", { keyPath: "remoteId" });
      db.createObjectStore("messages", { keyPath: "key" }).createIndex(
        "chat",
        "remoteId",
      );
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function transact<T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const request = work(tx);
    tx.oncomplete = () => resolve(request ? request.result : (undefined as T));
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const getChat = (remoteId: string) =>
  transact<ChatRow | undefined>(["chats"], "readonly", (tx) =>
    tx.objectStore("chats").get(remoteId),
  );

const putChat = (row: ChatRow) =>
  transact(["chats"], "readwrite", (tx) => {
    tx.objectStore("chats").put(row);
  });

async function patchChat(remoteId: string, patch: Partial<ChatRow>) {
  const row = await getChat(remoteId);
  if (row) await putChat({ ...row, ...patch });
}

const toMetadata = (row: ChatRow) => ({
  remoteId: row.remoteId,
  status: row.status,
  title: row.title,
  lastMessageAt: row.lastMessageAt,
  custom: {
    createdAt: row.createdAt,
    ...(row.preview ? { preview: row.preview } : {}),
  },
});

/** The typed text of a saved user message, without attached files. */
function userText(message: unknown) {
  const { role, parts } = message as {
    role?: string;
    parts?: { type: string; text?: string }[];
  };
  if (role !== "user") return "";
  return (parts ?? [])
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join(" ")
    .replace(/<attachment[\s\S]*?<\/attachment>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** A chat's name: its opening words, cut at a word, since its row scrolls to show the rest. */
const shorten = (text: string) => {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= 80) return line;
  const cut = line.slice(0, 80);
  const space = cut.lastIndexOf(" ");
  return (space > 40 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "");
};

let lastOrder = 0;
const nextOrder = () => (lastOrder = Math.max(Date.now(), lastOrder + 1));

/** Loads and saves the messages of whichever chat is open. */
function useMessageHistory() {
  const aui = useAui();
  const history = useMemo<ThreadHistoryAdapter>(
    () => ({
      // useChatRuntime only calls the withFormat variant below.
      load: async () => ({ messages: [] }),
      append: async () => {},
      withFormat: (format) => {
        const save = async (item: Parameters<typeof format.encode>[0]) => {
          const { remoteId } = await aui.threadListItem.initialize();
          const key = `${remoteId}:${format.getId(item.message)}`;
          await transact(["messages", "chats"], "readwrite", (tx) => {
            const messages = tx.objectStore("messages");
            const existing = messages.get(key);
            existing.onsuccess = () => {
              const row: MessageRow = {
                key,
                remoteId,
                parentId: item.parentId,
                format: format.format,
                content: format.encode(item),
                order:
                  (existing.result as MessageRow | undefined)?.order ??
                  nextOrder(),
              };
              messages.put(row);
            };
            const chats = tx.objectStore("chats");
            const chat = chats.get(remoteId);
            chat.onsuccess = () => {
              const row = chat.result as ChatRow | undefined;
              if (!row) return;
              const text = row.preview ? "" : userText(item.message);
              chats.put({
                ...row,
                lastMessageAt: new Date(),
                ...(text ? { preview: text.slice(0, 200) } : {}),
              });
            };
          });
        };
        return {
          async load() {
            const { remoteId } = aui.threadListItem.getState();
            if (!remoteId) return { messages: [] };
            const rows = await transact<MessageRow[]>(
              ["messages"],
              "readonly",
              (tx) => tx.objectStore("messages").index("chat").getAll(remoteId),
            );
            return {
              messages: rows
                .filter((row) => row.format === format.format)
                .sort((a, b) => a.order - b.order)
                .map((row) =>
                  format.decode({
                    id: row.key.slice(remoteId.length + 1),
                    parent_id: row.parentId,
                    format: row.format,
                    content: row.content,
                  } as Parameters<typeof format.decode>[0]),
                ),
            };
          },
          append: save,
          update: save,
          async delete(items) {
            const { remoteId } = aui.threadListItem.getState();
            if (!remoteId) return;
            await transact(["messages"], "readwrite", (tx) => {
              const messages = tx.objectStore("messages");
              for (const item of items)
                messages.delete(`${remoteId}:${format.getId(item.message)}`);
            });
          },
        };
      },
    }),
    [aui],
  );
  return useMemo(() => ({ history }), [history]);
}

export const savedChats: RemoteThreadListAdapter = {
  async list() {
    const rows = await transact<ChatRow[]>(["chats"], "readonly", (tx) =>
      tx.objectStore("chats").getAll(),
    );
    const time = (row: ChatRow) =>
      row.lastMessageAt?.getTime() ?? row.createdAt;
    return {
      threads: rows.sort((a, b) => time(b) - time(a)).map(toMetadata),
    };
  },
  async initialize(threadId) {
    await putChat({
      remoteId: threadId,
      status: "regular",
      createdAt: Date.now(),
    });
    return { remoteId: threadId, externalId: undefined };
  },
  async fetch(remoteId) {
    const row = await getChat(remoteId);
    if (!row) throw new Error("This chat is no longer saved.");
    return toMetadata(row);
  },
  rename: (remoteId, title) => patchChat(remoteId, { title }),
  archive: (remoteId) => patchChat(remoteId, { status: "archived" }),
  unarchive: (remoteId) => patchChat(remoteId, { status: "regular" }),
  async delete(remoteId) {
    await transact(["chats", "messages"], "readwrite", (tx) => {
      tx.objectStore("chats").delete(remoteId);
      const messages = tx.objectStore("messages");
      const keys = messages.index("chat").getAllKeys(remoteId);
      keys.onsuccess = () => {
        for (const key of keys.result) messages.delete(key);
      };
    });
  },
  /** Names a chat after the start of its first message (yours, or the assistant's when it spoke first). */
  async generateTitle(remoteId, messages) {
    const opening =
      messages.find((message) => message.role === "user") ?? messages[0];
    const first = opening?.content.find((part) => part.type === "text");
    const text =
      first?.type === "text"
        ? first.text.replace(/<attachment[\s\S]*?<\/attachment>/g, "").trim()
        : "";
    const title = shorten(text || "New chat");
    await patchChat(remoteId, { title });
    return createAssistantStream((controller) => {
      controller.appendText(title);
    });
  },
  unstable_useAdapters: useMessageHistory,
};

/** A date as YYYY-MM-DD in the person's own time zone. */
export const dayOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Messages the person sent each day, across every chat saved in this browser, by the day each was first saved. */
export async function sentPerDay() {
  const rows = await transact<MessageRow[]>(["messages"], "readonly", (tx) =>
    tx.objectStore("messages").getAll(),
  );
  const days: Record<string, number> = {};
  for (const row of rows) {
    if ((row.content as { role?: string }).role !== "user") continue;
    const day = dayOf(new Date(row.order));
    days[day] = (days[day] ?? 0) + 1;
  }
  return days;
}

/** How many chats and messages this browser has saved. */
export async function savedCounts() {
  const [chats, messages] = await Promise.all([
    transact<number>(["chats"], "readonly", (tx) =>
      tx.objectStore("chats").count(),
    ),
    transact<number>(["messages"], "readonly", (tx) =>
      tx.objectStore("messages").count(),
    ),
  ]);
  return { chats, messages };
}

/** A picture from a chat saved in this browser. */
export interface SavedImage {
  id: string;
  src: string;
  alt: string;
  prompt?: string;
  createdAt: number;
  chatId: string;
  chatTitle?: string;
}

type SavedPart = {
  type?: string;
  toolName?: string;
  mediaType?: string;
  url?: string;
  filename?: string;
  input?: { prompt?: unknown };
  output?: { images?: unknown; src?: unknown };
};

const toolNameOf = (part: SavedPart) =>
  part.type === "dynamic-tool"
    ? part.toolName
    : part.type?.replace(/^tool-/, "");

/** Every picture in the chats saved in this browser, the person's image files and the image tools' results, newest first. */
export async function savedImages(): Promise<SavedImage[]> {
  const [chats, rows] = await Promise.all([
    transact<ChatRow[]>(["chats"], "readonly", (tx) =>
      tx.objectStore("chats").getAll(),
    ),
    transact<MessageRow[]>(["messages"], "readonly", (tx) =>
      tx.objectStore("messages").getAll(),
    ),
  ]);
  const titles = new Map(chats.map((chat) => [chat.remoteId, chat.title]));
  const images: SavedImage[] = [];
  for (const row of rows) {
    const parts = (row.content as { parts?: SavedPart[] }).parts ?? [];
    const chatTitle = titles.get(row.remoteId);
    const base = {
      createdAt: row.order,
      chatId: row.remoteId,
      ...(chatTitle ? { chatTitle } : {}),
    };
    parts.forEach((part, index) => {
      if (
        part.type === "file" &&
        part.mediaType?.startsWith("image/") &&
        part.url
      ) {
        images.push({
          ...base,
          id: `${row.key}:${index}`,
          src: part.url,
          alt: part.filename ?? "Attached image",
        });
        return;
      }
      const tool = toolNameOf(part);
      const prompt =
        typeof part.input?.prompt === "string" ? part.input.prompt : undefined;
      if (tool === "generate_image") {
        if (typeof part.output?.src !== "string") return;
        images.push({
          ...base,
          id: `${row.key}:${index}`,
          src: part.output.src,
          alt: prompt ?? "Generated image",
          ...(prompt ? { prompt } : {}),
        });
        return;
      }
      if (tool !== "generate_variations") return;
      const results = Array.isArray(part.output?.images)
        ? part.output.images
        : [];
      results.forEach((result: { src?: unknown; alt?: unknown }, n) => {
        if (typeof result.src !== "string") return;
        images.push({
          ...base,
          id: `${row.key}:${index}:${n}`,
          src: result.src,
          alt: typeof result.alt === "string" ? result.alt : "Generated image",
          ...(prompt ? { prompt } : {}),
        });
      });
    });
  }
  return images.sort((a, b) => b.createdAt - a.createdAt);
}
