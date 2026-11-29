"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import {
  RequestInput,
  RequestPermission,
  ReviewChanges,
} from "./tool-use/answered";
import {
  ExploreCode,
  ListChangedFiles,
  ListCheckpoints,
  RunCommand,
  ShowDiff,
} from "./tool-use/coding";
import { FetchUrl, RunCode, UseComputer } from "./tool-use/run";

export { ToolFallbackUI, ToolGroupUI } from "./tool-use/fallback";

export const toolUseToolUIs: Record<string, ToolCallMessagePartComponent> = {
  explore_code: ExploreCode,
  run_command: RunCommand,
  show_diff: ShowDiff,
  list_changed_files: ListChangedFiles,
  list_checkpoints: ListCheckpoints,
  review_changes: ReviewChanges,
  request_input: RequestInput,
  request_permission: RequestPermission,
  use_computer: UseComputer,
  run_code: RunCode,
  fetch_url: FetchUrl,
};
