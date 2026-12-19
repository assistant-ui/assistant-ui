"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { McpOAuthCallback } from "@assistant-ui/react-mcp";
import { Providers } from "../../providers";

export default function CallbackPage() {
  const router = useRouter();
  return (
    <Providers>
      <McpOAuthCallback
        onComplete={() => router.replace("/")}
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
