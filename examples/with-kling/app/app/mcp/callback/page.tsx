"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { McpOAuthCallback } from "@assistant-ui/react-mcp";
import {
  KLING_OAUTH_CHANNEL,
  KLING_OAUTH_STORAGE_KEY,
  KLING_OAUTH_TAB_ID,
  Providers,
} from "../../providers";

function notifyInitiatingTabs(serverId: string) {
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(KLING_OAUTH_CHANNEL);
      channel.postMessage({ serverId, senderId: KLING_OAUTH_TAB_ID });
      channel.close();
      return;
    } catch {
      // Fall through to storage fallback.
    }
  }
  try {
    window.localStorage.setItem(
      KLING_OAUTH_STORAGE_KEY,
      JSON.stringify({
        serverId,
        senderId: KLING_OAUTH_TAB_ID,
        at: Date.now(),
      }),
    );
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export default function CallbackPage() {
  const router = useRouter();
  return (
    <Providers>
      <McpOAuthCallback
        onComplete={(serverId) => {
          notifyInitiatingTabs(serverId);
          router.replace("/");
        }}
        onError={(err) => {
          console.error("OAuth callback failed:", err);
        }}
      >
        {(result) => (
          <main className="mx-auto max-w-lg space-y-4 p-6">
            <h1 className="text-lg font-semibold">
              {result.status === "error"
                ? "OAuth Sign-In Failed"
                : "Completing OAuth…"}
            </h1>
            {result.status === "error" && (
              <p className="text-sm">
                <Link href="/" className="underline">
                  Return to chat to retry sign-in
                </Link>
              </p>
            )}
            <pre className="overflow-x-auto rounded border p-3 text-xs">
              {JSON.stringify(
                {
                  status: result.status,
                  serverId: result.serverId,
                  error: result.error?.message ?? null,
                },
                null,
                2,
              )}
            </pre>
          </main>
        )}
      </McpOAuthCallback>
    </Providers>
  );
}
