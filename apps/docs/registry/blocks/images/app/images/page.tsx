import type { Metadata } from "next";
import { ChatApp } from "../../components/chat/chat-app";

export const metadata: Metadata = { title: "Images" };

export default function Page() {
  return <ChatApp />;
}
