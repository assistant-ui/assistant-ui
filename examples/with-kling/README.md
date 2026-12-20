# with-kling

Connects `assistant-ui` (`@assistant-ui/react-mcp`) to the official **Kling AI Remote MCP** servers using Streamable HTTP and OAuth 2.1 (PKCE + Dynamic Client Registration), without a Kling API key; running the chat app still requires `OPENAI_API_KEY`.

Because browsers enforce CORS preflight checks on cross-origin MCP/OAuth requests, the example includes a same-origin Next.js proxy (`/api/mcp/global` and `/api/mcp/cn`) that handles OAuth discovery, Dynamic Client Registration, token exchange, and Streamable HTTP traffic while keeping interactive user login directly on `https://kling.ai` or `https://klingai.com`.

## Endpoints

| Region | Local Same-Origin Proxy | Upstream Hosted Remote MCP Endpoint | Setup Guide |
| --- | --- | --- | --- |
| **Global** | `/api/mcp/global` | `https://kling.ai/mcp/plugin` | https://kling.ai/app/mcp/guide |
| **China Mainland (`国内站`)** | `/api/mcp/cn` | `https://klingai.com/mcp/plugin` | https://klingai.com/app/mcp/guide |

## Capabilities

Once authorized, connected Kling AI tools are exposed automatically to the model via `@assistant-ui/ai-sdk`:

- **Kling 4.5 Preview (`kling-video-v4_5_preview`)**: fast 480p preview drafts and `draft_to_final_video` (lossless 1080p master)
- **Video & Motion**: `text_to_video`, `image_to_video`, `omni_ref_video`, `motion_control`, `motion_library_list` (Kling 4.0 / Flash)
- **Images**: `text_to_image`, `image_to_image` (Image 4.0)
- **Elements & Task Tracking**: `element_create`, `element_list`, `element_get`, `element_update`, `element_delete`, `query_tasks`, `who_am_i`, `query_membership_and_credits`

## Run

Set `OPENAI_API_KEY` in `examples/with-kling/app/.env.local`, then start the Next.js app:

```sh
cd examples/with-kling
pnpm dev
```

Open `http://localhost:3010`, open the MCP connector dialog, click **Connect** on **Kling AI (Global)** or **Kling AI (China Mainland / 国内站)**, and complete **Authorize ↗**. When authorization completes in `/mcp/callback`, both the callback tab and the originating chat tab reconnect automatically with Kling tools active.
