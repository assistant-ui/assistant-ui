# `@assistant-ui/react-hook-form`

[React Hook Form](https://react-hook-form.com) integration for `@assistant-ui/react`. Replace `useForm` with `useAssistantForm` to give the assistant the ability to read and fill your form fields through tool calls.

## Installation

```bash
npm install @assistant-ui/react @assistant-ui/react-hook-form react-hook-form
```

## Usage

```tsx
"use client";

import { useAssistantForm } from "@assistant-ui/react-hook-form";

export function SignupForm() {
  const form = useAssistantForm({
    defaultValues: { firstName: "", lastName: "", email: "" },
    assistant: {
      tools: {
        set_form_field: { render: () => <FieldUpdated /> },
      },
    },
  });

  return <form onSubmit={form.handleSubmit(onSubmit)}>{/* fields */}</form>;
}
```

The assistant gets three built-in tools: `set_form_field` to write values into mounted fields (it refuses unknown names and sensitive fields, and marks the field dirty and validates it the way typing into it would under the form's `mode` and `reValidateMode`), `submit_form` to call your submit handler, and `reset_form` to restore initial values. Submitting and resetting ask the user for approval by default. A custom tool render must handle the pending interrupt and call `resume({ approved: true })` or `resume({ approved: false })`. Set `assistant.tools.submit_form.requireApproval` or `assistant.tools.reset_form.requireApproval` to `false` to run that tool without asking. A runtime without human-in-the-loop support needs `requireApproval: false` on these tools. The form state shared with the model omits password inputs and fields with `current-password`, `new-password`, `one-time-code`, or `cc-` autocomplete values. Inputs rendered by `Controller` are found by their `name` attribute, also when `submit_form` looks for your `<form>`, so pass `name` to the DOM input. `submit_form` skips a name that another form on the page also uses. Use `assistant.sensitiveFields` to exclude fields that DOM detection cannot identify, including fields without a mounted input and controlled inputs that don't pass `name` to the DOM.

## One form at a time

The tool names are fixed, so only one `useAssistantForm` can be mounted at a time under an `AssistantRuntimeProvider`. A second one throws `You tried to define a tool with the name set_form_field, but it already exists.` On a page with several forms, use `useAssistantForm` for the one the assistant fills and `useForm` for the others, or mount each form only while it is open, for example in a dialog or a wizard step.

## See also

- `@assistant-ui/react-lexical` if you also want a rich-text composer with `@`-mention support inside the same chat.

A guided walkthrough lives at [assistant-ui.com/examples/form-demo](https://www.assistant-ui.com/examples/form-demo). See [`examples/with-react-hook-form`](https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-react-hook-form) for a complete app.
