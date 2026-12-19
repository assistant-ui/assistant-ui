# with-kling

Connects `assistant-ui` (`@assistant-ui/react-mcp`) directly to the official **Kling AI Remote MCP** servers using Streamable HTTP and OAuth 2.1 (PKCE + Dynamic Client Registration), without a Kling API key; running the chat app still requires `OPENAI_API_KEY`.

## Endpoints

| Region | Hosted Remote MCP Endpoint | Setup Guide |
| --- | --- | --- |
| **Global** | `https://kling.ai/mcp/plugin` | https://kling.ai/app/mcp/guide |
| **China Mainland (`国内站`)** | `https://klingai.com/mcp/plugin` | https://klingai.com/app/mcp/guide |

## Capabilities

Once authorized, connected Kling AI tools are exposed automatically to the model via `@assistant-ui/ai-sdk`:

- **Kling 4.5 Preview (`kling-video-v4_5_preview`)**: 3–45s multi-shot video generation, 16K-token prompt adherence, and `draft_to_final_video` (480p draft -> lossless 1080p master)
- **Video & Motion**: `text_to_video`, `image_to_video`, `omni_ref_video`, `motion_control` (Kling 4.0 / Flash)
- **Image & Audio**: `text_to_image`, `image_to_image` (Image 4.0), `text_to_audio`, `audio_edit` (Audio 1.0)
- **Elements & Task Tracking**: `element_create`, `element_list`, `element_get`, `query_tasks`, `who_am_i`, `query_membership_and_credits`

## Run

Set `OPENAI_API_KEY` in `examples/with-kling/app/.env.local`, then start the Next.js app:

```sh
cd examples/with-kling
pnpm dev
```

Open `http://localhost:3010`, open the MCP connector dialog, click **Connect** on **Kling AI (Global)** or **Kling AI (China Mainland / 国内站)**, and complete **Authorize ↗**. After returning through `/mcp/callback`, Kling tools appear in the chat session automatically.
