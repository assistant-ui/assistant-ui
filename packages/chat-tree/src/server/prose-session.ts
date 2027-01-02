import { createMarkdownHastSession } from "@assistant-ui/markdown/hast";
import type { ElementContent } from "hast";
import { highlightCodes, idPrefixOf, isSafeUrl } from "./prose.ts";

/**
 * One text's markdown as hast, through `@assistant-ui/markdown`'s hast
 * session: on each call only the blocks that can still change are parsed
 * again, and a settled block keeps its objects, so its code is highlighted
 * once and the diff skips it. Until `final`, syntax left open at the end
 * (`**bold`) draws closed. `id` scopes its footnote ids.
 */
export function proseSession(
  id = "",
): (markdown: string, final: boolean) => Promise<ElementContent[]> {
  const session = createMarkdownHastSession({
    allowUrl: isSafeUrl,
    ...(id && { idPrefix: idPrefixOf(id) }),
  });
  return async (markdown, final) => {
    const { children, fresh } = session.update(markdown, { final });
    await highlightCodes(fresh);
    return children;
  };
}
