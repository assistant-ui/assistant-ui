"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getRoot,
  $createTextNode,
  $createParagraphNode,
  $isElementNode,
  $isLineBreakNode,
  $isTextNode,
  CLEAR_HISTORY_COMMAND,
  HISTORY_MERGE_TAG,
  SKIP_DOM_SELECTION_TAG,
  type LexicalEditor,
  type LexicalNode,
} from "lexical";
import { getClientId, useAui, useAuiState } from "@assistant-ui/store";
import type {
  Unstable_DirectiveFormatter,
  Unstable_DirectiveSegment,
  Unstable_TriggerItem,
} from "@assistant-ui/core";
import { unstable_defaultDirectiveFormatter } from "@assistant-ui/core";
import {
  unstable_useTriggerPopoverRootContextOptional,
  type Unstable_RegisteredTrigger,
} from "@assistant-ui/react";
import {
  $createDirectiveNodeWithFormatter,
  $isDirectiveNode,
} from "../nodes/DirectiveNode";
import { $getCollapsedRuntimeOffset } from "../runtimeOffset";

type ParsedSegment =
  | Extract<Unstable_DirectiveSegment, { kind: "text" }>
  | (Extract<Unstable_DirectiveSegment, { kind: "mention" }> & {
      readonly formatter: Unstable_DirectiveFormatter;
    });

type CompositeParser = (text: string) => readonly ParsedSegment[];
type ParsedLines = readonly (readonly ParsedSegment[])[];
type ComposerIdentity = {
  composerId: ReturnType<typeof getClientId>;
  threadId: string | undefined;
};

type SegmentKey =
  | readonly ["text", string]
  | readonly ["mention", string, string, string];

type PreservedDirective = Pick<
  Unstable_TriggerItem,
  "description" | "metadata"
> & {
  readonly label?: string;
};

export function collectFormatters(
  triggers: ReadonlyMap<string, Unstable_RegisteredTrigger>,
  propFormatter: Unstable_DirectiveFormatter | null | undefined,
): readonly Unstable_DirectiveFormatter[] {
  const ordered: Unstable_DirectiveFormatter[] = [];
  const seen = new Set<Unstable_DirectiveFormatter["parse"]>();
  const push = (f: Unstable_DirectiveFormatter | null | undefined) => {
    if (!f || seen.has(f.parse)) return;
    seen.add(f.parse);
    ordered.push(f);
  };
  push(propFormatter);
  for (const trigger of triggers.values()) {
    const formatter = trigger.behavior?.formatter;
    if (
      propFormatter === undefined &&
      formatter === unstable_defaultDirectiveFormatter
    )
      continue;
    push(formatter);
  }
  if (propFormatter !== null) push(unstable_defaultDirectiveFormatter);
  return ordered;
}

export function composeParsers(
  formatters: readonly Unstable_DirectiveFormatter[],
): CompositeParser {
  return (text) => {
    let segments: ParsedSegment[] = [{ kind: "text", text }];
    for (const formatter of formatters) {
      segments = segments.flatMap<ParsedSegment>((segment) => {
        if (segment.kind === "mention") return segment;
        const parsed = formatter.parse(segment.text);
        if (!parsed.some((part) => part.kind === "mention")) return segment;
        return parsed.map((part) =>
          part.kind === "mention" ? { ...part, formatter } : part,
        );
      });
    }
    return segments;
  };
}

const directiveKey = (id: string, type: string) => `${type}\0${id}`;

function appendTextSegment(segments: SegmentKey[], text: string) {
  if (text.length === 0) return;
  const previous = segments.at(-1);
  if (previous?.[0] === "text") {
    segments[segments.length - 1] = ["text", previous[1] + text];
  } else {
    segments.push(["text", text]);
  }
}

function getParsedLines(
  runtimeText: string,
  parse: CompositeParser,
): ParsedLines {
  return runtimeText.split("\n").map(parse);
}

function getParsedLineKeys(parsedLines: ParsedLines): SegmentKey[][] {
  return parsedLines.map((line) => {
    const segments: SegmentKey[] = [];
    for (const segment of line) {
      if (segment.kind === "text") {
        appendTextSegment(segments, segment.text);
      } else {
        segments.push(["mention", segment.id, segment.type, segment.label]);
      }
    }
    return segments;
  });
}

function getEditorLines(editor: LexicalEditor): SegmentKey[][] | undefined {
  return editor.getEditorState().read(() => {
    const lines: SegmentKey[][] = [];
    for (const paragraph of $getRoot().getChildren()) {
      if (!$isElementNode(paragraph)) return undefined;
      let segments: SegmentKey[] = [];
      for (const child of paragraph.getChildren()) {
        if ($isLineBreakNode(child)) {
          lines.push(segments);
          segments = [];
        } else if ($isTextNode(child)) {
          appendTextSegment(segments, child.getTextContent());
        } else if ($isDirectiveNode(child)) {
          const item = child.getDirectiveItem();
          segments.push(["mention", item.id, item.type, item.label]);
        } else {
          return undefined;
        }
      }
      lines.push(segments);
    }
    return lines;
  });
}

function incrementCount(counts: Map<string, number>, key: string) {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function collectEditorDirectiveCounts(editor: LexicalEditor) {
  return editor.getEditorState().read(() => {
    const counts = new Map<string, number>();
    for (const paragraph of $getRoot().getChildren()) {
      if (!$isElementNode(paragraph)) continue;
      for (const child of paragraph.getChildren()) {
        if (!$isDirectiveNode(child)) continue;
        const item = child.getDirectiveItem();
        incrementCount(counts, directiveKey(item.id, item.type));
      }
    }
    return counts;
  });
}

function collectParsedMentionCounts(parsedLines: ParsedLines) {
  const counts = new Map<string, number>();
  for (const line of parsedLines) {
    for (const segment of line) {
      if (segment.kind === "mention") {
        incrementCount(counts, directiveKey(segment.id, segment.type));
      }
    }
  }
  return counts;
}

function editorMatchesParser(
  editorLines: SegmentKey[][],
  parsedLines: ParsedLines,
) {
  return (
    JSON.stringify(editorLines) ===
    JSON.stringify(getParsedLineKeys(parsedLines))
  );
}

function shouldRebuildForParser(
  editor: LexicalEditor,
  parsedLines: ParsedLines,
) {
  const parsedCounts = collectParsedMentionCounts(parsedLines);
  for (const [key, count] of collectEditorDirectiveCounts(editor)) {
    if ((parsedCounts.get(key) ?? 0) < count) return false;
  }
  return true;
}

function $selectAtChild(parent: LexicalNode, index: number) {
  if (!$isElementNode(parent)) return;
  parent.select(index, index);
}

function $selectRuntimeOffset(offset: number) {
  let remaining = offset;
  const paragraphs = $getRoot().getChildren();
  for (let i = 0; i < paragraphs.length; i++) {
    const paragraph = paragraphs[i];
    if (!$isElementNode(paragraph)) continue;
    const children = paragraph.getChildren();
    if (children.length === 0 && remaining === 0) {
      paragraph.select(0, 0);
      return;
    }
    for (const child of children) {
      const length = child.getTextContent().length;
      if ($isDirectiveNode(child)) {
        if (remaining === 0) {
          $selectAtChild(paragraph, child.getIndexWithinParent());
          return;
        }
        if (remaining < length) {
          const index = child.getIndexWithinParent();
          $selectAtChild(
            paragraph,
            remaining * 2 <= length ? index : index + 1,
          );
          return;
        }
        remaining -= length;
        continue;
      }
      if ($isTextNode(child)) {
        if (remaining <= length) {
          child.select(remaining, remaining);
          return;
        }
        remaining -= length;
        continue;
      }
      if (remaining < length) {
        $selectAtChild(paragraph, child.getIndexWithinParent());
        return;
      }
      remaining -= length;
    }
    if (i < paragraphs.length - 1) {
      if (remaining === 0) {
        paragraph.selectEnd();
        return;
      }
      remaining -= 1;
    } else if (remaining === 0) {
      paragraph.selectEnd();
      return;
    }
  }
  $getRoot().selectEnd();
}

function isEditorFocused(editor: LexicalEditor) {
  const rootElement = editor.getRootElement();
  if (rootElement === null) return false;
  const active = document.activeElement;
  return (
    active !== null && (active === rootElement || rootElement.contains(active))
  );
}

function syncHistoryMergeTags(editor: LexicalEditor) {
  const tags = [SYNC_TAG, HISTORY_MERGE_TAG];
  if (!isEditorFocused(editor)) tags.push(SKIP_DOM_SELECTION_TAG);
  return tags;
}

function parsedLabelQueues(parsedLines: ParsedLines) {
  const queues = new Map<string, string[]>();
  for (const line of parsedLines) {
    for (const segment of line) {
      if (segment.kind !== "mention") continue;
      const key = directiveKey(segment.id, segment.type);
      const labels = queues.get(key) ?? [];
      labels.push(segment.label);
      queues.set(key, labels);
    }
  }
  return queues;
}

function collectPreservedDirectives(
  previousParsedLines: ParsedLines,
  parsedLines: ParsedLines,
) {
  const previousLabels = parsedLabelQueues(previousParsedLines);
  const nextLabels = parsedLabelQueues(parsedLines);
  const preserved = new Map<string, PreservedDirective[]>();
  for (const paragraph of $getRoot().getChildren()) {
    if (!$isElementNode(paragraph)) continue;
    for (const child of paragraph.getChildren()) {
      if (!$isDirectiveNode(child)) continue;
      const item = child.getDirectiveItem();
      const key = directiveKey(item.id, item.type);
      const previousLabel = previousLabels.get(key)?.shift();
      const nextLabel = nextLabels.get(key)?.shift();
      const items = preserved.get(key) ?? [];
      items.push({
        description: item.description,
        metadata: item.metadata,
        ...(previousLabel !== undefined && previousLabel === nextLabel
          ? { label: item.label }
          : {}),
      });
      preserved.set(key, items);
    }
  }
  return preserved;
}

function syncRuntimeToLexical(
  editor: LexicalEditor,
  runtimeText: string,
  parse: CompositeParser,
  previousParser: CompositeParser | undefined,
  onComplete: () => void,
  parsedLines?: ParsedLines,
  historyBoundary = false,
) {
  const parserOnly = previousParser !== undefined;
  editor.update(
    () => {
      const lines = parsedLines ?? getParsedLines(runtimeText, parse);
      const root = $getRoot();
      const preserved = parserOnly
        ? collectPreservedDirectives(
            getParsedLines(runtimeText, previousParser),
            lines,
          )
        : undefined;
      const caretOffset = parserOnly ? $getCollapsedRuntimeOffset() : undefined;
      root.clear();

      if (runtimeText.length === 0) {
        root.append($createParagraphNode());
        if (!parserOnly) root.selectEnd();
        else if (caretOffset !== undefined) $selectRuntimeOffset(caretOffset);
        return;
      }

      for (const segments of lines) {
        const paragraph = $createParagraphNode();

        for (const segment of segments) {
          if (segment.kind === "text") {
            if (segment.text.length > 0) {
              paragraph.append($createTextNode(segment.text));
            }
          } else {
            const extra = preserved
              ?.get(directiveKey(segment.id, segment.type))
              ?.shift();
            paragraph.append(
              $createDirectiveNodeWithFormatter(
                {
                  id: segment.id,
                  type: segment.type,
                  label: extra?.label ?? segment.label,
                  ...(extra?.description !== undefined
                    ? { description: extra.description }
                    : {}),
                  ...(extra?.metadata !== undefined
                    ? { metadata: extra.metadata }
                    : {}),
                },
                segment.formatter,
              ),
            );
          }
        }

        root.append(paragraph);
      }

      if (!parserOnly) root.selectEnd();
      else if (caretOffset !== undefined) $selectRuntimeOffset(caretOffset);
    },
    {
      onUpdate: onComplete,
      tag: parserOnly
        ? syncHistoryMergeTags(editor)
        : historyBoundary
          ? [SYNC_TAG, HISTORY_MERGE_TAG]
          : SYNC_TAG,
    },
  );
}

const SYNC_TAG = "aui-sync";

const EMPTY_TRIGGERS: ReadonlyMap<string, Unstable_RegisteredTrigger> =
  new Map();
const noopSubscribe = () => () => {};

/** Bidirectional sync between Lexical and ComposerRuntime with composite directive parsing. */
export function SyncPlugin({
  formatter: propFormatter,
}: {
  formatter?: Unstable_DirectiveFormatter | null | undefined;
} = {}) {
  const [editor] = useLexicalComposerContext();
  const aui = useAui();
  const mainThreadId = useAuiState((s) => s.optional.threads?.mainThreadId);
  const composerText = useAuiState((s) => s.composer.text);
  const root = unstable_useTriggerPopoverRootContextOptional();

  const subscribe = useCallback(
    (listener: () => void) =>
      root ? root.subscribe(listener) : noopSubscribe(),
    [root],
  );
  const getSnapshot = useCallback(
    () => (root ? root.getTriggers() : EMPTY_TRIGGERS),
    [root],
  );

  const triggers = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const propParse = propFormatter?.parse;
  const propSerialize = propFormatter?.serialize;
  const isFormatterDisabled = propFormatter === null;
  const formatters = useMemo(
    () =>
      collectFormatters(
        triggers,
        isFormatterDisabled
          ? null
          : propParse && propSerialize
            ? { parse: propParse, serialize: propSerialize }
            : undefined,
      ),
    [triggers, propParse, propSerialize, isFormatterDisabled],
  );

  const parser = useMemo(() => composeParsers(formatters), [formatters]);

  const isSyncingFromRuntimeRef = useRef(false);
  const textDirtySinceSyncRef = useRef(false);
  const lastSyncedTextRef = useRef("");
  const lastComposerIdentityRef = useRef<ComposerIdentity | undefined>(
    undefined,
  );
  const lastAppliedParserRef = useRef(parser);
  const applyPendingParserRef = useRef(() => {});

  useEffect(() => {
    return editor.registerUpdateListener(
      ({ editorState, tags, dirtyElements, dirtyLeaves }) => {
        if (isSyncingFromRuntimeRef.current) return;
        if (tags.has(SYNC_TAG)) return;

        if (dirtyElements.size > 0 || dirtyLeaves.size > 0) {
          editorState.read(() => {
            const rootNode = $getRoot();
            let fullText = "";

            // One newline per paragraph boundary; empty paragraphs are lines
            // too.
            let lineIndex = 0;
            for (const paragraph of rootNode.getChildren()) {
              if (!$isElementNode(paragraph)) continue;
              if (lineIndex > 0) {
                fullText += "\n";
              }
              lineIndex++;
              for (const child of paragraph.getChildren()) {
                fullText += child.getTextContent();
              }
            }

            const composer = aui.composer;

            if (fullText !== lastSyncedTextRef.current) {
              textDirtySinceSyncRef.current = true;
              lastSyncedTextRef.current = fullText;
              composer.setText(fullText, { origin: "user" });
            }
          });
        }

        if (!editor.isComposing()) applyPendingParserRef.current();
      },
    );
  }, [editor, aui]);

  useEffect(() => {
    const updateComposerIdentity = (composer: typeof aui.composer) => {
      const nextIdentity = {
        composerId: getClientId(composer),
        threadId: mainThreadId,
      };
      const previousIdentity = lastComposerIdentityRef.current;
      const composerChanged =
        previousIdentity !== undefined &&
        (previousIdentity.composerId !== nextIdentity.composerId ||
          previousIdentity.threadId !== nextIdentity.threadId);
      lastComposerIdentityRef.current = nextIdentity;
      if (composerChanged) {
        editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
        editor.update(() => $getRoot().selectEnd(), {
          tag: syncHistoryMergeTags(editor),
        });
      }
      return composerChanged;
    };
    const composer = aui.composer;
    const composerChanged = updateComposerIdentity(composer);

    const applyRuntimeText = (
      runtimeText: string,
      previousParser: CompositeParser | undefined,
      parsedLines?: ParsedLines,
      historyBoundary = false,
    ) => {
      isSyncingFromRuntimeRef.current = true;
      lastSyncedTextRef.current = runtimeText;
      lastAppliedParserRef.current = parser;
      textDirtySinceSyncRef.current = false;
      syncRuntimeToLexical(
        editor,
        runtimeText,
        parser,
        previousParser,
        () => {
          isSyncingFromRuntimeRef.current = false;
        },
        parsedLines,
        historyBoundary,
      );
    };

    const tryApplyParserChange = () => {
      if (parser === lastAppliedParserRef.current) return;
      if (textDirtySinceSyncRef.current) {
        lastAppliedParserRef.current = parser;
        return;
      }
      if (editor.isComposing()) return;
      const runtimeText = lastSyncedTextRef.current;
      const editorLines = getEditorLines(editor);
      if (editorLines === undefined) return;
      const parsedLines = getParsedLines(runtimeText, parser);
      if (editorMatchesParser(editorLines, parsedLines)) {
        lastAppliedParserRef.current = parser;
        return;
      }
      if (!shouldRebuildForParser(editor, parsedLines)) return;
      applyRuntimeText(runtimeText, lastAppliedParserRef.current, parsedLines);
    };

    const initialText = composer.getState().text;
    const runtimeTextChanged = initialText !== lastSyncedTextRef.current;

    applyPendingParserRef.current = tryApplyParserChange;

    if (runtimeTextChanged) {
      applyRuntimeText(initialText, undefined, undefined, composerChanged);
    } else {
      tryApplyParserChange();
    }
  }, [editor, aui, parser, mainThreadId, composerText]);

  return null;
}
