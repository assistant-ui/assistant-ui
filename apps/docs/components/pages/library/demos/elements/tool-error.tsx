"use client";

import { useEffect, useState } from "react";
import { ToolError } from "@/components/assistant-ui/elements/tool-error";

const noop = () => {};

const base = {
  name: "fetch",
  target: "https://api.example.com/v1/issues",
  message: "ETIMEDOUT after 30000ms",
  maxAttempts: 3,
  onRetry: noop,
  onSkip: noop,
};

export function ToolErrorLive() {
  const [retrying, setRetrying] = useState(false);
  const [attempt, setAttempt] = useState(1);

  useEffect(() => {
    if (!retrying) return;
    const id = setTimeout(() => {
      setRetrying(false);
      setAttempt((current) => (current >= 3 ? 1 : current + 1));
    }, 1600);
    return () => clearTimeout(id);
  }, [retrying]);

  return (
    <ToolError
      {...base}
      attempt={attempt}
      retrying={retrying}
      onRetry={() => setRetrying(true)}
      onSkip={() => setAttempt(1)}
    />
  );
}

export function ToolErrorRetrying() {
  return <ToolError {...base} attempt={2} retrying />;
}

export function ToolErrorFinalAttempt() {
  return (
    <ToolError
      {...base}
      attempt={3}
      retrying={false}
      message="503 Service Unavailable: upstream connect error or disconnect/reset before headers"
    />
  );
}

export function ToolErrorRequired() {
  return (
    <ToolError
      name="write_file"
      target="packages/react/src/index.ts"
      message="EACCES: permission denied, open 'packages/react/src/index.ts'"
      attempt={1}
      maxAttempts={3}
      retrying={false}
      onRetry={noop}
    />
  );
}

export function ToolErrorLong() {
  return (
    <ToolError
      name="postgres.query"
      target="postgresql://readonly@db.internal.acme.dev:5432/analytics?sslmode=require"
      message={
        'error: relation "events_2026_11" does not exist at character 15\n    at Parser.parseErrorMessage (node_modules/pg-protocol/dist/parser.js:287:98)\n    at Parser.handlePacket (node_modules/pg-protocol/dist/parser.js:126:29)\n    at Socket.<anonymous> (node_modules/pg-protocol/dist/index.js:11:42)'
      }
      attempt={1}
      maxAttempts={5}
      retrying={false}
      onRetry={noop}
      onSkip={noop}
    />
  );
}
