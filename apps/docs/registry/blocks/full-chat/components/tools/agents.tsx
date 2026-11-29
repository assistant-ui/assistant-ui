"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import {
  AskOptions,
  AskQuestions,
  ProposeSchedule,
  Recommend,
  RequestApproval,
} from "./agents/asking";
import { RunSubagents, ShowPlan, UpdateTodos } from "./agents/planning";
import {
  AgentTurns,
  DeclineRequest,
  DraftDocument,
  FindAgent,
  HandOff,
  RunInBackground,
} from "./agents/team";

export const agentsToolUIs: Record<string, ToolCallMessagePartComponent> = {
  show_plan: ShowPlan,
  update_todos: UpdateTodos,
  run_subagents: RunSubagents,
  request_approval: RequestApproval,
  ask_options: AskOptions,
  ask_questions: AskQuestions,
  recommend: Recommend,
  propose_schedule: ProposeSchedule,
  decline_request: DeclineRequest,
  draft_document: DraftDocument,
  hand_off: HandOff,
  agent_turns: AgentTurns,
  find_agent: FindAgent,
  run_in_background: RunInBackground,
};
