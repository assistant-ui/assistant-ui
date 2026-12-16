import type { Server } from "node:http";

export function createVercelPreviewServer(handler: {
  fetch(request: Request): Promise<Response>;
}): Server;
