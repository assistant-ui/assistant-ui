const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Refuses cross-origin browser requests so another origin cannot spend this
 * app's model key or drive its tools.
 * @param {Request} req
 * @returns {boolean}
 */
export function isAllowedRequestContext(req) {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite !== null) {
    return fetchSite === "same-origin" || fetchSite === "none";
  }

  const origin = req.headers.get("origin");
  if (origin === null) return true;

  try {
    return new URL(origin).origin === new URL(req.url).origin;
  } catch {
    return false;
  }
}

/**
 * Validates the incoming /api/chat JSON body before forwarding tool definitions
 * to `@assistant-ui/ai-sdk`'s `frontendTools`.
 * @param {unknown} rawBody
 */
export function parseChatRequestPayload(rawBody) {
  if (!isPlainObject(rawBody) || !Array.isArray(rawBody.messages)) {
    return {
      ok: false,
      error: "Invalid chat request payload.",
    };
  }

  const { messages, system, tools } = rawBody;
  if (system !== undefined && typeof system !== "string") {
    return {
      ok: false,
      error: "Invalid chat request payload: system must be a string.",
    };
  }

  if (tools !== undefined) {
    if (!isPlainObject(tools)) {
      return {
        ok: false,
        error: "Invalid chat request payload: tools must be an object.",
      };
    }

    for (const [name, entry] of Object.entries(tools)) {
      if (!isPlainObject(entry)) {
        return {
          ok: false,
          error: `Invalid tool definition for "${name}".`,
        };
      }
      if (
        entry.description !== undefined &&
        typeof entry.description !== "string"
      ) {
        return {
          ok: false,
          error: `Invalid tool description for "${name}".`,
        };
      }
      if (!isPlainObject(entry.parameters)) {
        return {
          ok: false,
          error: `Invalid tool parameters schema for "${name}".`,
        };
      }
      if (
        entry.providerOptions !== undefined &&
        !isPlainObject(entry.providerOptions)
      ) {
        return {
          ok: false,
          error: `Invalid providerOptions for "${name}".`,
        };
      }
    }
  }

  return {
    ok: true,
    data: {
      messages,
      system,
      tools,
    },
  };
}
