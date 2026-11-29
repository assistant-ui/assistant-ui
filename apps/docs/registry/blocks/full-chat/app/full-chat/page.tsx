import type { Metadata } from "next";
import { ChatApp } from "../../components/chat/chat-app";

export const metadata: Metadata = { title: "Full chat" };

export default function Page() {
  return <ChatApp />;
}
