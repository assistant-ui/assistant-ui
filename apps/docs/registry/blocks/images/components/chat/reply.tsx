"use client";

import {
  ActionBarPrimitive,
  MessagePrimitive,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { useMemo, useState } from "react";
import { ErrorState } from "@/components/assistant-ui/elements/error-state";
import { Image } from "@/components/assistant-ui/elements/image";
import { ImageGallery } from "@/components/assistant-ui/elements/image-gallery";
import { sizeOf } from "../../lib/models";
import { useSettings } from "../../lib/settings";

const picturesOf = (
  parts: readonly { type: string; mimeType?: string; data?: string }[],
) =>
  parts.flatMap((part) =>
    part.type === "file" && part.mimeType?.startsWith("image/") && part.data
      ? [part.data]
      : [],
  );

const textOf = (
  parts: readonly { type: string; text?: string }[] | undefined,
) =>
  (parts ?? [])
    .flatMap((part) => (part.type === "text" && part.text ? [part.text] : []))
    .join(" ")
    .trim();

/*
 * A reply is its pictures: one stands alone with its actions, several share
 * a grid. Until the first arrives, the reply holds its place in the shape
 * that was asked for.
 */
export function AssistantReply() {
  const aui = useAui();
  const parts = useAuiState((s) => s.message.parts);
  const running = useAuiState((s) => s.message.status?.type === "running");
  const blocked = useAuiState(
    (s) =>
      s.message.status?.type === "incomplete" &&
      s.message.status.reason === "content-filter",
  );
  const asked = useAuiState((s) =>
    textOf(s.thread.messages[s.message.index - 1]?.content),
  );
  const pictures = useMemo(() => picturesOf(parts), [parts]);
  const [single] = pictures;
  const alt = asked || "The picture that was made";
  const makeAgain = () => aui.message().reload();

  return (
    <MessagePrimitive.Root className="flex flex-col items-start gap-2">
      {pictures.length > 1 ? (
        <ImageGallery
          className="max-w-xl"
          images={pictures.map((src, index) => ({
            id: String(index),
            src,
            alt: `${alt} (${index + 1} of ${pictures.length})`,
            caption: asked,
          }))}
          maxVisible={pictures.length}
        />
      ) : single ? (
        <>
          <Image.Root size="lg" className="rounded-2xl">
            <Image.Zoom src={single} alt={alt}>
              <Image.Preview
                src={single}
                alt={alt}
                className="max-h-[60dvh] w-auto max-w-full"
              />
            </Image.Zoom>
          </Image.Root>
          <ActionBarPrimitive.Root hideWhenRunning>
            <Image.Actions
              part={{ type: "image", image: single }}
              onRegenerate={makeAgain}
              className="p-0"
            />
          </ActionBarPrimitive.Root>
        </>
      ) : running ? (
        <Pending />
      ) : null}
      {blocked && (
        <Image.Root size="sm" className="rounded-2xl">
          <Image.ContentFilterError reason="The provider blocked this request." />
        </Image.Root>
      )}
      <ReplyError />
    </MessagePrimitive.Root>
  );
}

/** Where the picture will go, in the shape that was asked for. */
function Pending() {
  const { size } = useSettings();
  return (
    <Image.Root
      role="status"
      style={{ aspectRatio: sizeOf(size).ratio }}
      className="max-h-[60dvh] w-80 max-w-full rounded-2xl"
    >
      <Image.Generating className="size-full" />
    </Image.Root>
  );
}

const errorText = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "message" in error &&
  typeof error.message === "string"
    ? error.message
    : String(error ?? "");

function ReplyError() {
  const aui = useAui();
  const error = useAuiState((s) =>
    s.message.status?.type === "incomplete" &&
    s.message.status.reason === "error"
      ? errorText(s.message.status.error) || "Something went wrong."
      : "",
  );
  const [retrying, setRetrying] = useState(false);
  if (!error) return null;
  return (
    <ErrorState
      className="max-w-none"
      title="No picture this time"
      detail={error}
      retrying={retrying}
      onRetry={() => {
        setRetrying(true);
        aui.message().reload();
      }}
    />
  );
}
