import { requirePublicAssistantSession } from "@/lib/anonymous-session";
import type { checkPublicAssistantRateLimit } from "@/lib/rate-limit";

type RateLimit = typeof checkPublicAssistantRateLimit;

export async function checkChatPreflight(
  request: Request,
  ...limits: [RateLimit, ...RateLimit[]]
) {
  const session = requirePublicAssistantSession(request);
  if (session instanceof Response) return session;

  for (const limit of limits) {
    const response = await limit(request, session.id);
    if (response) return response;
  }
  return session;
}
