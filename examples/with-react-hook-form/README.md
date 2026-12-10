# React Hook Form Integration

This example demonstrates how to integrate assistant-ui with React Hook Form, allowing the AI assistant to fill out and submit forms.

## Quick Start

### Using CLI (Recommended)

```bash
npx assistant-ui@latest create my-app --example with-react-hook-form
cd my-app
```

### Environment Variables

Create `.env.local`:

```
AI_GATEWAY_API_KEY=...
```

### Run

```bash
npm run dev
```

## Features

- React Hook Form integration via `@assistant-ui/react-hook-form`
- AI-powered form filling with `useAssistantForm`
- Custom tool rendering for form actions
- Sidebar assistant layout
- Form validation with Zod

## Submitting

`lib/submitSignup.ts` sends nothing: it waits half a second and resolves, so the form shows "Example form submitted". Replace it with a call to your own backend. The example used to post the form from a server action to an endpoint set in `ASSISTANT_UI_SUBMIT_SIGNUP_ENDPOINT`. The docs run it as an appOS app, which has no server actions, so that call is gone.

## How the docs run it

The [Form-Filling AI Copilot page](https://www.assistant-ui.com/examples/form-demo) runs this same app as an appOS app. The docs build runs `next build` here with appOS's Next.js adapter set through `NEXT_ADAPTER_PATH`, and packs the result. The only file here for the docs is `turbo.json`: it keeps this app's own build out of the docs' typecheck, tests and dev, which don't use it. In the embed, the route handler runs in the app's own sandboxed origin, and the model string goes to the docs' AI gateway, so the app holds no key.

## Related Documentation

- [assistant-ui Documentation](https://www.assistant-ui.com/docs)
- [Form-Filling AI Copilot Example](https://www.assistant-ui.com/examples/form-demo)
