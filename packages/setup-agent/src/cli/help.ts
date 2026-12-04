import { OPTION_ICONS } from "../protocol";

export const DEFAULT_COMMAND = "npx setup-agent";

/**
 * How long "wait <input-id>", "wait plan" and "--wait" block before handing
 * control back with a "waiting" result, in seconds. Agent shells kill a
 * command after a limit of their own (two minutes by default in Claude
 * Code); a wait that returns first lets the agent run it again instead of
 * reading the kill as the end of the setup.
 */
export const DEFAULT_WAIT_SECONDS = 100;

export const HELP = `setup-agent <url> [command]

Commands (the url always comes first):
  status                            Print the setup as JSON.
  stream [--setup-app-url <url>] [--no-open]
                                    Follow the setup: one JSON array of events per line. With --setup-app-url, open the setup page when the setup waits on the user.
  answer <input-id> <answer> [--note <text>] [--dismiss]
  answer plan approve | answer plan revise --feedback <text> | answer finish close
                                    Answer for the user what they told you in your own conversation, as an "input.needed" event's "answer" shows.
  log <text>                        Send a message to the user: a reply, something no question or step conveys, or one wrap-up when finished.
  ack <message-id>                  Acknowledge a user message.
  ask <prompt> [--placeholder <text>] [--optional] [--step <step-id>] [--wait]
                                    Ask the user for a line of text.
  ask [prompt] --preset <framework|llm-provider> [--only <id,id>] [--choices <id=description,...>] [--default <id>] [--optional] [--step <step-id>] [--wait]
                                    Ask a standard question. --only restricts the options and leaves out --choices (one id locks it in); --default preselects one.
                                    "framework" answers "<framework>:<language>"; "llm-provider" answers JSON with provider, model and reasoningEffort; the key itself arrives through "env".
  ask <prompt> --choices <id,id,...> --icons <id=icon,...> [--single] [--default <id>] [--optional] [--step <step-id>] [--wait]
                                    Ask the user to pick from your own options; they may also type their own answer.
                                    The user checks any number of options and the answer is a JSON array of option ids (their own text is one entry).
                                    --single is for options that exclude each other (one framework, one model, yes or no); the answer is then one id.
                                    --icons is required and names an icon for every option, from: ${OPTION_ICONS.join(", ")}.
  ask <prompt> --entry-points '<JSON array>' [--default <id>] [--optional] [--step <step-id>] [--wait]
                                    Ask where users should access the assistant. Each of 1–3 options has id, label, description and entryPoint {formFactor: modal|sidebar|full-page, placement, trigger, recommended?}. Answers one option id.
  wait start                        Block until the setup page starts the plan; prints {"ok":false,"status":"cancelled"} if the user cancels first, and {"ok":false,"status":"done"} once the setup is over.
  wait <input-id> [--timeout <seconds>]
                                    Block until the user answers or dismisses an input. A multi-select answer prints as an array.
  plan (<markdown> | --file <path>) [--wait] [--timeout <seconds>]
                                    Propose the plan for the user to approve. --wait blocks until they decide.
  wait plan [--timeout <seconds>]   Block until the user approves the plan or asks for changes.
                                    wait <input-id>, wait plan and every --wait give up after ${DEFAULT_WAIT_SECONDS}s (--timeout, 0 for no limit) and print
                                    {"ok":false,"status":"waiting","next":"<command>"}: run "next" again to keep waiting.
  env <input-id> <ENV_VAR> [--file <path>]
                                    Write the API key behind an answered llm-provider input to an env file (default .env.local) as ENV_VAR=<key>, without printing it.
  add-step <title> [--detail <text>] [--product <slug>] [--active]
                                    Declare a step of the install (after the plan is approved). Prints its id.
  step <step-id> <status> [--note <text>]
                                    Set a step to pending|active|done|skipped|blocked.
  done [--summary <text>] [--preview <url>]
                                    Mark every remaining step done and propose closing; the user closes it.
  cancel                            End this setup for good; a running stream stops with it.
`;
