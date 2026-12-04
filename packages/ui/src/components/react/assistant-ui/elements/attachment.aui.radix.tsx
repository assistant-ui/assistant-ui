"use client";

import type { FC, ReactElement, KeyboardEvent } from "react";
import { AttachmentPrimitive, ComposerPrimitive } from "@assistant-ui/react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/radix/tooltip";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/radix/dialog";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@/components/ui/radix/avatar";
import * as Shared from "./attachment.shared";

const primitives = {
  Tooltip,
  TooltipProvider,
  TooltipContent,
  Dialog,
  DialogContent,
  DialogTitle,
  Avatar,
  AvatarImage,
  AvatarFallback,
  previewKeys: {
    onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
      if (e.key === "Enter") {
        e.preventDefault();
        e.currentTarget.click();
      } else if (e.key === " ") e.preventDefault();
    },
    onKeyUp(e: KeyboardEvent<HTMLDivElement>) {
      if (e.key === " ") e.currentTarget.click();
    },
  },
  renderDialogTrigger: (child: ReactElement) => (
    <DialogTrigger
      className="aui-attachment-preview-trigger cursor-zoom-in"
      asChild
    >
      {child}
    </DialogTrigger>
  ),
  renderTooltipTrigger: (child: ReactElement) => (
    <TooltipTrigger asChild>{child}</TooltipTrigger>
  ),
  renderRemove: (child: ReactElement) => (
    <AttachmentPrimitive.Remove asChild>{child}</AttachmentPrimitive.Remove>
  ),
};

export const UserMessageAttachments: FC = () => (
  <Shared.UserMessageAttachments primitives={primitives} />
);
export const ComposerAttachments: FC = () => (
  <Shared.ComposerAttachments primitives={primitives} />
);
export const ComposerAddAttachment: FC = () => (
  <ComposerPrimitive.AddAttachment asChild>
    {Shared.addAttachmentButton()}
  </ComposerPrimitive.AddAttachment>
);
