# assistant-ui

## 0.0.151

### Patch Changes

- [#11947](https://github.com/assistant-ui/assistant-ui/pull/11947) [`fa1f78a`](https://github.com/assistant-ui/assistant-ui/commit/fa1f78ac4c5deb61f25fdb0d007d7477040be50b) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`d2f94b2`](https://github.com/assistant-ui/assistant-ui/commit/d2f94b2ef388b127309c2eecd31b334722638f62)]:
  - setup-agent@0.2.9

## 0.0.150

### Patch Changes

- [#12093](https://github.com/assistant-ui/assistant-ui/pull/12093) [`fa9f69b`](https://github.com/assistant-ui/assistant-ui/commit/fa9f69b0f548618fa0e28bca0f195b7a740aaa80) - feat(cli): coding agents can run `add` in a project with a `components.json` and `init --yes` in a Next.js App Router project without one, with the default `@/*` import alias and without files it would replace, outside a setup session; the agent gate, `--help`, the READMEs and the `@assistant-ui/react` entry comment name these commands first, and `setup` everywhere else; `init` replaces the home page only when git shows that it is still the one `create-next-app` committed, and otherwise says where to render the assistant ([@Yonom](https://github.com/Yonom))

- [#12118](https://github.com/assistant-ui/assistant-ui/pull/12118) [`b06966f`](https://github.com/assistant-ui/assistant-ui/commit/b06966fbf643fb36cffba6839fadf1fbfa26afe4) - fix(cli): `create` keeps the project folder when only installing its dependencies failed, and prints the commands that finish it; a second `create` into that folder stops until the folder is empty ([@Yonom](https://github.com/Yonom))

- [#12119](https://github.com/assistant-ui/assistant-ui/pull/12119) [`d2dfb91`](https://github.com/assistant-ui/assistant-ui/commit/d2dfb9176ae077e3a8f919aa72cc9fd55fdd256c) - fix(cli): `init` no longer replaces files without asking, and `init` and `add` no longer report success when files are missing ([@Yonom](https://github.com/Yonom))
  
  - `init --yes` in a project that has one of the files it writes with other content (such as `lib/utils.ts` or `components/ui/button.tsx`) lists them, changes nothing and exits with code 1. Pass `--overwrite` to replace them as before. Without `--yes`, it asks.
  - `init` exits with code 1 when shadcn stopped before all files were written, and in a Next.js project without the App Router, where its files never built.
  - `add` without a terminal exits with code 1 and lists what is missing when shadcn stopped at a file of yours, where it printed a success message. This check does not cover `--path`.

## 0.0.149

### Patch Changes

- [#12098](https://github.com/assistant-ui/assistant-ui/pull/12098) [`bbacac4`](https://github.com/assistant-ui/assistant-ui/commit/bbacac464437d71f5ee3d94f4412ba74d1ccabbf) - fix(cli): `add` exits with code 1 and says what to do when a project has no `components.json` and nobody can answer shadcn's questions, instead of reporting success with nothing added ([@Yonom](https://github.com/Yonom))

- [#12104](https://github.com/assistant-ui/assistant-ui/pull/12104) [`8d7c9ba`](https://github.com/assistant-ui/assistant-ui/commit/8d7c9ba0e0cd2fd9deb68653815dace4e7b1150a) - fix: a new app from `assistant-ui create --native` passes its own `typecheck`: the paths into the assistant-ui repository are removed from every root tsconfig, not only `tsconfig.json` ([@Yonom](https://github.com/Yonom))

## 0.0.148

### Patch Changes

- [#11983](https://github.com/assistant-ui/assistant-ui/pull/11983) [`c6c05dc`](https://github.com/assistant-ui/assistant-ui/commit/c6c05dc5812fbda4c0acb6af3a122e4fc6f50ac8) - Keep code blocks left-to-right in the cloud-harness starter, so trailing punctuation stays at the end of each line on right-to-left pages. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11933](https://github.com/assistant-ui/assistant-ui/pull/11933) [`0fa7d04`](https://github.com/assistant-ui/assistant-ui/commit/0fa7d04d045cb77f9b7dfb79e53a35a4757d7e06) - Wrap long filenames in attachment and Remove tooltips in the `cloud-harness` starter. ([@PohTeyToe](https://github.com/PohTeyToe))
- Updated dependencies [[`59f9745`](https://github.com/assistant-ui/assistant-ui/commit/59f97455da28fe42a7017ba0f3f2b8e39d159306)]:
  - setup-agent@0.2.8

## 0.0.147

### Patch Changes

- [#11745](https://github.com/assistant-ui/assistant-ui/pull/11745) [`fe2577a`](https://github.com/assistant-ui/assistant-ui/commit/fe2577a7a966e5406c4818f9b10068f71e601fbe) - fix: `assistant-ui info` reports the package manager version on Windows ([@septilex](https://github.com/septilex))

- [#11700](https://github.com/assistant-ui/assistant-ui/pull/11700) [`456907d`](https://github.com/assistant-ui/assistant-ui/commit/456907d57223213e761f3c27ade493aab645f91b) - fix: `assistant-ui --version` prints the CLI version, and `cloud login --no-open` and `cloud setup --no-open` no longer open a browser ([@okisdev](https://github.com/okisdev))

- [#11822](https://github.com/assistant-ui/assistant-ui/pull/11822) [`6756d04`](https://github.com/assistant-ui/assistant-ui/commit/6756d04c9ea3b6d0346aa169a9a0ecf1aa9b3a25) - keep the edited line above the composer in the `cloud-harness` template, including when it holds a multiline draft. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11922](https://github.com/assistant-ui/assistant-ui/pull/11922) [`7289455`](https://github.com/assistant-ui/assistant-ui/commit/7289455bb1eff66e6e1d3d19fe44eaead9449f40) - Clicking the center of an image attachment in the `cloud-harness` composer opens its preview instead of removing it. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11923](https://github.com/assistant-ui/assistant-ui/pull/11923) [`1494e22`](https://github.com/assistant-ui/assistant-ui/commit/1494e222c8893e2902ace437adb925e54d2b5843) - Wrap sent attachments onto additional rows in the `cloud-harness` chat so every file stays visible on narrow screens. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11929](https://github.com/assistant-ui/assistant-ui/pull/11929) [`fe8ccdc`](https://github.com/assistant-ui/assistant-ui/commit/fe8ccdc0900c851c1c2f6aad0f704ecc806ed4ea) - Keep earlier message actions keyboard-accessible in the starter thread while revealing them on hover or focus. ([@feiiiiii5](https://github.com/feiiiiii5))

- [#11924](https://github.com/assistant-ui/assistant-ui/pull/11924) [`8148c41`](https://github.com/assistant-ui/assistant-ui/commit/8148c4107f2b90a387cf90d03f3f7bab87a3ac85) - Give the message editor in the `cloud-harness` starter the accessible name “Edit message” so screen reader users can distinguish it from the main composer. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11959](https://github.com/assistant-ui/assistant-ui/pull/11959) [`4119c0d`](https://github.com/assistant-ui/assistant-ui/commit/4119c0dca664fddc299921593c49fd72a164e1c2) - keep the reading position steady when scrolling up through a long conversation in the starter thread ([@okisdev](https://github.com/okisdev))

## 0.0.146

### Patch Changes

- [#11692](https://github.com/assistant-ui/assistant-ui/pull/11692) [`dec374f`](https://github.com/assistant-ui/assistant-ui/commit/dec374f6ec921bd938ee5d69ed808d3e8d308c19) - `assistant-ui agent` installs the assistant-ui skills from assistant-ui/skills@61d6aaf, rewritten for 0.16 with new Vue, Solid, Svelte and memory skills ([@okisdev](https://github.com/okisdev))

## 0.0.145

### Patch Changes

- [#11684](https://github.com/assistant-ui/assistant-ui/pull/11684) [`09c8ebf`](https://github.com/assistant-ui/assistant-ui/commit/09c8ebf264949a879daa00d857d322f7e2ee636a) - use the AI SDK 7 response helpers in the cloud harness starter. ([@okisdev](https://github.com/okisdev))

## 0.0.144

### Patch Changes

- [#11532](https://github.com/assistant-ui/assistant-ui/pull/11532) [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#11571](https://github.com/assistant-ui/assistant-ui/pull/11571) [`2cbc312`](https://github.com/assistant-ui/assistant-ui/commit/2cbc31298853743dce995ecc7c64e5c738aae4df) - `assistant-ui agent` installs the assistant-ui skills from assistant-ui/skills@ed37b96 ([@Yonom](https://github.com/Yonom))

- [#11537](https://github.com/assistant-ui/assistant-ui/pull/11537) [`decb51b`](https://github.com/assistant-ui/assistant-ui/commit/decb51bb39347058d45a09f132ef2d67e15c3546) - fix: keep the published React and Next.js handler declarations usable with TypeScript 7.1 and update the bundled starter to the same compiler. ([@Yonom](https://github.com/Yonom))

## 0.0.143

### Patch Changes

- [#11514](https://github.com/assistant-ui/assistant-ui/pull/11514) [`ac15104`](https://github.com/assistant-ui/assistant-ui/commit/ac15104a7bdaff55bb9aed84c1f75440aaccb4e5) - Sync `tool-fallback.aui.tsx` template mirror with shared `getToolCallOutcome` helper. ([@okisdev](https://github.com/okisdev))

- [#11543](https://github.com/assistant-ui/assistant-ui/pull/11543) [`ca0277e`](https://github.com/assistant-ui/assistant-ui/commit/ca0277e05cee510bfbbe3278192f05b692096d60) - `assistant-ui agent` installs the assistant-ui skills from assistant-ui/skills@c33e8f5 ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`6a2cc76`](https://github.com/assistant-ui/assistant-ui/commit/6a2cc766a29f4bda32a074a3d7812c50c714790b)]:
  - setup-agent@0.2.7

## 0.0.142

### Patch Changes

- [#11499](https://github.com/assistant-ui/assistant-ui/pull/11499) [`2bd7749`](https://github.com/assistant-ui/assistant-ui/commit/2bd774963a50a55aeedc9d0c64906e971d2744ef) - fix(cli): agents are pointed at `setup` with the exact command, told to run it in the background and to add `--unattended` when nobody answers, at the agent gate, at the top of `--help`, in the package description and in the `@assistant-ui/react` entry comment; `setup <url> stream` records the setup session again, so a setup resumed after a foreground call timed out still lets its `init`, `create` and `add` steps through ([@Yonom](https://github.com/Yonom))

## 0.0.141

### Patch Changes

- [#11460](https://github.com/assistant-ui/assistant-ui/pull/11460) [`16ba368`](https://github.com/assistant-ui/assistant-ui/commit/16ba368bbf6f23869da0d5747552a94209491407) - `assistant-ui agent` installs the assistant-ui skills from assistant-ui/skills@a448c3f ([@Yonom](https://github.com/Yonom))

## 0.0.140

### Patch Changes

- [#11418](https://github.com/assistant-ui/assistant-ui/pull/11418) [`525c0b8`](https://github.com/assistant-ui/assistant-ui/commit/525c0b8eff1734c1751379dd5c0efd34022b64af) - `assistant-ui cloud setup` writes a value to `.env.local` only when dotenv reads it back unchanged, and stops with an error when the setup response carries any other API key, workspace ID or origin ([@Yonom](https://github.com/Yonom))

- [#11418](https://github.com/assistant-ui/assistant-ui/pull/11418) [`525c0b8`](https://github.com/assistant-ui/assistant-ui/commit/525c0b8eff1734c1751379dd5c0efd34022b64af) - `assistant-ui cloud` removes terminal control characters from the text Assistant Cloud sends before printing it (command output, links, organization and project names, the sign-in code and account, and the server's messages for refused commands and setup), so an escape sequence in a project name can no longer write the clipboard or rewrite the terminal. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`525c0b8`](https://github.com/assistant-ui/assistant-ui/commit/525c0b8eff1734c1751379dd5c0efd34022b64af), [`525c0b8`](https://github.com/assistant-ui/assistant-ui/commit/525c0b8eff1734c1751379dd5c0efd34022b64af)]:
  - @assistant-ui/agent-launcher@0.1.19
  - setup-agent@0.2.6

## 0.0.139

### Patch Changes

- [#11349](https://github.com/assistant-ui/assistant-ui/pull/11349) [`4ba4eed`](https://github.com/assistant-ui/assistant-ui/commit/4ba4eedbe460a4d49a3c9476942e0f6163e5b009) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#11322](https://github.com/assistant-ui/assistant-ui/pull/11322) [`5a103d8`](https://github.com/assistant-ui/assistant-ui/commit/5a103d80eb09a8c84c8fc9895d1c78aad1b8faf5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.138

### Patch Changes

- [#10855](https://github.com/assistant-ui/assistant-ui/pull/10855) [`8fbdf3e`](https://github.com/assistant-ui/assistant-ui/commit/8fbdf3e3e22acf7679a09acaccfd955d18aa495f) - `assistant-ui create` refuses a destination that is a symbolic link, and while it writes the project and when it cleans up after a failure it checks that the destination is still the directory it started with. If that directory was replaced, nothing more is written to or removed from it. ([@Yonom](https://github.com/Yonom))

- [#11142](https://github.com/assistant-ui/assistant-ui/pull/11142) [`da5177e`](https://github.com/assistant-ui/assistant-ui/commit/da5177ec11be9080ffe259071ebceab4420c7b51) - `assistant-ui create` rejects a project name with surrounding whitespace at the prompt, and reports an existing destination it cannot read as `Cannot access <dir>` instead of throwing. ([@0xArx](https://github.com/0xArx))

- [#11133](https://github.com/assistant-ui/assistant-ui/pull/11133) [`f7a165f`](https://github.com/assistant-ui/assistant-ui/commit/f7a165f12caa241c00035c7280c17ccf8e84920d) - The `create` command is split into metadata, selection, project directory, scaffold, action and output modules with the same flags and output. ([@okisdev](https://github.com/okisdev))

- [#11119](https://github.com/assistant-ui/assistant-ui/pull/11119) [`dbe140d`](https://github.com/assistant-ui/assistant-ui/commit/dbe140d3a7a2b055375450773acba8135f3b4ed2) - The cloud command validates backend URLs with the shared cloud URL check, and `doctor` and `update` share one package name predicate. ([@okisdev](https://github.com/okisdev))

- [#10900](https://github.com/assistant-ui/assistant-ui/pull/10900) [`841473e`](https://github.com/assistant-ui/assistant-ui/commit/841473edc848c271f5233ce4e497ae0671cb281a) - the agent skill the CLI installs now comes from the skills commit whose cloud skill lists `threads.messages.delete` and `threads.claim` and says that `threads.messages.list` pages with `limit` and `after` ([@Yonom](https://github.com/Yonom))

- [#11237](https://github.com/assistant-ui/assistant-ui/pull/11237) [`d337867`](https://github.com/assistant-ui/assistant-ui/commit/d3378677fdbb88b735a4f837a16ad204d07b6155) - chore: export `SKILLS_CLI_PACKAGE` from the skills module so the tests read the `skills` and `shadcn` pins from their source ([@Yonom](https://github.com/Yonom))

- [#11173](https://github.com/assistant-ui/assistant-ui/pull/11173) [`db67e16`](https://github.com/assistant-ui/assistant-ui/commit/db67e168278bf99e03048f25a1643706c5aba018) - The cloud-harness template's thread, markdown text and tool fallback stop their entrance, pulse and spin animations under `prefers-reduced-motion`. ([@Rakeshvanam6868](https://github.com/Rakeshvanam6868))

- [#11121](https://github.com/assistant-ui/assistant-ui/pull/11121) [`86bd8a3`](https://github.com/assistant-ui/assistant-ui/commit/86bd8a330c7a96801f8001bf3b4eba6b4e0f8f76) - include the shared attachment component in the cloud harness starter. ([@okisdev](https://github.com/okisdev))

- [#11092](https://github.com/assistant-ui/assistant-ui/pull/11092) [`e4bf52f`](https://github.com/assistant-ui/assistant-ui/commit/e4bf52f2fca93fd92ee4c1790908129f228d18d0) - Add `threads.messages.listPages` to page through a thread's messages. Message persistence and Assistant Cloud branch copies page with the same loop, `listThreadMessagePages`. `assistant-ui agent` installs the agent skills that document it. ([@okisdev](https://github.com/okisdev))

- [#10827](https://github.com/assistant-ui/assistant-ui/pull/10827) [`d95a63e`](https://github.com/assistant-ui/assistant-ui/commit/d95a63e7d1b1dfec28ab5ce7d85563d7a57c122e) - `assistant-ui cloud login --setup-url` and `assistant-ui cloud setup --setup-url` now accept only the official setup server or one on this machine, so a look-alike server can't receive the device sign-in link. ([@Yonom](https://github.com/Yonom))

- [#10833](https://github.com/assistant-ui/assistant-ui/pull/10833) [`5b7dc71`](https://github.com/assistant-ui/assistant-ui/commit/5b7dc71ed3be43cb72736365f9562e071dc6e638) - `assistant-ui codemod` and `assistant-ui upgrade` keep each file's line endings. On Windows a file with LF line endings came back with CRLF on every line after a codemod changed it, and on Linux and macOS a CRLF file came back with LF. ([@harshdazz](https://github.com/harshdazz))

- [#11053](https://github.com/assistant-ui/assistant-ui/pull/11053) [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#10830](https://github.com/assistant-ui/assistant-ui/pull/10830) [`880d81b`](https://github.com/assistant-ui/assistant-ui/commit/880d81b7a60aa8403e9644d2334ca7a1ae7f6b86) - Increase the download timeout for `create` and `agent` from 30 seconds to 120 seconds so downloads can finish on slow connections. Set `ASSISTANT_UI_DOWNLOAD_TIMEOUT_MS` to override the timeout in milliseconds. Both commands show this setting when a download times out. ([@0xArx](https://github.com/0xArx))

- [#11199](https://github.com/assistant-ui/assistant-ui/pull/11199) [`8d723de`](https://github.com/assistant-ui/assistant-ui/commit/8d723defa469d079d663c59bff58bb5d703b8f82) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#11009](https://github.com/assistant-ui/assistant-ui/pull/11009) [`6023113`](https://github.com/assistant-ui/assistant-ui/commit/602311321737b89149c18a788b4edabfb82de178) - chore: update dependencies ([@rupic-app](https://github.com/apps/rupic-app))

- [#11028](https://github.com/assistant-ui/assistant-ui/pull/11028) [`33873da`](https://github.com/assistant-ui/assistant-ui/commit/33873dae5df9a5fd3a53aa5199c70f8779044c19) - chore: update dependencies ([@rupic-app](https://github.com/apps/rupic-app))

- [#11122](https://github.com/assistant-ui/assistant-ui/pull/11122) [`ebf65e5`](https://github.com/assistant-ui/assistant-ui/commit/ebf65e5fd1c87ba7696d3a5583028a1815610237) - The CLI and the setup app share setup-agent's checkout client, catalog parsing, endpoint defaults, setup prompt, agent name registry, browser command and path containment helpers through an internal entry. ([@okisdev](https://github.com/okisdev))

- [#10992](https://github.com/assistant-ui/assistant-ui/pull/10992) [`f4a873e`](https://github.com/assistant-ui/assistant-ui/commit/f4a873e131008e4b8919d3a2148022c2528fb7fe) - `assistant-ui setup` now tells the coding agent to write out each setup command in full and not keep it in a shell variable, which zsh (the default shell on macOS) keeps as one word, so the call fails ([@Yonom](https://github.com/Yonom))

- [#10817](https://github.com/assistant-ui/assistant-ui/pull/10817) [`1503639`](https://github.com/assistant-ui/assistant-ui/commit/1503639fd82dcdf12a1aa49134201e725e1c2557) - A setup link now holds one setup: a later `checkout/create` is refused with `already-created`, so another link holder can't replace a setup's products, guides or instructions, and a product added from the browser keeps its guide only when it comes from the setup's own guide origin. `wait start` returns at once for a finished or cancelled setup, printing `{"ok":false,"status":"done"}` or `{"ok":false,"status":"cancelled"}`, and the stream (`npx setup-agent <url> stream` and `assistant-ui setup`) stops once the setup closes. ([@Yonom](https://github.com/Yonom))

- [#10818](https://github.com/assistant-ui/assistant-ui/pull/10818) [`022d8f8`](https://github.com/assistant-ui/assistant-ui/commit/022d8f8972233d676ad1dd18a780b5a9c512b42b) - `npx setup-agent <url>` now talks only to the official setup server or one on this machine (`runSetupCommand` takes `servers` for a CLI that embeds setup), and `--setup-app-url` opens only the official setup page or one on this machine. `assistant-ui setup` refuses any other setup server or page before it creates a setup. A coding agent the CLI starts runs from its absolute path, skipping `PATH` entries a project could plant a binary in. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96), [`6023113`](https://github.com/assistant-ui/assistant-ui/commit/602311321737b89149c18a788b4edabfb82de178), [`8e63aaa`](https://github.com/assistant-ui/assistant-ui/commit/8e63aaa8a8fe5b1b55eb0b51f0a37aea2501696a), [`ebf65e5`](https://github.com/assistant-ui/assistant-ui/commit/ebf65e5fd1c87ba7696d3a5583028a1815610237), [`a38343b`](https://github.com/assistant-ui/assistant-ui/commit/a38343bda9025420a83a157d41b30bdd33820f7b), [`b167bed`](https://github.com/assistant-ui/assistant-ui/commit/b167bed994c014558225d81e7424a31f5c7a8191), [`1503639`](https://github.com/assistant-ui/assistant-ui/commit/1503639fd82dcdf12a1aa49134201e725e1c2557), [`022d8f8`](https://github.com/assistant-ui/assistant-ui/commit/022d8f8972233d676ad1dd18a780b5a9c512b42b)]:
  - setup-agent@0.2.4
  - @assistant-ui/agent-launcher@0.1.18

## 0.0.137

### Patch Changes

- [#10796](https://github.com/assistant-ui/assistant-ui/pull/10796) [`fc4dc13`](https://github.com/assistant-ui/assistant-ui/commit/fc4dc133395450405052b06d92adb53139041177) - When `init` or `create` runs without a terminal and no coding agent is detected (an agent the CLI does not recognize, CI, or a script), it now prints the note recommending `npx assistant-ui@latest setup` before it starts instead of after it finishes, and ends with a one-line pointer to it. Inside a setup session for the folder it acts on, or with `--force`, the note is left out. ([@Yonom](https://github.com/Yonom))

- [#10800](https://github.com/assistant-ui/assistant-ui/pull/10800) [`9862b16`](https://github.com/assistant-ui/assistant-ui/commit/9862b16800b6f94812fbdfc6a51be087b517ea14) - `init` no longer tells you to skip shadcn's note about wrapping the layout in `TooltipProvider` right after passing that note along. It now says the note applies only if you use shadcn's `Tooltip` directly, since assistant-ui components render their own provider. ([@Yonom](https://github.com/Yonom))

- [#10797](https://github.com/assistant-ui/assistant-ui/pull/10797) [`a926a19`](https://github.com/assistant-ui/assistant-ui/commit/a926a19a80d1220925b36628f1a62614a7c767f9) - `setup` run by a coding agent now opens with what it is, which way to go (give the user the setup page link, or rerun with `--unattended` when nobody will answer), and how to stop it (`setup <url> cancel`). `--unattended` has the agent decide each choice and finish on its own. Over SSH without a forwarded display, in CI, or on a Linux or BSD machine with no display, setup opens no browser unless `BROWSER` or `SETUP_AGENT_BROWSER` names one. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`4a0d2a5`](https://github.com/assistant-ui/assistant-ui/commit/4a0d2a5b9f04c8fb7ff9cd224827a958096b52dc), [`f91eb36`](https://github.com/assistant-ui/assistant-ui/commit/f91eb36ee688059c9eed90cc85b223f7bb035c11), [`a926a19`](https://github.com/assistant-ui/assistant-ui/commit/a926a19a80d1220925b36628f1a62614a7c767f9)]:
  - setup-agent@0.2.3

## 0.0.136

### Patch Changes

- [#10691](https://github.com/assistant-ui/assistant-ui/pull/10691) [`076de9e`](https://github.com/assistant-ui/assistant-ui/commit/076de9eaf1b5f0f1fb6fb359c5e5d68770cae65c) - Upgrade `aui-auth` to 0.2.3 for `assistant-ui cloud` sign-in. The CLI keeps its credentials file and device login, now names the login with the machine's host name on the accounts Sessions page, and reads organizations from the accounts organization API itself, since aui-auth no longer ships that client. ([@Yonom](https://github.com/Yonom))

- [#10579](https://github.com/assistant-ui/assistant-ui/pull/10579) [`688fd30`](https://github.com/assistant-ui/assistant-ui/commit/688fd30d87309876105bd2ac6eafd18aa8f9f4fe) - Run a fixed shadcn version (`shadcn@4.23.0`) and `skills@1.7.4` instead of the latest release, so a new upstream release cannot change what `create`, `init`, `add` and the skills install do. `--preset` URLs must now use https (http only on localhost, 127.x and [::1]) and carry no credentials; the CLI checks this before it scaffolds anything. ([@Yonom](https://github.com/Yonom))

- [#10580](https://github.com/assistant-ui/assistant-ui/pull/10580) [`bf9b1e2`](https://github.com/assistant-ui/assistant-ui/commit/bf9b1e21049863a7ec28ee0ccd5bed7918991871) - the cloud-harness starter's chat route refuses cross-site requests ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`a0af48b`](https://github.com/assistant-ui/assistant-ui/commit/a0af48b44d85ce31dcad66e1a65d44767e1553a5)]:
  - setup-agent@0.2.1

## 0.0.135

### Patch Changes

- Updated dependencies [[`4254c59`](https://github.com/assistant-ui/assistant-ui/commit/4254c59e520629b51f4278b9e93315fab40a30da)]:
  - setup-agent@0.2.0

## 0.0.134

### Patch Changes

- [#10506](https://github.com/assistant-ui/assistant-ui/pull/10506) [`637f1e1`](https://github.com/assistant-ui/assistant-ui/commit/637f1e1a1b803047edc9a664ddc871b54596b0e8) - fix(cli): scope the agent gate's setup session to the folder a command acts on (`--cwd` and the project directory), key it per project, end it when setup exits or two hours after it starts, and tell the agent to pass `--force` when setup cannot record it ([@Yonom](https://github.com/Yonom))

- [#10329](https://github.com/assistant-ui/assistant-ui/pull/10329) [`ec8321b`](https://github.com/assistant-ui/assistant-ui/commit/ec8321b0f16aa40d03ee51195bace46e43075a27) - Publish `@assistant-ui/vscode` to npm. It runs assistant-ui in a VS Code extension webview: `vscodeFetch` tunnels `fetch` to route handlers in the extension host, and the package also opens links in the browser, stores threads in a Memento, writes the webview HTML with a nonce-based Content Security Policy, and maps the components' theme tokens to VS Code's. `assistant-ui create -t vscode` scaffolds an extension that uses it. ([@bnb](https://github.com/bnb))

## 0.0.133

### Patch Changes

- [#10490](https://github.com/assistant-ui/assistant-ui/pull/10490) [`9e537e3`](https://github.com/assistant-ui/assistant-ui/commit/9e537e3c54014fb17d38adc84edd78b9a91376d0) - `init`, `create` and `add` now stop when a coding agent runs them outside a setup session, and point it to `npx assistant-ui@latest setup` with exit code 2. `setup` marks its session for the folder it runs in, so the `init`, `create` and `add` steps it gives the agent still run. Pass `--force` or set `ASSISTANT_UI_ALLOW_AGENT=1` to run them under an agent anyway. People in a terminal and CI without agent markers see no change. Run by an agent, `--help` now ends with the pointer to `setup`, and `init` and `create` print it after they finish instead of before, so it survives `| tail`. ([@Yonom](https://github.com/Yonom))

- [#10455](https://github.com/assistant-ui/assistant-ui/pull/10455) [`acbfff1`](https://github.com/assistant-ui/assistant-ui/commit/acbfff1d70caf9a64d5b776df7fd4867371cfb2a) - `cloud setup` accepts a plain HTTP `--backend-url` on any 127.0.0.0/8 address, the same local addresses `--api-url` accepts. ([@Kinfe123](https://github.com/Kinfe123))

- [#10489](https://github.com/assistant-ui/assistant-ui/pull/10489) [`d7bac9e`](https://github.com/assistant-ui/assistant-ui/commit/d7bac9e32c9195dd5a414524fb684b450f90faa7) - `setup` now suggests the prompt "install and set up assistant-ui", the agent hint says to run `npx -y --prefer-online assistant-ui@latest setup` when `setup` is unknown, and the framework help links to the manual installation guide. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`d7bac9e`](https://github.com/assistant-ui/assistant-ui/commit/d7bac9e32c9195dd5a414524fb684b450f90faa7)]:
  - setup-agent@0.1.1

## 0.0.132

### Patch Changes

- [#10492](https://github.com/assistant-ui/assistant-ui/pull/10492) [`7442ba1`](https://github.com/assistant-ui/assistant-ui/commit/7442ba18351d111572d8565093d9e6caaae292fa) - `assistant-ui setup` now runs the setup's stream itself, so agents run one long-running command in the background instead of a separate `npx setup-agent … stream`. It opens the browser only when the setup needs the user (a question, the plan, the finish), opens it again for the next question if the user closed it, and never opens two tabs within 30 seconds; the agent can then ask in its own chat and answer with `npx assistant-ui@latest setup <url> answer …`. The other setup commands run as `npx assistant-ui@latest setup <url> <command>`. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`7442ba1`](https://github.com/assistant-ui/assistant-ui/commit/7442ba18351d111572d8565093d9e6caaae292fa)]:
  - setup-agent@0.1.0

## 0.0.131

### Patch Changes

- [#10485](https://github.com/assistant-ui/assistant-ui/pull/10485) [`6a4111e`](https://github.com/assistant-ui/assistant-ui/commit/6a4111e7ab558d6dbed3db3a18511b2275934caa) - `assistant-ui setup` now opens the setup at setup.assistant-ui.com and connects the agent through checkout.assistant-ui.com. The hidden `--setup-app-url` flag (`ASSISTANT_UI_SETUP_APP_URL`) points the browser at another setup app. The prompt the terminal flow hands to an agent is now `set up assistant-ui`. Setup links from earlier versions stop working once the domains move. ([@Yonom](https://github.com/Yonom))

## 0.0.130

### Patch Changes

- [#10477](https://github.com/assistant-ui/assistant-ui/pull/10477) [`316fb06`](https://github.com/assistant-ui/assistant-ui/commit/316fb0626ff487fbebc00e84f997dd7982c5240b) - Add `assistant-ui setup`. Run by a coding agent, it starts a guided setup, opens it in the user's browser, and prints the steps the agent follows. Run in a terminal, it asks which coding agent you use and starts it with the setup prompt, or copies the prompt for an agent it cannot start. Help for the CLI, `create` and `init` now opens with a pointer to `setup` when an agent reads it, and `create` and `init` print the same line before they run under an agent. ([@Yonom](https://github.com/Yonom))

- [#10473](https://github.com/assistant-ui/assistant-ui/pull/10473) [`7db1f74`](https://github.com/assistant-ui/assistant-ui/commit/7db1f744a09e6279c1624bb6a0d93b9e4912ae58) - fix(cli): `init` in a fresh Next.js app now renders `<Assistant />` on an untouched starter `app/page.tsx` (or prints where to render it), keeps the project's font when shadcn writes a self-referencing `--font-sans`, explains the `cn` dependency in `lib/utils.ts`, and says that no `TooltipProvider` is needed ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`316fb06`](https://github.com/assistant-ui/assistant-ui/commit/316fb0626ff487fbebc00e84f997dd7982c5240b)]:
  - setup-agent@0.0.9

## 0.0.129

### Patch Changes

- [#10443](https://github.com/assistant-ui/assistant-ui/pull/10443) [`43fb4c8`](https://github.com/assistant-ui/assistant-ui/commit/43fb4c829f8a0be3a10a6661b8cd8fa29b99a682) - fix(cli): `create` projects now pass `npm run lint` out of the box. Templates ship an `.oxfmtrc.json`, and `create` runs the project's `format:fix` script after components are added. ([@Yonom](https://github.com/Yonom))

## 0.0.128

### Patch Changes

- [#10383](https://github.com/assistant-ui/assistant-ui/pull/10383) [`5d8b8c5`](https://github.com/assistant-ui/assistant-ui/commit/5d8b8c54f1900117af05d98ee4023759f6b98c9c) - accept any 127.0.0.0/8 address for plain HTTP cloud, accounts and setup URLs during development ([@lhy-dcf](https://github.com/lhy-dcf))

## 0.0.127

### Patch Changes

- [#10145](https://github.com/assistant-ui/assistant-ui/pull/10145) [`d83eada`](https://github.com/assistant-ui/assistant-ui/commit/d83eada338d396a8968fb37b51680260570ea4d9) - the agent skill the CLI installs now comes from the skills commit that describes WebMCP through the testing flag, since the origin trial covers Chrome 149 to 156 only ([@okisdev](https://github.com/okisdev))

- [#10148](https://github.com/assistant-ui/assistant-ui/pull/10148) [`8a280e0`](https://github.com/assistant-ui/assistant-ui/commit/8a280e0af3191950f84fe283cdc17303a54a66c7) - feat(cli): `assistant-ui cloud` remote commands use the org and project from `.assistant-ui/cloud.json` when no `--org` or `--project` is given, print (and in a terminal, open) dashboard links the server hands back, and `cloud help <login|logout|setup>` lists their flags ([@Yonom](https://github.com/Yonom))

- [#10149](https://github.com/assistant-ui/assistant-ui/pull/10149) [`6838833`](https://github.com/assistant-ui/assistant-ui/commit/683883388a7a4c6d084a40948e10c376560abcbe) - feat(cli): `assistant-ui cloud setup` creates organizations and projects through Assistant Cloud's `orgs create` and `projects create` commands, so they get the same checks and audit records as the dashboard ([@Yonom](https://github.com/Yonom))

- [#10063](https://github.com/assistant-ui/assistant-ui/pull/10063) [`297b607`](https://github.com/assistant-ui/assistant-ui/commit/297b6077eacb2ccebb37386dc1f9d9e2a61cc8ca) - fix: refuse symbolic links and project paths that resolve outside the project when writing configuration. ([@okisdev](https://github.com/okisdev))

- [#10128](https://github.com/assistant-ui/assistant-ui/pull/10128) [`8e4a469`](https://github.com/assistant-ui/assistant-ui/commit/8e4a46935e30207121b192885fcdaef31c437b41) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.126

### Patch Changes

- [#9869](https://github.com/assistant-ui/assistant-ui/pull/9869) [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.125

### Patch Changes

- [#9840](https://github.com/assistant-ui/assistant-ui/pull/9840) [`49a0d2b`](https://github.com/assistant-ui/assistant-ui/commit/49a0d2b48f6c73537c8de51d0f49748a14a4db98) - fix: preserve disabled message branch and hover filters when upgrading to AuiIf ([@Kinfe123](https://github.com/Kinfe123))

- [#9785](https://github.com/assistant-ui/assistant-ui/pull/9785) [`51e7052`](https://github.com/assistant-ui/assistant-ui/commit/51e7052f132b19b30f537effb1cd47f524cd33d7) - feat(cli): report `tw-shimmer`, `safe-content-frame`, `tailwindcss` and the provider SDKs installed adapters peer on in `assistant-ui info` ([@bnb](https://github.com/bnb))

- [#9801](https://github.com/assistant-ui/assistant-ui/pull/9801) [`4b5d044`](https://github.com/assistant-ui/assistant-ui/commit/4b5d044517e53d7fb440ae9b43e03d997f10894a) - feat: run every `assistant-ui cloud` subcommand other than `login`, `logout` and `setup` on Assistant Cloud. The CLI sends the command line with the saved login to the cloud management server and prints its answer, so `cloud help`, `cloud whoami` and `cloud projects list` come from the server and new commands need no CLI release. ([@Yonom](https://github.com/Yonom))

## 0.0.124

### Patch Changes

- [#9591](https://github.com/assistant-ui/assistant-ui/pull/9591) [`bd0b31b`](https://github.com/assistant-ui/assistant-ui/commit/bd0b31b1047e65056a4a72c158a5ae138c3e1933) - fix: preserve local bindings and type imports when migrating legacy AI SDK imports ([@Kinfe123](https://github.com/Kinfe123))

- [#9596](https://github.com/assistant-ui/assistant-ui/pull/9596) [`87f7c36`](https://github.com/assistant-ui/assistant-ui/commit/87f7c36ada5bd7509dfce26ef92776a7a4dc1e83) - fix: preserve unrelated strings such as `constructor` and `toString` when migrating event names during upgrades. ([@Kinfe123](https://github.com/Kinfe123))

- [#9623](https://github.com/assistant-ui/assistant-ui/pull/9623) [`a08acc9`](https://github.com/assistant-ui/assistant-ui/commit/a08acc987406753b80ceca081319ea9d0fa36f6b) - fix(cli): preserve import aliases and type kinds during the v0.8 UI package split ([@okisdev](https://github.com/okisdev))

- [#9589](https://github.com/assistant-ui/assistant-ui/pull/9589) [`616663b`](https://github.com/assistant-ui/assistant-ui/commit/616663baa568388c6a5af02395e8e4fbbc37c6c1) - fix: fail upgrades when a required dependency installation fails ([@Kinfe123](https://github.com/Kinfe123))

- [#9722](https://github.com/assistant-ui/assistant-ui/pull/9722) [`c6c1199`](https://github.com/assistant-ui/assistant-ui/commit/c6c11991cf4811d72eee7f337e72d8b028c05f5d) - fix: preserve runtime import bindings when migrating conditional primitives to AuiIf ([@Kinfe123](https://github.com/Kinfe123))

- [#9725](https://github.com/assistant-ui/assistant-ui/pull/9725) [`471b88d`](https://github.com/assistant-ui/assistant-ui/commit/471b88d0d3d003485bcc09a9cd0ff8a1133f425b) - fix: preserve unrelated bindings when migrating ContentPart imports and MessagePrimitive.Content ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.123

### Patch Changes

- [#9274](https://github.com/assistant-ui/assistant-ui/pull/9274) [`36691cc`](https://github.com/assistant-ui/assistant-ui/commit/36691cc0f089368d1145acdb5e3a086e5290f83d) - the agent skill the CLI installs now comes from the skills commit that teaches `@assistant-ui/generative-ui` and the `_type`, `_key` and `_action` keys `present` models write ([@okisdev](https://github.com/okisdev))

## 0.0.122

### Patch Changes

- [#9132](https://github.com/assistant-ui/assistant-ui/pull/9132) [`97b053b`](https://github.com/assistant-ui/assistant-ui/commit/97b053b93c025e48c2e2458b83cd7a870cd95592) - fix(cli): write only the assistant-ui server into Cursor, Windsurf and Claude Desktop MCP configs ([@okisdev](https://github.com/okisdev))

- [#8896](https://github.com/assistant-ui/assistant-ui/pull/8896) [`bddc100`](https://github.com/assistant-ui/assistant-ui/commit/bddc1003a0a67440142119672fd93204ed41f1e7) - give the CLI's download, package manager, and file discovery helpers one home each ([@okisdev](https://github.com/okisdev))

- [#7255](https://github.com/assistant-ui/assistant-ui/pull/7255) [`025505a`](https://github.com/assistant-ui/assistant-ui/commit/025505a948664137e47a5e6a753ddb8911c14e53) - fix(cli): accept comments and trailing commas in VS Code and Zed MCP configuration while preserving unrelated settings. ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.121

### Patch Changes

- [#8758](https://github.com/assistant-ui/assistant-ui/pull/8758) [`cae68a4`](https://github.com/assistant-ui/assistant-ui/commit/cae68a45bf24b528151d182e657979053910bec5) - the agent skill the CLI installs now comes from the skills commit that routes cloud persistence to the `cloud` option of `useChatRuntime` instead of the removed cloud-ai-sdk hooks ([@okisdev](https://github.com/okisdev))

- [#8754](https://github.com/assistant-ui/assistant-ui/pull/8754) [`880d66a`](https://github.com/assistant-ui/assistant-ui/commit/880d66af8cdb171cd5eee1b1159e35df5b0d9919) - add browser sign-in and cloud setup commands that provision a shared multiplayer chat with hackathon access-code support. ([@Yonom](https://github.com/Yonom))

- [#8759](https://github.com/assistant-ui/assistant-ui/pull/8759) [`a73237b`](https://github.com/assistant-ui/assistant-ui/commit/a73237b277793c9b9e56cd638357fc57005c07e1) - add --setup-url to cloud login and setup so an active setup wizard can show device authorization while the CLI polls Accounts and keeps its credentials locally. ([@Yonom](https://github.com/Yonom))

## 0.0.120

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9)]:
  - @assistant-ui/agent-launcher@0.1.17

## 0.0.119

### Patch Changes

- [#8406](https://github.com/assistant-ui/assistant-ui/pull/8406) [`cec9fd4`](https://github.com/assistant-ui/assistant-ui/commit/cec9fd4bf1d17aeff969f5ff57e4c5b34ea3ea61) - fix: `assistant-ui agent` installs the skills commit whose cloud skill no longer shows `files.pdfToImages` ([@okisdev](https://github.com/okisdev))

- [#8082](https://github.com/assistant-ui/assistant-ui/pull/8082) [`3104efa`](https://github.com/assistant-ui/assistant-ui/commit/3104efa20a6659919fb230b8b5d4e6ecf0ed7c63) - fix: honor user={false}, assistant={false} and system={false} on MessagePrimitive.If, and migrate them to the matching AuiIf inequality ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.0.118

### Patch Changes

- [#8090](https://github.com/assistant-ui/assistant-ui/pull/8090) [`2de8c2f`](https://github.com/assistant-ui/assistant-ui/commit/2de8c2f7679cf2902feafe5e29de591ab470c9af) - fix: preserve unrelated bindings when migrating client accessors ([@Kinfe123](https://github.com/Kinfe123))

- [#7800](https://github.com/assistant-ui/assistant-ui/pull/7800) [`412bdb7`](https://github.com/assistant-ui/assistant-ui/commit/412bdb76b17cb2682b16a73f531176128c09de9e) - fix: keep forced child exits active until the process closes ([@Kinfe123](https://github.com/Kinfe123))

- [#7761](https://github.com/assistant-ui/assistant-ui/pull/7761) [`687895a`](https://github.com/assistant-ui/assistant-ui/commit/687895abc7bbcce0ca8a7b8cfa5ad6f0466fce00) - feat: `assistant-ui agent` now opens Claude Code with the maintained skills from `assistant-ui/skills`, fetched at a pinned commit into the user cache, instead of a plugin bundled in the package. the bundled copy had drifted from the AI SDK it teaches ([#7486](https://github.com/assistant-ui/assistant-ui/issues/7486)) and is removed from the package. ([@okisdev](https://github.com/okisdev))

- [#7492](https://github.com/assistant-ui/assistant-ui/pull/7492) [`de54fb0`](https://github.com/assistant-ui/assistant-ui/commit/de54fb00e391b4d062248dbe62aa0f16926968a6) - fix: make the assistant-ui agent skill scaffold a working AI SDK 7 chat route, matching the files the ai-sdk-quick-start registry preset installs ([@rupic-app](https://github.com/apps/rupic-app))

- [#7919](https://github.com/assistant-ui/assistant-ui/pull/7919) [`76e0656`](https://github.com/assistant-ui/assistant-ui/commit/76e0656bf21a5e11b958bdd6f0d67e6edfee6444) - fix(cli): make the create project-name default reachable ([@Kinfe123](https://github.com/Kinfe123))

- [#7744](https://github.com/assistant-ui/assistant-ui/pull/7744) [`57f96f9`](https://github.com/assistant-ui/assistant-ui/commit/57f96f970088f93a93e3aaf4a2eaaaeffb7746af) - fix: stop the assistant-ui agent skill from listing `@assistant-ui/ui`, which is private, and `@assistant-ui/styles`, which is deprecated ([@okisdev](https://github.com/okisdev))

- [#7922](https://github.com/assistant-ui/assistant-ui/pull/7922) [`609bf8d`](https://github.com/assistant-ui/assistant-ui/commit/609bf8d4a30abfb544a5472e9c74fc5f2ff661bf) - fix(cli): stop upgrade from silently skipping installs on non-interactive stdin ([@Kinfe123](https://github.com/Kinfe123))
  
  `assistant-ui upgrade` reached its dependency prompts, printed them, and then stopped without installing — exiting 0 and never printing `Upgrade complete!` — whenever stdin was not interactive (CI, an agent harness, `< /dev/null`). Every prompt now settles.
  
  Note the resulting non-interactive behaviour: at EOF (or Ctrl+D) a prompt takes its own default, so `upgrade` installs the packages its codemods just rewrote imports onto, rather than leaving the project referencing packages it never installed. Cancelling a prompt with Ctrl+C declines instead, so nothing is installed. Piping a single answer (`echo n | assistant-ui upgrade`) still works and is still honoured, including without a trailing newline.

- [#8109](https://github.com/assistant-ui/assistant-ui/pull/8109) [`9c2a9ec`](https://github.com/assistant-ui/assistant-ui/commit/9c2a9ec03403c3081549d15fa21469904c8926e6) - fix: fail codemod commands when jscodeshift reports transformation errors ([@Kinfe123](https://github.com/Kinfe123))

- [#8108](https://github.com/assistant-ui/assistant-ui/pull/8108) [`e859b3a`](https://github.com/assistant-ui/assistant-ui/commit/e859b3ac649902e73bfe1fe06940aa7794f8fb51) - fix: process explicit source files passed to the codemod command ([@Kinfe123](https://github.com/Kinfe123))

- [#8089](https://github.com/assistant-ui/assistant-ui/pull/8089) [`6d8011d`](https://github.com/assistant-ui/assistant-ui/commit/6d8011d87473b16f24ad7aa21721de4dbbcc87b6) - fix: skip dependency installation during dry upgrades ([@Kinfe123](https://github.com/Kinfe123))

- [#8090](https://github.com/assistant-ui/assistant-ui/pull/8090) [`2de8c2f`](https://github.com/assistant-ui/assistant-ui/commit/2de8c2f7679cf2902feafe5e29de591ab470c9af) - fix: preserve unrelated imports and references during the hook migration ([@Kinfe123](https://github.com/Kinfe123))

- [#7714](https://github.com/assistant-ui/assistant-ui/pull/7714) [`359f73c`](https://github.com/assistant-ui/assistant-ui/commit/359f73ce8d4d550d51ce865c12baef900d11d213) - fix: prevent timed-out template downloads from writing into the project ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.117

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7075](https://github.com/assistant-ui/assistant-ui/pull/7075) [`b240715`](https://github.com/assistant-ui/assistant-ui/commit/b24071515c0abc8c903a073dbbdd347d9a1bb2d7) - fix: create the project under `--cwd` when `assistant-ui init` runs without a project name, instead of under the caller's directory ([@Kinfe123](https://github.com/Kinfe123))

- [#7338](https://github.com/assistant-ui/assistant-ui/pull/7338) [`11969a2`](https://github.com/assistant-ui/assistant-ui/commit/11969a219201f49eb42a76d05e9f3cc787c5f025) - docs: teach `AuiConfig` and the provider `config` prop instead of the deprecated `useAui({...})` overload in docblocks and the agent skill ([@L4XB](https://github.com/L4XB))

- [#7271](https://github.com/assistant-ui/assistant-ui/pull/7271) [`d41cbf7`](https://github.com/assistant-ui/assistant-ui/commit/d41cbf7786c60398977174b254be1ee345605916) - fix: keep an existing empty project directory when `create` fails, removing only what the failed run wrote ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc)]:
  - @assistant-ui/agent-launcher@0.1.16

## 0.0.116

### Patch Changes

- [#7348](https://github.com/assistant-ui/assistant-ui/pull/7348) [`1a1865c`](https://github.com/assistant-ui/assistant-ui/commit/1a1865c530f389145def6dae3bfb9c608cace43c) - feat: install the native registry components in React Native projects, and scaffold `create --native` from the registry instead of copying local elements ([@okisdev](https://github.com/okisdev))

- [#7308](https://github.com/assistant-ui/assistant-ui/pull/7308) [`b8e5cf4`](https://github.com/assistant-ui/assistant-ui/commit/b8e5cf4a5ffd864b14e03b425cef4361889651f0) - chore: drop `@assistant-ui/cloud-ai-sdk` from the managed package list now that the package is deprecated ([@okisdev](https://github.com/okisdev))

- [#7254](https://github.com/assistant-ui/assistant-ui/pull/7254) [`9594178`](https://github.com/assistant-ui/assistant-ui/commit/959417838ec64de719eeb4de40776da0fdd092fe) - fix(cli): install the Zed MCP server in the macOS user settings file. ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.115

### Patch Changes

- [#6870](https://github.com/assistant-ui/assistant-ui/pull/6870) [`238d94a`](https://github.com/assistant-ui/assistant-ui/commit/238d94ab4366d342416ce164d0fc58d1a661a0f8) - fix: keep relative add directories anchored to the caller ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6900](https://github.com/assistant-ui/assistant-ui/pull/6900) [`eedcf16`](https://github.com/assistant-ui/assistant-ui/commit/eedcf16b5e0e36282137d588990e8c9c417ea240) - fix: quote the project directory in the `cd` instructions create prints ([@okisdev](https://github.com/okisdev))

- [#6899](https://github.com/assistant-ui/assistant-ui/pull/6899) [`1cd905f`](https://github.com/assistant-ui/assistant-ui/commit/1cd905fa5da0a9c2b196ead7c3fe8f31822d3722) - fix: keep the directory selected with `--cwd` when init delegates to create ([@okisdev](https://github.com/okisdev))

- [#6993](https://github.com/assistant-ui/assistant-ui/pull/6993) [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#6918](https://github.com/assistant-ui/assistant-ui/pull/6918) [`a08b330`](https://github.com/assistant-ui/assistant-ui/commit/a08b330a4d06921265f8e209e90b887e74386365) - fix: preserve operator precedence when the v0-12 codemod builds AuiIf conditions ([@okisdev](https://github.com/okisdev))

- [#6939](https://github.com/assistant-ui/assistant-ui/pull/6939) [`9af436c`](https://github.com/assistant-ui/assistant-ui/commit/9af436c16792cce10ea4eebd647ee9e88e126dc8) - fix: repair the type drift tsc --noEmit catches in the codemod and proxy sources ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5), [`f8be839`](https://github.com/assistant-ui/assistant-ui/commit/f8be83931548d673b7bd4c859d98cd0ab952d7bc)]:
  - @assistant-ui/agent-launcher@0.1.15

## 0.0.114

### Patch Changes

- [#6631](https://github.com/assistant-ui/assistant-ui/pull/6631) [`496e973`](https://github.com/assistant-ui/assistant-ui/commit/496e973f89534306eca0b1c133c721fc6ca7f292) - fix: publish workspace dependencies as caret ranges so they dedupe ([@okisdev](https://github.com/okisdev))

- [#6802](https://github.com/assistant-ui/assistant-ui/pull/6802) [`0a2a599`](https://github.com/assistant-ui/assistant-ui/commit/0a2a599c3b02cce6023321eaca343031720be9fb) - feat: scaffold `lib/utils` from the assistant-ui registry so new projects get `cn` ([@okisdev](https://github.com/okisdev))
  
  `create-assistant-ui` used to append shadcn's own `utils` item to the component install, which ships `twMerge(clsx(inputs))` and pulls in `clsx` plus `tailwind-merge`. it now requests `@assistant-ui/utils`, a new registry item that ships the same `lib/utils.ts` the monorepo uses (`export { cn } from "cn"`) and declares `cn` alone. templates and examples declare `cn` to match, so a scaffolded project starts on the merge engine shadcn ships rather than the pair it replaces.

- [#6525](https://github.com/assistant-ui/assistant-ui/pull/6525) [`418f922`](https://github.com/assistant-ui/assistant-ui/commit/418f922d5f4ed2a7a33c8c29715e9fa282a1fa73) - fix: fail the upgrade when a codemod exits nonzero ([@okisdev](https://github.com/okisdev))

- [#6499](https://github.com/assistant-ui/assistant-ui/pull/6499) [`7730e8c`](https://github.com/assistant-ui/assistant-ui/commit/7730e8cac04cc049dcc4bab3bcfa94e7fb89d33f) - feat: map scanned component imports onto the elements registry item names ([@okisdev](https://github.com/okisdev))

- [#6627](https://github.com/assistant-ui/assistant-ui/pull/6627) [`48e12ab`](https://github.com/assistant-ui/assistant-ui/commit/48e12ab0692f5f252c8ae57993fecb3520e2bae3) - fix: reconcile legacy component imports with the elements layout the registry installs, so created examples build ([@Kinfe123](https://github.com/Kinfe123))

- [#6492](https://github.com/assistant-ui/assistant-ui/pull/6492) [`ba0a97f`](https://github.com/assistant-ui/assistant-ui/commit/ba0a97f7d54fe0dfc9ea762355eb94538b619fa8) - feat: point the mcp command at the hosted assistant-ui mcp endpoint ([@okisdev](https://github.com/okisdev))

- [#6641](https://github.com/assistant-ui/assistant-ui/pull/6641) [`f9390cd`](https://github.com/assistant-ui/assistant-ui/commit/f9390cd330cba84b025b3db6a7366718ba0df22b) - fix: restrict component import reconciliation to module declarations ([@Kinfe123](https://github.com/Kinfe123))

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794)]:
  - @assistant-ui/agent-launcher@0.1.14

## 0.0.113

### Patch Changes

- [#6224](https://github.com/assistant-ui/assistant-ui/pull/6224) [`c70c911`](https://github.com/assistant-ui/assistant-ui/commit/c70c911d9537e6f3e87da44768e3363d65e6a19d) - chore: install `@assistant-ui/ai-sdk` instead of `@assistant-ui/react-ai-sdk` ([@okisdev](https://github.com/okisdev))
  
  the AI SDK and edge install helpers now add the framework-neutral package. an import of the previous name still installs that package, since the two are separate npm packages and the neutral one would not make the old import resolvable. `assistant-ui info` reports both names while users are split across them.

- [#6425](https://github.com/assistant-ui/assistant-ui/pull/6425) [`34a31cb`](https://github.com/assistant-ui/assistant-ui/commit/34a31cb82257ddd186d048d779b84946ba2ad423) - refactor: consolidate the package manager resolver and project file iteration ([@okisdev](https://github.com/okisdev))

- [#6452](https://github.com/assistant-ui/assistant-ui/pull/6452) [`71f76b1`](https://github.com/assistant-ui/assistant-ui/commit/71f76b17623923a6ac6eefa82b2762027c056ca0) - fix: preserve CLI termination signals and child cleanup ([@rupic-app](https://github.com/apps/rupic-app))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6219](https://github.com/assistant-ui/assistant-ui/pull/6219) [`b70a714`](https://github.com/assistant-ui/assistant-ui/commit/b70a714a5569710e2ea87c81bc1a652a5161d4f1) - fix: stop the v0-12 codemods from emitting mismatched JSX, dropping dynamic conditions, and renaming unrelated api bindings ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d)]:
  - @assistant-ui/agent-launcher@0.1.13

## 0.0.112

### Patch Changes

- Updated dependencies [[`2c4b33d`](https://github.com/assistant-ui/assistant-ui/commit/2c4b33d981f850600f5a1d0b39206e5e822f21a3)]:
  - @assistant-ui/agent-launcher@0.1.12

## 0.0.111

### Patch Changes

- [#5956](https://github.com/assistant-ui/assistant-ui/pull/5956) [`4a1e7b6`](https://github.com/assistant-ui/assistant-ui/commit/4a1e7b60fb9be53b21645ba52def3d240514c5a5) - fix: avoid installing the incompatible legacy React UI package during upgrades ([@Kinfe123](https://github.com/Kinfe123))

- [#5963](https://github.com/assistant-ui/assistant-ui/pull/5963) [`abea286`](https://github.com/assistant-ui/assistant-ui/commit/abea286d275c53588d9acf0f30648a0eef0b3980) - feat: register the with-openui example in `npx assistant-ui create` now that `@openuidev/react-headless` widened its `ai` peer to `^6 || ^7` ([@okisdev](https://github.com/okisdev))

- [#5929](https://github.com/assistant-ui/assistant-ui/pull/5929) [`0f6e9e9`](https://github.com/assistant-ui/assistant-ui/commit/0f6e9e9b56c648249781cef7689f4587209948d0) - chore: replace stale example model ids with gpt-5.6-luna ([@okisdev](https://github.com/okisdev))

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e)]:
  - @assistant-ui/agent-launcher@0.1.11

## 0.0.110

### Patch Changes

- [#5806](https://github.com/assistant-ui/assistant-ui/pull/5806) [`a0e30a3`](https://github.com/assistant-ui/assistant-ui/commit/a0e30a3350d21087a289703871b257a59532bf8f) - fix(cli): clarify malformed package.json errors from the info command ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.109

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8)]:
  - @assistant-ui/agent-launcher@0.1.10

## 0.0.108

### Patch Changes

- [#5272](https://github.com/assistant-ui/assistant-ui/pull/5272) [`edcd1b6`](https://github.com/assistant-ui/assistant-ui/commit/edcd1b6052d565d64cb10b37080df44c715b30bf) - fix: await asynchronous CLI command handlers ([@Kinfe123](https://github.com/Kinfe123))

- [#5275](https://github.com/assistant-ui/assistant-ui/pull/5275) [`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321) - feat: `v0-15/aui-accessor-calls-to-properties` codemod — rewrites nullary `aui.x()` accessor calls to `aui.x` property access as part of `npx assistant-ui upgrade`. ([@Yonom](https://github.com/Yonom))

## 0.0.107

### Patch Changes

- [#4993](https://github.com/assistant-ui/assistant-ui/pull/4993) [`6710b1b`](https://github.com/assistant-ui/assistant-ui/commit/6710b1b6227bd5e0dd0925845fe642ce811c8001) - fix: include the running CLI version in info output ([@Kinfe123](https://github.com/Kinfe123))

- [#4990](https://github.com/assistant-ui/assistant-ui/pull/4990) [`5b0b47e`](https://github.com/assistant-ui/assistant-ui/commit/5b0b47e3581a4565214c5aa36c5ced8abf024ebe) - fix: align undefined-style registry defaults with the base default and correct the shipped skill's registry commands ([@ephraimduncan](https://github.com/ephraimduncan))

- [#5021](https://github.com/assistant-ui/assistant-ui/pull/5021) [`00fea57`](https://github.com/assistant-ui/assistant-ui/commit/00fea578f66da78348bb5d0d4e0dd3853b226ec3) - fix: install registry components when scaffolding the voice and interactables examples ([@okisdev](https://github.com/okisdev))

- [#5013](https://github.com/assistant-ui/assistant-ui/pull/5013) [`fec32b1`](https://github.com/assistant-ui/assistant-ui/commit/fec32b116cf7ef3a162a3a62b5c6100a10c37642) - fix: sanitize tsconfig for every create scaffold and surface registry install failures ([@ephraimduncan](https://github.com/ephraimduncan))

- [#5042](https://github.com/assistant-ui/assistant-ui/pull/5042) [`7b13f03`](https://github.com/assistant-ui/assistant-ui/commit/7b13f0316fb2b36cd68580dd6431a96bfb9f6f04) - fix(cli): discover workspace packages from symlinked working directories ([@Kinfe123](https://github.com/Kinfe123))

- [#5041](https://github.com/assistant-ui/assistant-ui/pull/5041) [`925fd7e`](https://github.com/assistant-ui/assistant-ui/commit/925fd7e0cbe18d45ad4f85b28cd972640b187e11) - fix(cli): discover assistant-ui packages hoisted above the doctor working directory ([@Kinfe123](https://github.com/Kinfe123))

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies []:
  - @assistant-ui/agent-launcher@0.1.9

## 0.0.106

### Patch Changes

- [#4868](https://github.com/assistant-ui/assistant-ui/pull/4868) [`40b585a`](https://github.com/assistant-ui/assistant-ui/commit/40b585abd50fca94f2d5199d782dbd6c28228318) - fix: install the base ui quick start from init when the initialized project uses a base style ([@okisdev](https://github.com/okisdev))

- [#4865](https://github.com/assistant-ui/assistant-ui/pull/4865) [`c732b48`](https://github.com/assistant-ui/assistant-ui/commit/c732b48f18e60df53bc80e278d3a418c08154d18) - fix: resolve base ui flavored registry urls in add when the project style starts with base- ([@okisdev](https://github.com/okisdev))

- [#4891](https://github.com/assistant-ui/assistant-ui/pull/4891) [`732ef49`](https://github.com/assistant-ui/assistant-ui/commit/732ef4905bb454371b9ddb21d3dc75d900976373) - fix: include declared assistant-ui packages in info output ([@Kinfe123](https://github.com/Kinfe123))

- [#4891](https://github.com/assistant-ui/assistant-ui/pull/4891) [`732ef49`](https://github.com/assistant-ui/assistant-ui/commit/732ef4905bb454371b9ddb21d3dc75d900976373) - fix: validate peer dependency ranges using semver ([@Kinfe123](https://github.com/Kinfe123))

- [#4733](https://github.com/assistant-ui/assistant-ui/pull/4733) [`f1f18be`](https://github.com/assistant-ui/assistant-ui/commit/f1f18be476202178c5e6a62f041b588ee6a14887) - fix: clarify MCP install config parse errors ([@Kinfe123](https://github.com/Kinfe123))

- [#4720](https://github.com/assistant-ui/assistant-ui/pull/4720) [`d4a0b5a`](https://github.com/assistant-ui/assistant-ui/commit/d4a0b5ac56274cf0f927f62a7d788b2e0a12361c) - cli: register the `with-resumable-stream` example so `npx assistant-ui create -e with-resumable-stream` resolves instead of failing with "Unknown example". ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4844](https://github.com/assistant-ui/assistant-ui/pull/4844) [`4a55ff9`](https://github.com/assistant-ui/assistant-ui/commit/4a55ff95d1df5bbe03fa50bfebbfae0c72412698) - fix: strip every workspace path alias when materializing a template ([@okisdev](https://github.com/okisdev))

  the create flow removed monorepo tsconfig aliases by a fixed key list, so newer keys such as @/components/ui/base/* survived into scaffolded projects as dangling entries; any entry whose target points into packages/ui/ is now stripped as well.

- [#4979](https://github.com/assistant-ui/assistant-ui/pull/4979) [`4c6fc26`](https://github.com/assistant-ui/assistant-ui/commit/4c6fc26e1b90e13692f9587dc530a77e1da6eef3) - fix: accept JSONC syntax when transforming scaffold tsconfig files ([@Kinfe123](https://github.com/Kinfe123))

- [#4772](https://github.com/assistant-ui/assistant-ui/pull/4772) [`372c624`](https://github.com/assistant-ui/assistant-ui/commit/372c62489c261b7ec4dce7eadfaf0b14865289d8) - fix: clarify assistant-ui update package.json parse errors ([@Kinfe123](https://github.com/Kinfe123))

- [#4727](https://github.com/assistant-ui/assistant-ui/pull/4727) [`3e5895c`](https://github.com/assistant-ui/assistant-ui/commit/3e5895c9529411906b2c99a2db210d51417c0737) - fix(cli): doctor now detects duplicate assistant-ui packages in pnpm node_modules layouts ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4978](https://github.com/assistant-ui/assistant-ui/pull/4978) [`cfd4478`](https://github.com/assistant-ui/assistant-ui/commit/cfd44780068e783962fd160f28530b0166030508) - fix: compare prerelease versions using SemVer rules in assistant-ui doctor ([@Kinfe123](https://github.com/Kinfe123))

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4960](https://github.com/assistant-ui/assistant-ui/pull/4960) [`1a5b1ec`](https://github.com/assistant-ui/assistant-ui/commit/1a5b1ec6a87316f968a14f9f7b9566b324c077ae) - fix(cli): detect monorepos from the workspace root ([@Kinfe123](https://github.com/Kinfe123))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98), [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac)]:
  - @assistant-ui/agent-launcher@0.1.9

## 0.0.105

### Patch Changes

- [#4609](https://github.com/assistant-ui/assistant-ui/pull/4609) [`a50faac`](https://github.com/assistant-ui/assistant-ui/commit/a50faac5cb62f185a5e6a72cde8fbc550abf8427) - fix(cli): skip shadcn registry install when --skip-install is passed ([@okisdev](https://github.com/okisdev))

- Updated dependencies []:
  - @assistant-ui/agent-launcher@0.1.8

## 0.0.104

### Patch Changes

- [#4588](https://github.com/assistant-ui/assistant-ui/pull/4588) [`cbb5614`](https://github.com/assistant-ui/assistant-ui/commit/cbb561499f64828bb30a8cd416cb5c636cf81d3f) - chore: share CLI program construction with API surface snapshot generation ([@Yonom](https://github.com/Yonom))

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#4494](https://github.com/assistant-ui/assistant-ui/pull/4494) [`5e8a4e2`](https://github.com/assistant-ui/assistant-ui/commit/5e8a4e2a4c4bb4ba2aa963eb2f63da521a29bf78) - cli: rename the langgraph starter template flag to `-t langchain` so it matches the react-langchain adapter it actually scaffolds. `-t langgraph` no longer resolves; use `-t langchain` instead. ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff)]:
  - @assistant-ui/agent-launcher@0.1.8

## 0.0.103

### Patch Changes

- [#4455](https://github.com/assistant-ui/assistant-ui/pull/4455) [`6dc2143`](https://github.com/assistant-ui/assistant-ui/commit/6dc214359cafcd85efcdfbbf5fe305df6f84aebe) - feat: add Eve agent runtime adapter ([@Yonom](https://github.com/Yonom))

## 0.0.102

### Patch Changes

- [#4446](https://github.com/assistant-ui/assistant-ui/pull/4446) [`25e0ede`](https://github.com/assistant-ui/assistant-ui/commit/25e0edeb152c89ac674860b5942fefb260818210) - fix: authenticate CLI GitHub downloads with configured tokens ([@ProfTrader](https://github.com/ProfTrader))

## 0.0.101

### Patch Changes

- [#4390](https://github.com/assistant-ui/assistant-ui/pull/4390) [`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668)]:
  - @assistant-ui/agent-launcher@0.1.7

## 0.0.100

### Patch Changes

- [#4337](https://github.com/assistant-ui/assistant-ui/pull/4337) [`e14ca8c`](https://github.com/assistant-ui/assistant-ui/commit/e14ca8c6e29d72b62146754b287dbf1ac0a19d69) - docs: teach defineToolkit instead of deprecated makeAssistantToolUI in the assistant-ui skill ([@okisdev](https://github.com/okisdev))

## 0.0.99

### Patch Changes

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc)]:
  - @assistant-ui/agent-launcher@0.1.6

## 0.0.98

### Patch Changes

- [#4228](https://github.com/assistant-ui/assistant-ui/pull/4228) [`1d21b23`](https://github.com/assistant-ui/assistant-ui/commit/1d21b23eb14ba02a9572f6be14f5c91282c0dd5e) - perf(cli): merge the two `shadcn add` calls in `create` into one ([@okisdev](https://github.com/okisdev))

  `create` for templates without local components ran `shadcn@latest add` twice (once for the shadcn UI components, once for the `@assistant-ui/*` components), paying for a separate dlx cold start, a separate registry index fetch, and a separate package-manager `add` subprocess each time. `@assistant-ui` is publicly listed in shadcn's registry index, so a single `shadcn add <shadcn components> @assistant-ui/...` resolves the whole mixed tree in one topologically sorted pass; the `tw-shimmer` CSS injection and the `components.json` registries write still happen. This roughly halves the component install time, including on the `--skip-install` path.

- Updated dependencies []:
  - @assistant-ui/agent-launcher@0.1.5

## 0.0.97

### Patch Changes

- [#4180](https://github.com/assistant-ui/assistant-ui/pull/4180) [`988f8dd`](https://github.com/assistant-ui/assistant-ui/commit/988f8dd1f9286d8b82a7dc48382f3ccf62866070) - feat: prompt to add assistant-ui agent skills when creating a project. `npx assistant-ui create` now asks whether to add the agent skills and, on yes, delegates to the `skills` CLI (`skills add assistant-ui/skills`) so it installs into your chosen agent platforms (Claude Code, Cursor, Zed, etc.). Use `--skills` / `--no-skills` to skip the prompt; non-interactive runs default to adding them. ([@okisdev](https://github.com/okisdev))

## 0.0.96

### Patch Changes

- [#4175](https://github.com/assistant-ui/assistant-ui/pull/4175) [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies []:
  - @assistant-ui/agent-launcher@0.1.5

## 0.0.95

### Patch Changes

- [#4121](https://github.com/assistant-ui/assistant-ui/pull/4121) [`7395092`](https://github.com/assistant-ui/assistant-ui/commit/73950929dbebadb275e3bdee23331f65f2635a33) - feat: detect and diagnose duplicate `@assistant-ui/core` installs ([@Yonom](https://github.com/Yonom))
  - In dev mode (`NODE_ENV !== "production"`), `@assistant-ui/core` now emits a single `console.warn` when it detects a second copy of itself loaded into the same JavaScript runtime. Mismatched transitive versions are a common source of subtle bugs (lost tool registrations, broken context lookups, failed `instanceof` checks — see issue [#4101](https://github.com/assistant-ui/assistant-ui/issues/4101)). The warning points users at `npx assistant-ui doctor`.
  - New `assistant-ui doctor` CLI command. It walks `node_modules` recursively (including nested copies), surfaces every duplicate version of any `@assistant-ui/*`, `assistant-stream` or `assistant-cloud` package, queries the npm registry for the latest versions and reports outdated installs. Use `--no-network` to skip the registry check.

## 0.0.94

### Patch Changes

- [#4115](https://github.com/assistant-ui/assistant-ui/pull/4115) [`107d6bd`](https://github.com/assistant-ui/assistant-ui/commit/107d6bd855bcb59f62c814c1a7e1ef634fafcb42) - chore(cli): drop `with-parent-id-grouping` from the `--example` list. the example demonstrated `MessagePrimitive.Unstable_PartsGroupedByParentId`, which is deprecated; its grouping pattern is now better demonstrated by `with-chain-of-thought` using `MessagePrimitive.GroupedParts`, and the sources gap is closed by emitting `source-url` parts from a `search_web` tool in the same example. `npx assistant-ui create -e with-parent-id-grouping` will no longer resolve. ([@okisdev](https://github.com/okisdev))

## 0.0.93

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154)]:
  - @assistant-ui/agent-launcher@0.1.5

## 0.0.92

### Patch Changes

- [#4044](https://github.com/assistant-ui/assistant-ui/pull/4044) [`b8fa682`](https://github.com/assistant-ui/assistant-ui/commit/b8fa6822a349cee204cb37d991d14d4fa58c7ef3) - fix: validate create scaffold selector conflicts, respect package managers in add, and refresh CLI README examples ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#4054](https://github.com/assistant-ui/assistant-ui/pull/4054) [`c1add4a`](https://github.com/assistant-ui/assistant-ui/commit/c1add4a72608a33ff47b55f1890f37dbb8d4e488) - feat: add a local source override flag `--debug-source-root` for local CLI template testing ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#4043](https://github.com/assistant-ui/assistant-ui/pull/4043) [`6123961`](https://github.com/assistant-ui/assistant-ui/commit/612396167e28eb2500c58956038a95b6cad36624) - docs: refresh assistant-ui skill examples with current model names ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#4054](https://github.com/assistant-ui/assistant-ui/pull/4054) [`c1add4a`](https://github.com/assistant-ui/assistant-ui/commit/c1add4a72608a33ff47b55f1890f37dbb8d4e488) - feat: resolve template UI components from the shared package source ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- Updated dependencies []:
  - @assistant-ui/agent-launcher@0.1.4

## 0.0.91

### Patch Changes

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies []:
  - @assistant-ui/agent-launcher@0.1.4

## 0.0.90

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#3831](https://github.com/assistant-ui/assistant-ui/pull/3831) [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063) - chore: remove decorative separator comments across packages ([@okisdev](https://github.com/okisdev))

- Updated dependencies []:
  - @assistant-ui/agent-launcher@0.1.4

## 0.0.89

### Patch Changes

- 8d334f9: fix(cli): detect package manager from npm_config_user_agent before falling back to detect-package-manager
- c988db8: chore: update dependencies
- Updated dependencies [c988db8]
  - @assistant-ui/agent-launcher@0.1.4

## 0.0.88

### Patch Changes

- 376bb00: chore: update dependencies
- Updated dependencies [376bb00]
  - @assistant-ui/agent-launcher@0.1.3

## 0.0.87

### Patch Changes

- 69eb0c5: chore: add shipables.json for CLI plugin skills
- 9103282: fix: resolve biome lint warnings (optional chaining, unused suppressions)
- bdce66f: chore: update dependencies
- 4abb898: refactor: align interactables with codebase conventions
  - Rename `useInteractable` to `useAssistantInteractable` (registration only, returns id)
  - Add `useInteractableState` hook for reading/writing interactable state
  - Remove `makeInteractable` and related types
  - Rename `UseInteractableConfig` to `AssistantInteractableProps`
  - Extract `buildInteractableModelContext` from `Interactables` resource
  - Add `with-interactables` example to CLI

- Updated dependencies [209ae81]
  - @assistant-ui/agent-launcher@0.1.2

## 0.0.86

### Patch Changes

- 52403c3: chore: update dependencies

## 0.0.85

### Patch Changes

- 6becd84: feat: add `info` command to print environment and package versions for bug reports
- c71cb58: chore: update dependencies

## 0.0.84

### Patch Changes

- 349f3c7: chore: update deps
- dbb2929: Improve CLI project creation error handling and transform sequencing in
  `assistant-ui`.
- Updated dependencies [349f3c7]
  - @assistant-ui/agent-launcher@0.1.1

## 0.0.83

### Patch Changes

- 6cdc259: feat(cli): add with-expo example to create command
- 6ef092a: feat(cli): add with-react-ink example to project scaffolding
- 848b42c: use checked-in bin wrapper to avoid pnpm install warnings in monorepos
- 1b06c09: fix(cli): detect dev script and env file from scaffolded project

## 0.0.82

### Patch Changes

- 5034b1e: Add `@assistant-ui/agent-launcher` package and `assistant-ui agent` CLI command to launch Claude Code with assistant-ui skills
- fb84e6c: Unified scaffold pipeline: both templates and examples now download from the monorepo via giget at the latest release tag. Replaced create-next-app with @clack/prompts for interactive project creation. Added grouped project picker showing templates and examples. Added --preset support with short names (e.g. --preset chatgpt). Uses the detected package manager's dlx command instead of npx for faster execution.
- Updated dependencies [5034b1e]
  - @assistant-ui/agent-launcher@0.1.0

## 0.0.81

### Patch Changes

- a845911: chore: update dependencies
- de45e19: fix(create): point the `cloud` template to the valid
  `assistant-ui-starter-cloud` repository in both CLIs and aligned tests.

## 0.0.80

### Patch Changes

- 8282dde: feat(cli): add `with-artifacts` and `with-chain-of-thought` to available examples
- 36ef3a2: chore: update dependencies

## 0.0.79

### Patch Changes

- 91df50d: feat(cli): add template picker, preset support, and new templates
- afaaf3b: fix(cli): make `init` command work in non-interactive environments
- 4068df9: Strip `@/lib/utils.ts` workspace alias during example scaffolding

## 0.0.78

### Patch Changes

- a088518: chore: update dependencies

## 0.0.77

### Patch Changes

- d45b893: chore: update dependencies

## 0.0.76

### Patch Changes

- 96cb0fe: feat: use minimal template for init command

## 0.0.75

### Patch Changes

- 605d825: chore: update dependencies

## 0.0.74

### Patch Changes

- ab66134: feat(assistant-ui): allow create new project from examples

## 0.0.73

### Minor Changes

- cfefbf0: feat(cli): add `mcp` command for installing MCP docs server

  New CLI command to easily install the assistant-ui MCP docs server for various IDEs:

  ```bash
  npx assistant-ui mcp              # Interactive prompt
  npx assistant-ui mcp --cursor     # Install for Cursor
  npx assistant-ui mcp --windsurf   # Install for Windsurf
  npx assistant-ui mcp --vscode     # Install for VSCode
  npx assistant-ui mcp --zed        # Install for Zed
  npx assistant-ui mcp --claude-code     # Install for Claude Code
  npx assistant-ui mcp --claude-desktop  # Install for Claude Desktop
  ```

  The command automatically creates or merges the appropriate MCP configuration file for each IDE.

## 0.0.72

### Patch Changes

- 3719567: chore: update deps

## 0.0.71

### Patch Changes

- 501f8c6: feat(playground): build own chat interface

## 0.0.70

### Patch Changes

- 57bd207: chore: update dependencies
- cce009d: chore: use tsc for building packages

## 0.0.69

### Patch Changes

- e8ea57b: chore: update deps

## 0.0.68

### Patch Changes

- 01c31fe: chore: update dependencies

## 0.0.67

### Patch Changes

- ec662cd: chore: update dependencies

## 0.0.66

### Patch Changes

- 9d50ed9: refactor assistant-ui cli

## 0.0.65

### Patch Changes

- 2c33091: chore: update deps

## 0.0.64

### Patch Changes

- 2fc7e99: chore: update deps

## 0.0.63

### Patch Changes

- 953db24: chore: update deps

## 0.0.62

### Patch Changes

- chore: update deps

## 0.0.61

### Patch Changes

- e6a46e4: chore: update deps

## 0.0.60

### Patch Changes

- 8812f86: chore: update deps

## 0.0.59

### Patch Changes

- 59e27c8: feat: add new Assistant Cloud template for easy thread management and persistence
- 6649f70: feat: auto-update assistant-cloud

## 0.0.58

### Patch Changes

- 12e0a77: chore: update deps

## 0.0.57

### Patch Changes

- 0f063e0: chore: update dependencies

## 0.0.56

### Patch Changes

- 65b3ff1: chore: update deps
- 2731323: - feat: Add codemod v0-11/content-part-to-message-part for ContentPart to MessagePart migration
  - Migration automatically updates imports, types, hooks, and JSX components
  - Renames `MessagePrimitive.Content` to `MessagePrimitive.Parts`

## 0.0.55

### Patch Changes

- 644abb8: chore: update deps

## 0.0.54

### Patch Changes

- chore: update deps

## 0.0.53

### Patch Changes

- c7ea752: feat: MCP template

## 0.0.52

### Patch Changes

- 98a680e: chore: update deps

## 0.0.51

### Patch Changes

- fix: ESM without bundler compat

## 0.0.50

### Patch Changes

- fix: correctly include Typescript declarations

## 0.0.49

### Patch Changes

- 557c3f7: build: drop CJS builds

## 0.0.48

### Patch Changes

- chore: update deps

## 0.0.47

### Patch Changes

- 1ad0696: feat: assistant-ui update CLI command

## 0.0.46

### Patch Changes

- c77ef43: feat: assistant-ui update CLI command

## 0.0.45

### Patch Changes

- b9c731a: chore: update dependencies

## 0.0.44

### Patch Changes

- cli: drop version option

## 0.0.43

### Patch Changes

- 94e9f71: feat(cli): add command tailwind v4 compat

## 0.0.42

### Patch Changes

- chore: update deps

## 0.0.41

### Patch Changes

- cdca350: feat: codemods performance improvement

## 0.0.41

### Patch Changes

- feat: add migration for v0-9

## 0.0.40

### Patch Changes

- d2988ff: fix: init command does not work on empty folders
- 39aecd7: chore: update dependencies

## 0.0.39

### Patch Changes

- 1d56298: fix: make CLI's add command work w new templates

## 0.0.38

### Patch Changes

- 65a2c7c: feat: assistant-ui init CLI

## 0.0.37

### Patch Changes

- 72e66db: chore: update dependencies

## 0.0.36

### Patch Changes

- 8190d09: fix: fileURLToPath to get codemods

## 0.0.35

### Patch Changes

- 1a42993: fix: always use npx for jscodeshift

## 0.0.34

### Patch Changes

- c760cb3: fix: node 20 support

## 0.0.33

### Patch Changes

- 0a23a70: fix: node 20 support

## 0.0.32

### Patch Changes

- 6703842: feat: codemod to migrate to @assistant-ui/react-ui

## 0.0.31

### Patch Changes

- cefd975: fix: use mjs entrypoint

## 0.0.30

### Patch Changes

- f3368ad: feat: codemod for v0.8 migration

## 0.0.29

### Patch Changes

- 22272e6: chore: update dependencies

## 0.0.28

### Patch Changes

- 345f3d5: chore: update dependencies

## 0.0.27

### Patch Changes

- 4c2bf58: chore: update dependencies

## 0.0.26

### Patch Changes

- 982a6a2: chore: update dependencies

## 0.0.25

### Patch Changes

- ec3b8cc: chore: update dependencies

## 0.0.24

### Patch Changes

- 4c54273: chore: update dependencies

## 0.0.23

### Patch Changes

- 2112ce8: chore: update dependencies

## 0.0.22

### Patch Changes

- 938e734: fix: correctly pass component URLs to shadcn CLI

## 0.0.21

### Patch Changes

- 933b8c0: chore: update deps

## 0.0.20

### Patch Changes

- c59d8b5: chore: update dependencies

## 0.0.18

### Patch Changes

- 1ada091: chore: update deps

## 0.0.17

### Patch Changes

- ff5b86c: chore: update deps

## 0.0.16

### Patch Changes

- d2375cd: build: disable bundling in UI package releases

## 0.0.15

### Patch Changes

- fb32e61: chore: update deps

## 0.0.14

### Patch Changes

- fb46305: chore: update dependencies

## 0.0.13

### Patch Changes

- d8bd40b: chore: update dependencies

## 0.0.12

### Patch Changes

- c438773: feat: allow disabling ComposerInput keyboard shortcuts
- e1ae3d0: chore: update dependencies

## 0.0.11

### Patch Changes

- 155d6e7: chore: update dependencies

## 0.0.10

### Patch Changes

- c348553: chore: update dependencies

## 0.0.9

### Patch Changes

- 7faa03b: cli: create -t langgraph

## 0.0.8

### Patch Changes

- 7d7bbce: fix: create command windows compatibility

## 0.0.7

### Patch Changes

- 9a55735: chore: update deps

## 0.0.6

### Patch Changes

- ab031a0: fix: make `create` directory argument optional

## 0.0.5

### Patch Changes

- 36f3a1f: chore: update dependencies
- 1f8cc5e: refactor: make cli package more lightweight
- 3810443: feat: npx assistant-ui create
