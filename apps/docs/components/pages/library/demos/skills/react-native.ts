import type { SkillPrompt } from "./skill-demo";

export const reactNative: readonly SkillPrompt[] = [
  {
    prompt: "Start an Expo chat app",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: `npx assistant-ui@latest create --example with-expo my-app
cd my-app`,
      },
      {
        title: "use-app-runtime.ts",
        language: "ts",
        code: `const chatEndpoint =
  process.env.EXPO_PUBLIC_CHAT_ENDPOINT_URL;

export function useAppRuntime() {
  return useChatRuntime({
    transport: new AssistantChatTransport({
      api: chatEndpoint,
    }),
  });
}`,
      },
    ],
    reply:
      "The app now streams from your chat route. The endpoint must be an absolute URL, since device localhost is the device itself.",
  },
  {
    prompt: "Restore past chat messages",
    reads: "references/adapters.md",
    steps: [
      {
        title: "history.ts",
        language: "ts",
        code: `import type {
  ThreadHistoryAdapter,
} from "@assistant-ui/react-native";

const history: ThreadHistoryAdapter = {
  async load() {
    return await loadThreadHistory();
  },
  async append(item) {
    await saveThreadHistoryItem(item);
  },
};`,
      },
    ],
    reply:
      "Thread messages now load from and append to your store. A remote thread list alone does not persist messages, so keep this adapter.",
  },
  {
    prompt: "Compile a generative toolkit",
    reads: "SKILL.md",
    steps: [
      {
        title: "metro.config.js",
        language: "js",
        code: `const { getDefaultConfig } = require("expo/metro-config");
const { withAui } = require("@assistant-ui/metro");

module.exports = withAui(getDefaultConfig(__dirname));`,
      },
    ],
    reply:
      'Metro now compiles files that start with "use generative". With no server build, pass aui: { backendless: true } through withAui.',
  },
];
