import type { Metadata } from "next";
import { MemoryChat } from "../../components/memory-chat";

export const metadata: Metadata = { title: "Memory" };

export default function Page() {
  return <MemoryChat />;
}
