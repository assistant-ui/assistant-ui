"use client";

import dynamic from "@/lib/dynamic";
import type { ComponentType } from "react";
import { ELEMENT_DEMOS } from "@/components/pages/elements/element-demos";
import { guardLazy } from "@/lib/lazy-component";

/** A docs primitive sample, at the width it has on its docs page. */
function atSampleWidth(Sample: ComponentType) {
  return function PrimitiveSample() {
    return (
      <div className="w-full max-w-2xl">
        <Sample />
      </div>
    );
  };
}

/**
 * The demos the Library adds to `ELEMENT_DEMOS`, keyed by their keys in
 * `LIBRARY_ITEM_DEMOS`. Each is its own `dynamic` import (lib/dynamic), as in
 * `element-demos.tsx`, so a preview page bundles only the demo it shows.
 */
export const LIBRARY_DEMOS: Record<string, ComponentType> = {
  select: guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectSample,
      ),
    ),
  ),
  "select/groups": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectGroupsSample,
      ),
    ),
  ),
  "select/sizes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectSizesSample,
      ),
    ),
  ),
  "select/placeholder": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectPlaceholderSample,
      ),
    ),
  ),
  "select/disabled-items": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectDisabledItemsSample,
      ),
    ),
  ),
  "select/disabled": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectDisabledSample,
      ),
    ),
  ),
  "select/scrollable": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectScrollableSample,
      ),
    ),
  ),
  tabs: guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then((m) => m.TabsSample),
    ),
  ),
  "tabs/variants": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsVariantsSample,
      ),
    ),
  ),
  "tabs/icons": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsWithIconsSample,
      ),
    ),
  ),
  "tabs/controlled": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsControlledSample,
      ),
    ),
  ),
  "tabs/links": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsAsLinkSample,
      ),
    ),
  ),
  accordion: guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionSample,
      ),
    ),
  ),
  "accordion/multiple": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionMultipleSample,
      ),
    ),
  ),
  "accordion/icons": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionWithIconsSample,
      ),
    ),
  ),
  "accordion/controlled": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionControlledSample,
      ),
    ),
  ),
  "accordion/faq": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionFAQSample,
      ),
    ),
  ),
  badge: guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/badge").then(
        (m) => m.BadgeSample,
      ),
    ),
  ),
  "badge/icons": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/badge").then(
        (m) => m.BadgeWithIconSample,
      ),
    ),
  ),
  "badge/links": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/badge").then(
        (m) => m.BadgeAsLinkSample,
      ),
    ),
  ),
  "badge/animated": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/badge").then(
        (m) => m.BadgeAnimatedSample,
      ),
    ),
  ),
  "diff-viewer": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerSample,
      ),
    ),
  ),
  "diff-viewer/split": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerSplitSample,
      ),
    ),
  ),
  "diff-viewer/view-modes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerViewModesSample,
      ),
    ),
  ),
  "diff-viewer/variants": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerVariantsSample,
      ),
    ),
  ),
  "diff-viewer/sizes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerSizesSample,
      ),
    ),
  ),
  "dot-matrix": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixSample,
      ),
    ),
  ),
  "dot-matrix/lifecycle": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixLifecycleSample,
      ),
    ),
  ),
  "dot-matrix/inline": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixInlineSample,
      ),
    ),
  ),
  "dot-matrix/sizes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixSizesSample,
      ),
    ),
  ),
  "number-roll": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollSample,
      ),
    ),
  ),
  "number-roll/compact": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollCompactSample,
      ),
    ),
  ),
  "number-roll/format": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollFormatSample,
      ),
    ),
  ),
  "number-roll/live": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollLiveSample,
      ),
    ),
  ),
  direction: guardLazy(
    dynamic(() => import("./demos/direction").then((m) => m.DirectionDemo)),
  ),
  "eve-ask-question": guardLazy(
    dynamic(() =>
      import("./demos/eve-ask-question").then((m) => m.EveAskQuestionDemo),
    ),
  ),
  "elements-collapsible-root": guardLazy(
    dynamic(() =>
      import("./demos/collapsible-root").then((m) => m.CollapsibleRootDemo),
    ),
  ),
  "elements-context-display": guardLazy(
    dynamic(() =>
      import("./demos/context-display").then((m) => m.ContextDisplayDemo),
    ),
  ),
  "elements-directive-text": guardLazy(
    dynamic(() =>
      import("./demos/directive-text").then((m) => m.DirectiveTextDemo),
    ),
  ),
  "elements-generative-markdown": guardLazy(
    dynamic(() =>
      import("./demos/generative-markdown").then(
        (m) => m.GenerativeMarkdownDemo,
      ),
    ),
  ),
  "elements-mermaid-diagram": guardLazy(
    dynamic(() =>
      import("./demos/mermaid-diagram").then((m) => m.MermaidDiagramDemo),
    ),
  ),
  "elements-reasoning": guardLazy(
    dynamic(() => import("./demos/reasoning").then((m) => m.ReasoningDemo)),
  ),
  "elements-shiki-highlighter": guardLazy(
    dynamic(() =>
      import("./demos/shiki-highlighter").then((m) => m.ShikiHighlighterDemo),
    ),
  ),
  "primitive-action-bar": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/action-bar-primitive").then((m) =>
        atSampleWidth(m.ActionBarPrimitiveSample),
      ),
    ),
  ),
  "primitive-branch-picker": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/branch-picker-primitive").then(
        (m) => atSampleWidth(m.BranchPickerPrimitiveSample),
      ),
    ),
  ),
  "primitive-chain-of-thought": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/chain-of-thought-primitive").then(
        (m) => atSampleWidth(m.ChainOfThoughtPrimitiveSample),
      ),
    ),
  ),
  "primitive-composer": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/composer-primitive").then((m) =>
        atSampleWidth(m.ComposerPrimitiveSample),
      ),
    ),
  ),
  "primitive-error": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/error-primitive").then((m) =>
        atSampleWidth(m.ErrorPrimitiveSample),
      ),
    ),
  ),
  "primitive-message": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/message-primitive").then((m) =>
        atSampleWidth(m.MessagePrimitiveSample),
      ),
    ),
  ),
  "primitive-selection-toolbar": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/selection-toolbar-primitive").then(
        (m) => atSampleWidth(m.SelectionToolbarPrimitiveSample),
      ),
    ),
  ),
  "primitive-suggestion": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/suggestion-primitive").then((m) =>
        atSampleWidth(m.SuggestionPrimitiveSample),
      ),
    ),
  ),
  "primitive-thread-list": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/thread-list-primitive").then(
        (m) => atSampleWidth(m.ThreadListPrimitiveSample),
      ),
    ),
  ),
  "primitive-thread": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/thread-primitive").then((m) =>
        atSampleWidth(m.ThreadPrimitiveSample),
      ),
    ),
  ),
};

/** One Library preview; `demo` is its key in `LIBRARY_DEMOS` or `ELEMENT_DEMOS`. */
export function LibraryDemo({ demo }: { demo: string }) {
  const Demo = LIBRARY_DEMOS[demo] ?? ELEMENT_DEMOS[demo];
  if (!Demo) throw new Error(`Missing Library demo: ${demo}`);
  return <Demo />;
}
