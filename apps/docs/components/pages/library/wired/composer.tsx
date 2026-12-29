"use client";

import { useState } from "react";
import {
  BookOpenIcon,
  GitBranchIcon,
  SearchIcon,
  SparklesIcon,
} from "lucide-react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerAttachmentChip,
  ComposerAttachments,
  ComposerBar,
  ComposerCommandItem,
  ComposerContext,
  ComposerInput,
  ComposerMenu,
  ComposerModelItem,
  ComposerModelTrigger,
  ComposerPersonItem,
  ComposerSend,
  ComposerToolbar,
  ComposerVoice,
  ComposerVoiceButton,
  applyMention,
  useMentionMatches,
  useSlashMatches,
  type ComposerAttachment,
  type ComposerCommand,
  type ComposerModel,
  type ComposerPerson,
} from "@/components/assistant-ui/elements/composer";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { starterRow, useTicks, useWiredStatus } from "./wired-thread";

const REPLY_TENTHS = 18;
const UPLOAD_TENTHS = 12;
const TRANSCRIBE_TENTHS = 14;
const TRANSCRIPT = "Summarize the review threads from this week";

const COMMANDS: ComposerCommand[] = [
  { name: "review", description: "Review the current diff", icon: SearchIcon },
  { name: "explain", description: "Explain the selection", icon: BookOpenIcon },
  { name: "branch", description: "Start a new branch", icon: GitBranchIcon },
  { name: "improve", description: "Suggest improvements", icon: SparklesIcon },
];

const PEOPLE: ComposerPerson[] = [
  { name: "Mara", role: "human" },
  { name: "Max", role: "agent" },
  { name: "Aiden", role: "agent" },
];

const MODELS: ComposerModel[] = [
  { name: "Fable 5.1", meta: "1M ctx" },
  { name: "Opus 5.5", meta: "1M ctx" },
  { name: "Haiku 4.5", meta: "200k ctx" },
];

const FILES: readonly Omit<ComposerAttachment, "state">[] = [
  { name: "screenshot.png", meta: "128 KB", kind: "image" },
  { name: "error.log", meta: "14 KB", kind: "text" },
];

/** Starters fill the composer instead of sending, so its menus show. */
const STARTERS = ["/re", "Ask @Ma", "Attach a file"] as const;

const replyFor = (text: string, files: readonly string[]) => {
  const mention = /(?:^|\s)@(\w+)/.exec(text)?.[1];
  const parts = [
    text.startsWith("/review")
      ? "Reviewed the current diff: 3 files, one missing null check in composer-draft.ts."
      : text.startsWith("/")
        ? `Ran ${text.split(" ")[0]}. The result is in the thread.`
        : mention
          ? `Sent to ${mention}. They will answer in this thread.`
          : "Answered. Here is the short version.",
  ];
  if (files.length > 0) parts.push(`Read ${files.join(" and ")}.`);
  return parts.join(" ");
};

const STATUS = {
  idle: [
    "Waiting",
    "Type / for commands or @ to mention, attach a file, or dictate.",
  ],
  menu: [
    "Menu",
    "The menu filters as you type. Enter or a click picks the first match.",
  ],
  recording: [
    "Recording",
    "The waveform follows your voice and the timer counts.",
  ],
  transcribing: ["Transcribing", "The recording becomes text in the field."],
  running: [
    "Running",
    "The message was sent with its command, mentions and files.",
  ],
  done: ["Done", "The reply says which model answered and what it read."],
  stopped: ["Stopped", "The reply was stopped before it finished."],
} as const;

/** Write with slash commands, mentions, files, a model and your voice, then send it. */
export function WiredComposer() {
  const [value, setValue] = useState("");
  const [model, setModel] = useState("Fable 5.1");
  const [modelOpen, setModelOpen] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [upload, setUpload] = useState<{ id: number; file: number } | null>(
    null,
  );
  const [voice, setVoice] = useState<{ id: number; recording: boolean } | null>(
    null,
  );
  const [run, setRun] = useState<{
    id: number;
    prompt: string;
    reply: string;
    model: string;
    stopped: boolean;
  } | null>(null);
  const runTicks = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    REPLY_TENTHS,
  );
  const uploadTicks = useTicks(upload !== null, 100, upload?.id, UPLOAD_TENTHS);
  const voiceTicks = useTicks(
    voice !== null,
    100,
    `${voice?.id}-${voice?.recording}`,
    voice?.recording ? Number.POSITIVE_INFINITY : TRANSCRIBE_TENTHS,
  );
  const transcribed =
    voice !== null && !voice.recording && voiceTicks >= TRANSCRIBE_TENTHS;
  const draft = transcribed
    ? value
      ? `${value} ${TRANSCRIPT}`
      : TRANSCRIPT
    : value;
  const voiceActive = voice !== null && !transcribed;
  const uploading = upload !== null && uploadTicks < UPLOAD_TENTHS;
  const pending = upload ? FILES[upload.file] : undefined;
  const attachments: ComposerAttachment[] = [
    ...files.map((name) => ({
      ...(FILES.find((file) => file.name === name) ?? { name, meta: "" }),
      state: "done" as const,
    })),
    ...(pending
      ? [
          {
            ...pending,
            state: uploading ? ("uploading" as const) : ("done" as const),
            progress: (uploadTicks / UPLOAD_TENTHS) * 100,
          },
        ]
      : []),
  ];
  const slashMatches = useSlashMatches(draft, COMMANDS);
  const mentionMatches = useMentionMatches(draft, PEOPLE);
  const running = run !== null && !run.stopped && runTicks < REPLY_TENTHS;
  const phase = voice?.recording
    ? "recording"
    : voiceActive
      ? "transcribing"
      : slashMatches.length > 0 || mentionMatches.length > 0
        ? "menu"
        : !run
          ? "idle"
          : run.stopped
            ? "stopped"
            : running
              ? "running"
              : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const edit = (next: string) => {
    setValue(next);
    setVoice(null);
  };
  const attach = () => {
    const done = attachments.map((attachment) => attachment.name);
    setFiles(done);
    const next = FILES.findIndex((file) => !done.includes(file.name));
    if (next !== -1) setUpload({ id: (upload?.id ?? 0) + 1, file: next });
    else setUpload(null);
  };
  const send = () => {
    const text = draft.trim();
    if (!text || uploading || voiceActive) return;
    const names = attachments.map((attachment) => attachment.name);
    setRun({
      id: (run?.id ?? 0) + 1,
      prompt: text,
      reply: replyFor(text, names),
      model,
      stopped: false,
    });
    edit("");
    setFiles([]);
    setUpload(null);
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center">
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center-safe overflow-y-auto pb-44">
        {run === null ? (
          <p className="text-muted-foreground max-w-xs text-center text-sm text-pretty">
            Try a command, a mention, a file or the mic, then send.
          </p>
        ) : (
          <div className="flex w-full max-w-md flex-col gap-5">
            <p
              className={cn(
                paper,
                "max-w-[85%] self-end rounded-2xl px-3.5 py-2 text-sm break-words",
              )}
            >
              {run.prompt}
            </p>
            {running ? (
              <p className="text-muted-foreground text-sm">Working on it</p>
            ) : (
              <div className="fade-in animate-in flex flex-col gap-1 duration-500">
                <p className="text-sm leading-relaxed break-words">
                  {run.stopped ? "Stopped before it finished." : run.reply}
                </p>
                <p className="text-muted-foreground font-mono text-[11px]">
                  {run.model}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
      <Composer className="absolute bottom-0 flex max-w-md flex-col items-center gap-3">
        {!running && draft === "" && !voiceActive && (
          <Suggestions
            className={starterRow}
            suggestions={STARTERS}
            selectedSuggestion={null}
            cycle={0}
            onSuggestion={(starter) =>
              starter === "Attach a file" ? attach() : edit(starter)
            }
          />
        )}
        <ComposerMenu open={slashMatches.length > 0}>
          {slashMatches.map((command, i) => (
            <ComposerCommandItem
              key={command.name}
              command={command}
              active={i === 0}
              onClick={() => edit(`/${command.name} `)}
            />
          ))}
        </ComposerMenu>
        <ComposerMenu open={mentionMatches.length > 0}>
          {mentionMatches.map((person, i) => (
            <ComposerPersonItem
              key={person.name}
              person={person}
              active={i === 0}
              onClick={() => edit(applyMention(draft, person.name))}
            />
          ))}
        </ComposerMenu>
        <ComposerBar>
          {attachments.length > 0 && (
            <ComposerAttachments>
              {attachments.map((attachment) => (
                <ComposerAttachmentChip
                  key={attachment.name}
                  attachment={attachment}
                  onRemove={(name) => {
                    setFiles(files.filter((file) => file !== name));
                    if (pending?.name === name) setUpload(null);
                  }}
                />
              ))}
            </ComposerAttachments>
          )}
          {voiceActive ? (
            <ComposerVoice
              recording={voice?.recording ?? false}
              seconds={Math.floor(voiceTicks / 10)}
            />
          ) : (
            <ComposerInput
              value={draft}
              placeholder="Ask anything"
              aria-label="Message"
              onChange={(event) => edit(event.target.value)}
              onSubmit={() => {
                const command = slashMatches[0];
                const person = mentionMatches[0];
                if (command) edit(`/${command.name} `);
                else if (person) edit(applyMention(draft, person.name));
                else send();
              }}
            />
          )}
          <ComposerToolbar>
            <ComposerActions>
              <ComposerAttachButton
                {...(uploading || attachments.length >= FILES.length
                  ? {}
                  : { onClick: attach })}
              />
              <div className="relative">
                <ComposerMenu open={modelOpen}>
                  {MODELS.map((entry) => (
                    <ComposerModelItem
                      key={entry.name}
                      entry={entry}
                      selected={entry.name === model}
                      onClick={() => {
                        setModel(entry.name);
                        setModelOpen(false);
                      }}
                    />
                  ))}
                </ComposerMenu>
                <ComposerModelTrigger
                  model={model}
                  open={modelOpen}
                  onClick={() => setModelOpen((open) => !open)}
                />
              </div>
            </ComposerActions>
            <ComposerActions>
              <ComposerContext
                usage={{
                  system: 12,
                  tools: 8,
                  messages: 54 + (run?.id ?? 0) * 9,
                  total: 200,
                }}
              />
              <ComposerVoiceButton
                active={voiceActive}
                onClick={() => {
                  if (transcribed) setValue(draft);
                  setVoice((current) =>
                    current === null || transcribed
                      ? { id: (current?.id ?? 0) + 1, recording: true }
                      : current.recording
                        ? { ...current, recording: false }
                        : current,
                  );
                }}
              />
              <ComposerSend
                streaming={running}
                idle={draft.trim() === ""}
                onClick={
                  running
                    ? () =>
                        setRun(
                          (current) => current && { ...current, stopped: true },
                        )
                    : send
                }
              />
            </ComposerActions>
          </ComposerToolbar>
        </ComposerBar>
      </Composer>
    </div>
  );
}
