export interface Command {
  id: string;
  label: string;
  description: string;
  group: string;
  keys: readonly string[];
  slash?: string;
}

export const COMMANDS: readonly Command[] = [
  {
    id: "new-chat",
    label: "New chat",
    description: "Starts a new, empty chat.",
    group: "Chat",
    keys: ["⌘", "⇧", "O"],
  },
  {
    id: "search-chats",
    label: "Search chats",
    description: "Finds a past chat by its title or what was said in it.",
    group: "Chat",
    keys: ["⌘", "⇧", "K"],
  },
  {
    id: "find",
    label: "Find in this chat",
    description: "Searches the messages of the open chat.",
    group: "Chat",
    keys: ["⌘", "F"],
  },
  {
    id: "prompts",
    label: "Prompts",
    description: "Opens ready prompts and your own, to use in a chat.",
    group: "Chat",
    keys: ["⌘", "/"],
    slash: "prompts",
  },
  {
    id: "voice",
    label: "Talk with voice",
    description: "Starts a spoken conversation with the assistant.",
    group: "Chat",
    keys: [],
  },
  {
    id: "share",
    label: "Share this chat",
    description: "Makes a link others can use to read the open chat.",
    group: "Chat",
    keys: [],
  },
  {
    id: "models",
    label: "Choose a model",
    description: "Opens the model settings to pick which model answers.",
    group: "Settings",
    keys: [],
  },
  {
    id: "settings",
    label: "Open settings",
    description: "Opens the general settings for the app.",
    group: "Settings",
    keys: ["⌘", ","],
  },
  {
    id: "usage",
    label: "Usage and cost",
    description: "Shows how many messages were sent and what they cost.",
    group: "Settings",
    keys: [],
  },
  {
    id: "marketplace",
    label: "Marketplace",
    description: "Opens the marketplace of skills and tools to add.",
    group: "Settings",
    keys: [],
  },
  {
    id: "tools",
    label: "Tools",
    description: "Turns the assistant's tools on or off and tries one.",
    group: "Settings",
    keys: [],
  },
  {
    id: "memories",
    label: "Memories",
    description: "Shows and edits what the assistant remembers about you.",
    group: "Settings",
    keys: [],
  },
  {
    id: "dev",
    label: "Dev",
    description: "Opens the developer panel with the app's internals.",
    group: "Settings",
    keys: [],
  },
  {
    id: "palette",
    label: "Command palette",
    description: "Opens the quick list of every command.",
    group: "View",
    keys: ["⌘", "K"],
  },
  {
    id: "commands",
    label: "All commands",
    description: "Opens the page listing every command.",
    group: "View",
    keys: [],
  },
  {
    id: "profile",
    label: "Profile",
    description: "Opens your profile and activity.",
    group: "View",
    keys: [],
  },
  {
    id: "images",
    label: "Images",
    description: "Shows every picture from your chats.",
    group: "View",
    keys: [],
  },
  {
    id: "tour",
    label: "Getting started",
    description: "Opens the short tour of what the app can do.",
    group: "View",
    keys: [],
  },
  {
    id: "history",
    label: "This chat, by day",
    description: "Shows the open chat as a timeline grouped by day.",
    group: "View",
    keys: [],
  },
  {
    id: "sidebar",
    label: "Show or hide chats",
    description: "Shows or hides the list of chats beside the conversation.",
    group: "View",
    keys: ["⌘", "B"],
  },
  {
    id: "theme",
    label: "Switch light and dark",
    description: "Switches the app between light and dark colors.",
    group: "View",
    keys: [],
  },
];
