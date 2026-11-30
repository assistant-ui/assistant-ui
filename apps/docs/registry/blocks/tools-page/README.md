# Tools page

The tools the person made, then every built-in tool the assistant can use, grouped by family. Each tool shows its title, the name the model calls it by, what it does, and an "Asks first" chip when it waits for the person's approval before it runs. A switch turns each tool on or off, and "Try it" sends the tool's example message. The page header holds the title, a search that filters across all families, and New tool; a count under it shows how many built-in tools are on.

## Your tools

A person makes their own tools from the New tool menu beside the search, one of three kinds: reply with text (the reply, with `{input}` placeholders filled in), ask you in the chat (a question with a field to answer), or call a URL (the inputs posted as JSON). Each has a name the model calls it by, a description that tells the model when to use it, and typed inputs with an example value. A tool's menu edits or deletes it, its switch turns it on or off, and "Try it" sends a message that calls it. Examples not added yet are listed under the section with an Add button. Names the built-in tools use are refused.

Standalone, the section works on its own with no chat to try tools in. While nothing is saved it shows two samples, `get_weather` and `ask_budget`; they are saved only once the person changes a tool.

## Props

`ToolsPage({ families, onTry? })` from `components/tools-page/tools-page.tsx`:

- `families`: `{ id, title, description, tools: { name, title, description, example?, needsApproval? }[] }[]`.
- `onTry(example)`: sends the example to a chat. Without it, "Try it" copies the example to the clipboard and says so in a live region.

The families live in `lib/tool-catalog.json`, the person-facing titles and descriptions of the full chat block's tools; the standalone page and full chat both read it.

## State

`lib/tool-settings.ts` keeps the names of the tools turned off (everything else is on), saved in `localStorage` under `fullchat.disabled-tools`. It is built on full chat's store (`lib/store.ts`):

- `disabledTools`: the store.
- `useDisabledTools()`: the names turned off; loads the saved choice on first use.
- `isToolEnabled(name, disabled?)`, `setToolEnabled(name, on)`, `loadToolSettings()`.

`lib/custom-tools.ts` keeps the tools the person made, saved in `localStorage` under `fullchat.custom-tools`, also on full chat's store:

- `customTools`: the store; `useCustomTools()` reads it and loads the saved tools on first use; `loadCustomTools()`.
- `saveTool`, `removeTool`, `setToolOn`, `addExample`, `EXAMPLES`, `blankTool`, `problemWith`.
- `schemaOf(tool)`: the JSON Schema the model fills in; `fill(template, args)`: puts a call's inputs into a reply or question; `madePrompt(tool)`: a message that calls it.

## In full chat

Full chat maps its `FAMILIES` onto `families`, passes an `onTry` that starts a chat with the example, and reads `disabledTools` (or `isToolEnabled`) to leave turned-off tools out of what it offers the model.

Full chat registers the made tools that are on as a toolkit (`components/tools/made.tsx`), so they reach its chat route in the request body and the model can call them.
