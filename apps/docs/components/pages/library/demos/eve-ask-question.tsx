"use client";

import { useState } from "react";
import type { ToolCallMessagePartProps } from "@assistant-ui/react";
import { eveAskQuestionToolkit } from "../../../../../registry/templates/eve/components/eve-ask-question";
import { RuntimeDemo } from "@/components/demo/elements/aui/surface";

const EveAskQuestion = eveAskQuestionToolkit.ask_question.render;

type Approval = NonNullable<ToolCallMessagePartProps["approval"]>;

const PROMPT = "Which region should the preview deploy to?";

const QUESTION: Approval = {
  id: "deploy-region",
  display: "questions",
  questions: [
    {
      id: "region",
      prompt: PROMPT,
      options: [
        { id: "iad1", label: "Washington, D.C.", description: "us-east" },
        { id: "fra1", label: "Frankfurt", description: "eu-central" },
        { id: "hnd1", label: "Tokyo", description: "ap-northeast" },
      ],
    },
  ],
};

export function EveAskQuestionDemo() {
  const [approval, setApproval] = useState<Approval>(QUESTION);
  const answered = approval.answers !== undefined;

  return (
    <RuntimeDemo>
      <div className="w-full max-w-md text-sm">
        <EveAskQuestion
          type="tool-call"
          toolCallId="call_ask_1"
          toolName="ask_question"
          args={{ question: PROMPT }}
          argsText=""
          approval={approval}
          status={
            answered
              ? { type: "complete" }
              : { type: "requires-action", reason: "tool-calls" }
          }
          addResult={() => {}}
          resume={() => {}}
          respondToApproval={async (response) => {
            if ("answers" in response)
              setApproval({
                ...approval,
                approved: true,
                answers: response.answers,
              });
          }}
        />
      </div>
    </RuntimeDemo>
  );
}
