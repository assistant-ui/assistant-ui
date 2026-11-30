"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { ELEMENT_DEMOS } from "@/components/pages/elements/element-demos";
import { SKILL_EXAMPLES } from "@/registry/skills/_examples";

const SkillExamples = dynamic(() =>
  import("@/registry/demos/skills/skill-examples").then(
    (m) => m.SkillExamplesDemo,
  ),
);

/**
 * The demos the Library adds to `ELEMENT_DEMOS`, keyed by their keys in
 * `LIBRARY_ITEM_DEMOS`. Each is its own `next/dynamic` import, as in
 * `element-demos.tsx`, so a preview page bundles only the demo it shows.
 */
export const LIBRARY_DEMOS: Record<string, ComponentType> = {
  select: dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectSample,
    ),
  ),
  "select/groups": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectGroupsSample,
    ),
  ),
  "select/sizes": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectSizesSample,
    ),
  ),
  "select/placeholder": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectPlaceholderSample,
    ),
  ),
  "select/disabled-items": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectDisabledItemsSample,
    ),
  ),
  "select/disabled": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectDisabledSample,
    ),
  ),
  "select/scrollable": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectScrollableSample,
    ),
  ),
  tabs: dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then((m) => m.TabsSample),
  ),
  "tabs/variants": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsVariantsSample,
    ),
  ),
  "tabs/icons": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsWithIconsSample,
    ),
  ),
  "tabs/controlled": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsControlledSample,
    ),
  ),
  "tabs/links": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsAsLinkSample,
    ),
  ),
  accordion: dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionSample,
    ),
  ),
  "accordion/multiple": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionMultipleSample,
    ),
  ),
  "accordion/icons": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionWithIconsSample,
    ),
  ),
  "accordion/controlled": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionControlledSample,
    ),
  ),
  "accordion/faq": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionFAQSample,
    ),
  ),
  badge: dynamic(() =>
    import("@/components/pages/docs/samples/badge").then((m) => m.BadgeSample),
  ),
  "badge/icons": dynamic(() =>
    import("@/components/pages/docs/samples/badge").then(
      (m) => m.BadgeWithIconSample,
    ),
  ),
  "badge/links": dynamic(() =>
    import("@/components/pages/docs/samples/badge").then(
      (m) => m.BadgeAsLinkSample,
    ),
  ),
  "badge/animated": dynamic(() =>
    import("@/components/pages/docs/samples/badge").then(
      (m) => m.BadgeAnimatedSample,
    ),
  ),
  "diff-viewer": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerSample,
    ),
  ),
  "diff-viewer/split": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerSplitSample,
    ),
  ),
  "diff-viewer/view-modes": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerViewModesSample,
    ),
  ),
  "diff-viewer/variants": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerVariantsSample,
    ),
  ),
  "diff-viewer/sizes": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerSizesSample,
    ),
  ),
  "dot-matrix": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixSample,
    ),
  ),
  "dot-matrix/lifecycle": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixLifecycleSample,
    ),
  ),
  "dot-matrix/inline": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixInlineSample,
    ),
  ),
  "dot-matrix/sizes": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixSizesSample,
    ),
  ),
  "number-roll": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollSample,
    ),
  ),
  "number-roll/compact": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollCompactSample,
    ),
  ),
  "number-roll/format": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollFormatSample,
    ),
  ),
  "number-roll/live": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollLiveSample,
    ),
  ),
  direction: dynamic(() =>
    import("@/registry/demos/ui/direction").then((m) => m.DirectionDemo),
  ),
  "eve-ask-question": dynamic(() =>
    import("@/registry/demos/pages-and-backends/eve-ask-question").then(
      (m) => m.EveAskQuestionDemo,
    ),
  ),
  "ai-sdk-quick-start": dynamic(() =>
    import("@/registry/demos/pages-and-backends/ai-sdk-quick-start").then(
      (m) => m.AiSdkQuickStartDemo,
    ),
  ),
  "ai-sdk-backend": dynamic(() =>
    import("@/registry/demos/pages-and-backends/ai-sdk-backend").then(
      (m) => m.AiSdkBackendDemo,
    ),
  ),
  "ai-sdk-backend-resumable": dynamic(() =>
    import("@/registry/demos/pages-and-backends/ai-sdk-backend-resumable").then(
      (m) => m.AiSdkBackendResumableDemo,
    ),
  ),
  "eve-chat": dynamic(() =>
    import("@/registry/demos/pages-and-backends/eve-chat").then(
      (m) => m.EveChatDemo,
    ),
  ),
  "elements-attachment-state": dynamic(() =>
    import("@/registry/demos/elements/attachment-state").then(
      (m) => m.AttachmentStateDemo,
    ),
  ),
  "elements-collapsible-root": dynamic(() =>
    import("@/registry/demos/elements/collapsible-root").then(
      (m) => m.CollapsibleRootDemo,
    ),
  ),
  "elements-context-display": dynamic(() =>
    import("@/registry/demos/elements/context-display").then(
      (m) => m.ContextDisplayDemo,
    ),
  ),
  "elements-directive-text": dynamic(() =>
    import("@/registry/demos/elements/directive-text").then(
      (m) => m.DirectiveTextDemo,
    ),
  ),
  "elements-generative-markdown": dynamic(() =>
    import("@/registry/demos/elements/generative-markdown").then(
      (m) => m.GenerativeMarkdownDemo,
    ),
  ),
  "elements-mermaid-diagram": dynamic(() =>
    import("@/registry/demos/elements/mermaid-diagram").then(
      (m) => m.MermaidDiagramDemo,
    ),
  ),
  "elements-receipt-focus": dynamic(() =>
    import("@/registry/demos/elements/receipt-focus").then(
      (m) => m.ReceiptFocusDemo,
    ),
  ),
  "elements-reasoning": dynamic(() =>
    import("@/registry/demos/elements/reasoning").then((m) => m.ReasoningDemo),
  ),
  "elements-shiki-highlighter": dynamic(() =>
    import("@/registry/demos/elements/shiki-highlighter").then(
      (m) => m.ShikiHighlighterDemo,
    ),
  ),
  "elements-surfaces": dynamic(() =>
    import("@/registry/demos/elements/surfaces").then((m) => m.SurfacesDemo),
  ),
  "package-tw-shimmer": dynamic(() =>
    import("@/registry/demos/packages/tw-shimmer").then((m) => m.TwShimmerDemo),
  ),
  "package-safe-content-frame": dynamic(() =>
    import("@/registry/demos/packages/safe-content-frame").then(
      (m) => m.SafeContentFrameDemo,
    ),
  ),
  "package-generative-frame": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameDemo,
    ),
  ),
  "package-diagrammatic": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticDemo,
    ),
  ),
  "package-remote-components": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsDemo,
    ),
  ),
  "package-heat-graph": dynamic(() =>
    import("@/registry/demos/packages/heat-graph").then((m) => m.HeatGraphDemo),
  ),
  "package-react-o11y": dynamic(() =>
    import("@/registry/demos/packages/react-o11y").then((m) => m.ReactO11yDemo),
  ),
  "package-variants": dynamic(() =>
    import("@/registry/demos/packages/variants").then((m) => m.VariantsDemo),
  ),
  "package-variants/props": dynamic(() =>
    import("@/registry/demos/packages/variants").then(
      (m) => m.VariantsPropsDemo,
    ),
  ),
  "package-variants/nesting": dynamic(() =>
    import("@/registry/demos/packages/variants").then(
      (m) => m.VariantsNestingDemo,
    ),
  ),
  "package-variants/url": dynamic(() =>
    import("@/registry/demos/packages/variants").then((m) => m.VariantsUrlDemo),
  ),
  "package-variants/handoff": dynamic(() =>
    import("@/registry/demos/packages/variants").then(
      (m) => m.VariantsHandoffDemo,
    ),
  ),
  "package-variants/setup": dynamic(() =>
    import("@/registry/demos/packages/variants").then(
      (m) => m.VariantsSetupDemo,
    ),
  ),
  "package-tw-shimmer/text": dynamic(() =>
    import("@/registry/demos/packages/tw-shimmer").then(
      (m) => m.TwShimmerTextDemo,
    ),
  ),
  "package-tw-shimmer/skeleton": dynamic(() =>
    import("@/registry/demos/packages/tw-shimmer").then(
      (m) => m.TwShimmerSkeletonDemo,
    ),
  ),
  "package-tw-shimmer/timing": dynamic(() =>
    import("@/registry/demos/packages/tw-shimmer").then(
      (m) => m.TwShimmerTimingDemo,
    ),
  ),
  "package-tw-shimmer/shape": dynamic(() =>
    import("@/registry/demos/packages/tw-shimmer").then(
      (m) => m.TwShimmerShapeDemo,
    ),
  ),
  "package-tw-shimmer/motion": dynamic(() =>
    import("@/registry/demos/packages/tw-shimmer").then(
      (m) => m.TwShimmerMotionDemo,
    ),
  ),
  "package-diagrammatic/gallery": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticGalleryDemo,
    ),
  ),
  "package-diagrammatic/interaction": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticInteractionDemo,
    ),
  ),
  "package-diagrammatic/zoom": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticZoomDemo,
    ),
  ),
  "package-diagrammatic/motion": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticMotionDemo,
    ),
  ),
  "package-diagrammatic/theming": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticThemingDemo,
    ),
  ),
  "package-diagrammatic/figures": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticFiguresDemo,
    ),
  ),
  "package-diagrammatic/spec": dynamic(() =>
    import("@/registry/demos/packages/diagrammatic").then(
      (m) => m.DiagrammaticSpecDemo,
    ),
  ),
  "package-heat-graph/options": dynamic(() =>
    import("@/registry/demos/packages/heat-graph").then(
      (m) => m.HeatGraphOptionsDemo,
    ),
  ),
  "package-heat-graph/styles": dynamic(() =>
    import("@/registry/demos/packages/heat-graph").then(
      (m) => m.HeatGraphStylesDemo,
    ),
  ),
  "package-heat-graph/tooltip": dynamic(() =>
    import("@/registry/demos/packages/heat-graph").then(
      (m) => m.HeatGraphTooltipDemo,
    ),
  ),
  ...Object.fromEntries(
    Object.keys(SKILL_EXAMPLES).map((name) => [
      `skill-${name}`,
      function SkillPreview() {
        return <SkillExamples name={name} />;
      },
    ]),
  ),
  "package-react-o11y/states": dynamic(() =>
    import("@/registry/demos/packages/react-o11y").then(
      (m) => m.ReactO11yStatesDemo,
    ),
  ),
  "package-react-o11y/range": dynamic(() =>
    import("@/registry/demos/packages/react-o11y").then(
      (m) => m.ReactO11yRangeDemo,
    ),
  ),
  "package-react-o11y/tree": dynamic(() =>
    import("@/registry/demos/packages/react-o11y").then(
      (m) => m.ReactO11yTreeDemo,
    ),
  ),
  "package-react-o11y/rendering": dynamic(() =>
    import("@/registry/demos/packages/react-o11y").then(
      (m) => m.ReactO11yRenderingDemo,
    ),
  ),
  "package-remote-components/layout": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsLayoutDemo,
    ),
  ),
  "package-remote-components/callbacks": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsCallbacksDemo,
    ),
  ),
  "package-remote-components/loading": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsLoadingDemo,
    ),
  ),
  "package-remote-components/focus": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsFocusDemo,
    ),
  ),
  "package-remote-components/overlays": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsOverlaysDemo,
    ),
  ),
  "package-remote-components/theming": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsThemingDemo,
    ),
  ),
  "package-remote-components/isolation": dynamic(() =>
    import("@/registry/demos/packages/remote-components").then(
      (m) => m.RemoteComponentsIsolationDemo,
    ),
  ),
  "package-generative-frame/bridge": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameBridgeDemo,
    ),
  ),
  "package-generative-frame/theme": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameThemeDemo,
    ),
  ),
  "package-generative-frame/diagnostics": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameDiagnosticsDemo,
    ),
  ),
  "package-generative-frame/repair": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameRepairDemo,
    ),
  ),
  "package-generative-frame/security": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameSecurityDemo,
    ),
  ),
  "package-generative-frame/tools": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameToolsDemo,
    ),
  ),
  "package-generative-frame/prompts": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFramePromptsDemo,
    ),
  ),
  "package-generative-frame/spec": dynamic(() =>
    import("@/registry/demos/packages/generative-frame").then(
      (m) => m.GenerativeFrameSpecDemo,
    ),
  ),
  "package-safe-content-frame/origins": dynamic(() =>
    import("@/registry/demos/packages/safe-content-frame").then(
      (m) => m.SafeContentFrameOriginsDemo,
    ),
  ),
  "package-safe-content-frame/content": dynamic(() =>
    import("@/registry/demos/packages/safe-content-frame").then(
      (m) => m.SafeContentFrameContentDemo,
    ),
  ),
  "package-safe-content-frame/messaging": dynamic(() =>
    import("@/registry/demos/packages/safe-content-frame").then(
      (m) => m.SafeContentFrameMessagingDemo,
    ),
  ),
  "package-safe-content-frame/sandbox": dynamic(() =>
    import("@/registry/demos/packages/safe-content-frame").then(
      (m) => m.SafeContentFrameSandboxDemo,
    ),
  ),
  "package-safe-content-frame/lifecycle": dynamic(() =>
    import("@/registry/demos/packages/safe-content-frame").then(
      (m) => m.SafeContentFrameLifecycleDemo,
    ),
  ),
  "utility-elements-context-display-state": dynamic(() =>
    import("@/registry/demos/utilities/elements-context-display-state").then(
      (m) => m.ElementsContextDisplayStateDemo,
    ),
  ),
  "utility-elements-context-usage": dynamic(() =>
    import("@/registry/demos/utilities/elements-context-usage").then(
      (m) => m.ElementsContextUsageDemo,
    ),
  ),
  "utility-elements-href": dynamic(() =>
    import("@/registry/demos/utilities/elements-href").then(
      (m) => m.ElementsHrefDemo,
    ),
  ),
  "utility-elements-mcp-config-state": dynamic(() =>
    import("@/registry/demos/utilities/elements-mcp-config-state").then(
      (m) => m.ElementsMcpConfigStateDemo,
    ),
  ),
  "utility-elements-modal-size": dynamic(() =>
    import("@/registry/demos/utilities/elements-modal-size").then(
      (m) => m.ElementsModalSizeDemo,
    ),
  ),
  "utility-elements-model-selection": dynamic(() =>
    import("@/registry/demos/utilities/elements-model-selection").then(
      (m) => m.ElementsModelSelectionDemo,
    ),
  ),
  "utility-elements-range": dynamic(() =>
    import("@/registry/demos/utilities/elements-range").then(
      (m) => m.ElementsRangeDemo,
    ),
  ),
  "utility-elements-task": dynamic(() =>
    import("@/registry/demos/utilities/elements-task").then(
      (m) => m.ElementsTaskDemo,
    ),
  ),
  "utility-elements-tokens": dynamic(() =>
    import("@/registry/demos/utilities/elements-tokens").then(
      (m) => m.ElementsTokensDemo,
    ),
  ),
  "utility-generative-ui-style": dynamic(() =>
    import("@/registry/demos/utilities/generative-ui-style").then(
      (m) => m.GenerativeUiStyleDemo,
    ),
  ),
  "utility-shimmer-style": dynamic(() =>
    import("@/registry/demos/utilities/shimmer-style").then(
      (m) => m.ShimmerStyleDemo,
    ),
  ),
  "utility-use-attachment-src": dynamic(() =>
    import("@/registry/demos/utilities/use-attachment-src").then(
      (m) => m.UseAttachmentSrcDemo,
    ),
  ),
  "utility-use-copy-to-clipboard": dynamic(() =>
    import("@/registry/demos/utilities/use-copy-to-clipboard").then(
      (m) => m.UseCopyToClipboardDemo,
    ),
  ),
  "utility-utils": dynamic(() =>
    import("@/registry/demos/utilities/utils").then((m) => m.UtilsDemo),
  ),
  "primitive-action-bar": dynamic(() =>
    import("@/registry/demos/primitives/action-bar").then(
      (m) => m.ActionBarPrimitiveDemo,
    ),
  ),
  "primitive-action-bar/autohide": dynamic(() =>
    import("@/registry/demos/primitives/action-bar").then(
      (m) => m.ActionBarAutohidePrimitiveDemo,
    ),
  ),
  "primitive-assistant-modal": dynamic(() =>
    import("@/registry/demos/primitives/assistant-modal").then(
      (m) => m.AssistantModalPrimitiveDemo,
    ),
  ),
  "primitive-attachment": dynamic(() =>
    import("@/registry/demos/primitives/attachment").then(
      (m) => m.AttachmentPrimitiveDemo,
    ),
  ),
  "primitive-branch-picker": dynamic(() =>
    import("@/registry/demos/primitives/branch-picker").then(
      (m) => m.BranchPickerPrimitiveDemo,
    ),
  ),
  "primitive-chain-of-thought": dynamic(() =>
    import("@/registry/demos/primitives/chain-of-thought").then(
      (m) => m.ChainOfThoughtPrimitiveDemo,
    ),
  ),
  "primitive-composer": dynamic(() =>
    import("@/registry/demos/primitives/composer").then(
      (m) => m.ComposerPrimitiveDemo,
    ),
  ),
  "primitive-composer/dictation": dynamic(() =>
    import("@/registry/demos/primitives/composer").then(
      (m) => m.ComposerDictationPrimitiveDemo,
    ),
  ),
  "primitive-composer/triggers": dynamic(() =>
    import("@/registry/demos/primitives/composer").then(
      (m) => m.ComposerTriggersPrimitiveDemo,
    ),
  ),
  "primitive-error": dynamic(() =>
    import("@/registry/demos/primitives/error").then(
      (m) => m.ErrorPrimitiveDemo,
    ),
  ),
  "primitive-message": dynamic(() =>
    import("@/registry/demos/primitives/message").then(
      (m) => m.MessagePrimitiveDemo,
    ),
  ),
  "primitive-message/grouped": dynamic(() =>
    import("@/registry/demos/primitives/message").then(
      (m) => m.MessageGroupedPrimitiveDemo,
    ),
  ),
  "primitive-selection-toolbar": dynamic(() =>
    import("@/registry/demos/primitives/selection-toolbar").then(
      (m) => m.SelectionToolbarPrimitiveDemo,
    ),
  ),
  "primitive-suggestion": dynamic(() =>
    import("@/registry/demos/primitives/suggestion").then(
      (m) => m.SuggestionPrimitiveDemo,
    ),
  ),
  "primitive-thread-list": dynamic(() =>
    import("@/registry/demos/primitives/thread-list").then(
      (m) => m.ThreadListPrimitiveDemo,
    ),
  ),
  "primitive-thread": dynamic(() =>
    import("@/registry/demos/primitives/thread").then(
      (m) => m.ThreadPrimitiveDemo,
    ),
  ),
  "primitive-thread/load-earlier": dynamic(() =>
    import("@/registry/demos/primitives/thread").then(
      (m) => m.ThreadLoadEarlierPrimitiveDemo,
    ),
  ),
};

/** One Library preview; `demo` is its key in `LIBRARY_DEMOS` or `ELEMENT_DEMOS`. */
export function LibraryDemo({ demo }: { demo: string }) {
  const Demo = LIBRARY_DEMOS[demo] ?? ELEMENT_DEMOS[demo];
  if (!Demo) throw new Error(`Missing Library demo: ${demo}`);
  return <Demo />;
}
