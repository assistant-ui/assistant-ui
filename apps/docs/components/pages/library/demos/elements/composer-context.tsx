"use client";

import { useState } from "react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerBar,
  ComposerContext,
  ComposerInput,
  ComposerSend,
  ComposerToolbar,
  type ComposerUsage,
} from "@/components/assistant-ui/elements/composer";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const PHASES = [1200, 1200, 0] as const;
const MESSAGES = [54, 118, 162] as const;
export function ComposerContextLive() {
  const { phase } = useStoryPhases(PHASES);
  const [value, setValue] = useState("");

  return (
    <Composer>
      <ComposerBar>
        <ComposerInput
          value={value}
          placeholder="Ask anything"
          onChange={(event) => setValue(event.target.value)}
          onSubmit={() => setValue("")}
        />
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={() => undefined} />
          </ComposerActions>
          <ComposerActions>
            <ComposerContext
              usage={{
                system: 12,
                tools: 8,
                messages: MESSAGES[Math.min(phase, 2)] ?? 162,
                total: 200,
              }}
            />
            <ComposerSend
              streaming={false}
              idle={value.length === 0}
              onClick={() => setValue("")}
            />
          </ComposerActions>
        </ComposerToolbar>
      </ComposerBar>
    </Composer>
  );
}
const noop = () => {};
function Rail({ usage }: { usage: ComposerUsage }) {
  return (
    <Composer>
      <ComposerBar>
        <ComposerInput
          value=""
          placeholder="Ask anything"
          onChange={noop}
          onSubmit={noop}
        />
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={noop} />
          </ComposerActions>
          <ComposerActions>
            <ComposerContext usage={usage} />
            <ComposerSend streaming={false} idle onClick={noop} />
          </ComposerActions>
        </ComposerToolbar>
      </ComposerBar>
    </Composer>
  );
}
export function ComposerContextFreshThread() {
  return <Rail usage={{ system: 12, tools: 8, messages: 0, total: 200 }} />;
}

export function ComposerContextNearLimit() {
  return <Rail usage={{ system: 12, tools: 8, messages: 162, total: 200 }} />;
}

export function ComposerContextFull() {
  return <Rail usage={{ system: 12, tools: 8, messages: 196, total: 200 }} />;
}
