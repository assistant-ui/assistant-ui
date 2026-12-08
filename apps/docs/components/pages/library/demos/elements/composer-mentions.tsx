"use client";

import { useState } from "react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerBar,
  ComposerInput,
  ComposerMenu,
  ComposerPersonItem,
  ComposerSend,
  ComposerToolbar,
  applyMention,
  useMentionMatches,
  type ComposerPerson,
} from "@/components/assistant-ui/elements/composer";

const PEOPLE: ComposerPerson[] = [
  { name: "Mara", role: "human" },
  { name: "Max", role: "agent" },
  { name: "Aiden", role: "agent" },
  { name: "Ana", role: "human" },
];
export function ComposerMentionsLive() {
  const [value, setValue] = useState("Ask @");
  const matches = useMentionMatches(value, PEOPLE);

  return (
    <div className="flex w-full max-w-lg flex-col">
      <div aria-hidden className="h-44" />
      <Composer>
        <ComposerMenu open={matches.length > 0}>
          {matches.map((person, i) => (
            <ComposerPersonItem
              key={person.name}
              person={person}
              active={i === 0}
              onClick={() => setValue(applyMention(value, person.name))}
            />
          ))}
        </ComposerMenu>
        <ComposerBar>
          <ComposerInput
            value={value}
            placeholder="Ask anything"
            onChange={(event) => setValue(event.target.value)}
            onSubmit={() => {
              const person = matches[0];
              setValue(person ? applyMention(value, person.name) : "");
            }}
          />
          <ComposerToolbar>
            <ComposerActions>
              <ComposerAttachButton onClick={() => undefined} />
            </ComposerActions>
            <ComposerActions>
              <ComposerSend
                streaming={false}
                idle={value.length === 0}
                onClick={() => setValue("")}
              />
            </ComposerActions>
          </ComposerToolbar>
        </ComposerBar>
      </Composer>
    </div>
  );
}
const noop = () => {};
const LONG_PEOPLE: ComposerPerson[] = [
  { name: "Release_Coordinator_Agent_Staging", role: "agent" },
  { name: "Rosalind_Featherstonehaugh", role: "human" },
];
function Mentions({
  value,
  people = PEOPLE,
}: {
  value: string;
  people?: ComposerPerson[];
}) {
  const matches = useMentionMatches(value, people);
  return (
    <div className="flex w-full max-w-lg flex-col">
      <div aria-hidden className="h-44" />
      <Composer>
        <ComposerMenu open={matches.length > 0}>
          {matches.map((person, i) => (
            <ComposerPersonItem
              key={person.name}
              person={person}
              active={i === 0}
              onClick={noop}
            />
          ))}
        </ComposerMenu>
        <ComposerBar>
          <ComposerInput
            value={value}
            placeholder="Ask anything"
            onChange={noop}
            onSubmit={noop}
          />
          <ComposerToolbar>
            <ComposerActions>
              <ComposerAttachButton onClick={noop} />
            </ComposerActions>
            <ComposerActions>
              <ComposerSend
                streaming={false}
                idle={value.length === 0}
                onClick={noop}
              />
            </ComposerActions>
          </ComposerToolbar>
        </ComposerBar>
      </Composer>
    </div>
  );
}
export function ComposerMentionsFiltered() {
  return <Mentions value="Loop in @Ma" />;
}

export function ComposerMentionsNoMatches() {
  return <Mentions value="Ask @Zoe" />;
}

export function ComposerMentionsLongNames() {
  return <Mentions value="Hand this to @R" people={LONG_PEOPLE} />;
}
