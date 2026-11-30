# `@assistant-ui/flue`

Connect a durable [Flue](https://flueframework.com/) conversation to assistant-ui.

## Install

`@flue/react` and `@flue/sdk` are peer dependencies, so install them next to the adapter:

```sh
pnpm add @assistant-ui/flue @flue/react @flue/sdk
```

## Usage

```tsx
"use client";

import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { useFlueRuntime } from "@assistant-ui/flue";

export function RuntimeProvider({
  conversationId,
  children,
}: {
  conversationId: string;
  children: React.ReactNode;
}) {
  const runtime = useFlueRuntime({
    url: `/api/agents/support/${conversationId}`,
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
}
```

Pass a memoized Flue client when the conversation needs authentication or custom headers:

```tsx
import { useFlueRuntime } from "@assistant-ui/flue";
import { createFlueClient } from "@flue/sdk";
import { useMemo } from "react";

export function useSupportRuntime(conversationId: string, token: string) {
  const client = useMemo(
    () =>
      createFlueClient({
        url: `/api/agents/support/${conversationId}`,
        token,
      }),
    [conversationId, token],
  );
  return useFlueRuntime({ client });
}
```

The adapter renders Flue text, reasoning, tool calls, files, and `data-*` parts. It also forwards cancellation to the conversation's `abort` route. The assistant-ui adapter only sends image attachments. It rejects PDFs and other non-image files from the composer. Configure `SimpleImageAttachmentAdapter` to enable image uploads.

Flue clients address one caller-owned conversation URL. Conversation enumeration, titles, and deletion remain application concerns and are not added by this adapter.

See [`examples/with-flue`](../../examples/with-flue) for a runnable OpenAI chat app with complete client and server setup.
