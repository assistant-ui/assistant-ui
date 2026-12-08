"use client";

import { useEffect, useState } from "react";
import { ErrorState } from "@/components/assistant-ui/elements/error-state";

const noop = () => {};

export function ErrorStateLive() {
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!retrying) return undefined;
    const id = setTimeout(() => setRetrying(false), 1600);
    return () => clearTimeout(id);
  }, [retrying]);

  return (
    <div className="flex min-h-[4.75rem] w-full max-w-sm items-center">
      <ErrorState
        title="Generation stopped"
        detail="The model hit the output limit after 4,096 tokens."
        retrying={retrying}
        onRetry={() => setRetrying(true)}
      />
    </div>
  );
}

export function ErrorStateRetrying() {
  return (
    <ErrorState
      title="Generation stopped"
      detail="The model hit the output limit after 4,096 tokens."
      retrying
      onRetry={noop}
    />
  );
}

export function ErrorStateNetwork() {
  return (
    <ErrorState
      title="Couldn't reach the server"
      detail="Check your connection and try again."
      retrying={false}
      onRetry={noop}
    />
  );
}

export function ErrorStateLongDetail() {
  return (
    <ErrorState
      title="Rate limit reached"
      detail="429 Too Many Requests: this organization exceeded 40,000 input tokens per minute for claude-sonnet-4-5. Wait about 30 seconds or lower the request size."
      retrying={false}
      onRetry={noop}
    />
  );
}
