import type { Metadata } from "@farm.js/core";
import { Chat } from "./components/chat";

export const metadata: Metadata = { title: "Chat basic" };

export default function Page() {
  return <Chat />;
}
