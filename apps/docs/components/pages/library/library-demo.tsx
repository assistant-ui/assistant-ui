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
  "design-button": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.ButtonSpecimen),
  ),
  "design-button/sizes": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.ButtonSizesSpecimen,
    ),
  ),
  "design-button/icon": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.ButtonIconSpecimen,
    ),
  ),
  "design-dropdown-menu": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.DropdownMenuSpecimen,
    ),
  ),
  "design-dropdown-menu/checklist": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.DropdownMenuChecklistSpecimen,
    ),
  ),
  "design-input": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.InputSpecimen),
  ),
  "design-input/with-button": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.InputWithButtonSpecimen,
    ),
  ),
  "design-combobox": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.ComboboxSpecimen,
    ),
  ),
  "design-combobox/groups": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.ComboboxGroupsSpecimen,
    ),
  ),
  "design-combobox/states": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.ComboboxStatesSpecimen,
    ),
  ),
  "design-switch": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.SwitchSpecimen),
  ),
  "design-switch/sizes": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.SwitchSizesSpecimen,
    ),
  ),
  "design-kbd": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.KbdSpecimen),
  ),
  "design-avatar": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.AvatarSpecimen),
  ),
  "design-avatar/sizes": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.AvatarSizesSpecimen,
    ),
  ),
  "design-avatar/badge": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.AvatarBadgeSpecimen,
    ),
  ),
  "design-skeleton": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.SkeletonSpecimen,
    ),
  ),
  "design-skeleton/card": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.SkeletonCardSpecimen,
    ),
  ),
  "design-separator": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.SeparatorSpecimen,
    ),
  ),
  "design-scrollbar": dynamic(() =>
    import("@/components/pages/docs/samples/scrollbar").then(
      (m) => m.ScrollbarSample,
    ),
  ),
  "design-callout": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.CalloutSpecimen,
    ),
  ),
  "design-callout/titled": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.CalloutTitledSpecimen,
    ),
  ),
  "design-steps": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.StepsSpecimen),
  ),
  "design-code-block": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.CodeBlockSpecimen,
    ),
  ),
  "design-code-block/bare": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.CodeBlockBareSpecimen,
    ),
  ),
  "design-command-tabs": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.CommandTabsSpecimen,
    ),
  ),
  "design-command-tabs/sync": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.CommandTabsSyncSpecimen,
    ),
  ),
  "design-table": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.TableSpecimen),
  ),
  "design-definition-list": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.DefinitionListSpecimen,
    ),
  ),
  "design-dialog": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.DialogSpecimen),
  ),
  "design-popover": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.PopoverSpecimen,
    ),
  ),
  "design-tooltip": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.TooltipSpecimen,
    ),
  ),
  "design-tooltip/icon": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.TooltipIconSpecimen,
    ),
  ),
  "design-sheet": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.SheetSpecimen),
  ),
  "design-sheet/sides": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.SheetSidesSpecimen,
    ),
  ),
  "design-toast": dynamic(() =>
    import("@/components/pages/design/specimens").then((m) => m.ToastSpecimen),
  ),
  "design-toast/types": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.ToastTypesSpecimen,
    ),
  ),
  "design-breadcrumb": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.BreadcrumbSpecimen,
    ),
  ),
  "design-breadcrumb/ellipsis": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.BreadcrumbEllipsisSpecimen,
    ),
  ),
  "design-collapsible": dynamic(() =>
    import("@/components/pages/design/specimens").then(
      (m) => m.CollapsibleSpecimen,
    ),
  ),
  "design-button/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.ButtonSpecimen,
    ),
  ),
  "design-button/sizes/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.ButtonSizesSpecimen,
    ),
  ),
  "design-button/icon/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.ButtonIconSpecimen,
    ),
  ),
  "design-dropdown-menu/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.DropdownMenuSpecimen,
    ),
  ),
  "design-dropdown-menu/checklist/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.DropdownMenuChecklistSpecimen,
    ),
  ),
  "design-input/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.InputSpecimen,
    ),
  ),
  "design-input/with-button/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.InputWithButtonSpecimen,
    ),
  ),
  "select/radix": dynamic(() =>
    import("@/components/pages/docs/samples/select.radix").then(
      (m) => m.SelectSample,
    ),
  ),
  "select/groups/radix": dynamic(() =>
    import("@/components/pages/docs/samples/select.radix").then(
      (m) => m.SelectGroupsSample,
    ),
  ),
  "select/sizes/radix": dynamic(() =>
    import("@/components/pages/docs/samples/select.radix").then(
      (m) => m.SelectSizesSample,
    ),
  ),
  "select/placeholder/radix": dynamic(() =>
    import("@/components/pages/docs/samples/select.radix").then(
      (m) => m.SelectPlaceholderSample,
    ),
  ),
  "select/disabled-items/radix": dynamic(() =>
    import("@/components/pages/docs/samples/select.radix").then(
      (m) => m.SelectDisabledItemsSample,
    ),
  ),
  "select/disabled/radix": dynamic(() =>
    import("@/components/pages/docs/samples/select.radix").then(
      (m) => m.SelectDisabledSample,
    ),
  ),
  "select/scrollable/radix": dynamic(() =>
    import("@/components/pages/docs/samples/select.radix").then(
      (m) => m.SelectScrollableSample,
    ),
  ),
  "design-combobox/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.ComboboxSpecimen,
    ),
  ),
  "design-combobox/groups/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.ComboboxGroupsSpecimen,
    ),
  ),
  "design-combobox/states/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.ComboboxStatesSpecimen,
    ),
  ),
  "design-switch/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.SwitchSpecimen,
    ),
  ),
  "design-switch/sizes/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.SwitchSizesSpecimen,
    ),
  ),
  "badge/radix": dynamic(() =>
    import("@/components/pages/docs/samples/badge.radix").then(
      (m) => m.BadgeSample,
    ),
  ),
  "badge/icons/radix": dynamic(() =>
    import("@/components/pages/docs/samples/badge.radix").then(
      (m) => m.BadgeWithIconSample,
    ),
  ),
  "badge/links/radix": dynamic(() =>
    import("@/components/pages/docs/samples/badge.radix").then(
      (m) => m.BadgeAsLinkSample,
    ),
  ),
  "badge/animated/radix": dynamic(() =>
    import("@/components/pages/docs/samples/badge.radix").then(
      (m) => m.BadgeAnimatedSample,
    ),
  ),
  "design-avatar/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.AvatarSpecimen,
    ),
  ),
  "design-avatar/sizes/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.AvatarSizesSpecimen,
    ),
  ),
  "design-avatar/badge/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.AvatarBadgeSpecimen,
    ),
  ),
  "design-separator/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.SeparatorSpecimen,
    ),
  ),
  "design-command-tabs/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.CommandTabsSpecimen,
    ),
  ),
  "design-command-tabs/sync/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.CommandTabsSyncSpecimen,
    ),
  ),
  "design-dialog/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.DialogSpecimen,
    ),
  ),
  "design-popover/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.PopoverSpecimen,
    ),
  ),
  "design-tooltip/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.TooltipSpecimen,
    ),
  ),
  "design-tooltip/icon/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.TooltipIconSpecimen,
    ),
  ),
  "design-sheet/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.SheetSpecimen,
    ),
  ),
  "design-sheet/sides/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.SheetSidesSpecimen,
    ),
  ),
  "tabs/radix": dynamic(() =>
    import("@/components/pages/docs/samples/tabs.radix").then(
      (m) => m.TabsSample,
    ),
  ),
  "tabs/variants/radix": dynamic(() =>
    import("@/components/pages/docs/samples/tabs.radix").then(
      (m) => m.TabsVariantsSample,
    ),
  ),
  "tabs/icons/radix": dynamic(() =>
    import("@/components/pages/docs/samples/tabs.radix").then(
      (m) => m.TabsWithIconsSample,
    ),
  ),
  "tabs/controlled/radix": dynamic(() =>
    import("@/components/pages/docs/samples/tabs.radix").then(
      (m) => m.TabsControlledSample,
    ),
  ),
  "tabs/links/radix": dynamic(() =>
    import("@/components/pages/docs/samples/tabs.radix").then(
      (m) => m.TabsAsLinkSample,
    ),
  ),
  "design-breadcrumb/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.BreadcrumbSpecimen,
    ),
  ),
  "design-breadcrumb/ellipsis/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.BreadcrumbEllipsisSpecimen,
    ),
  ),
  "accordion/radix": dynamic(() =>
    import("@/components/pages/docs/samples/accordion.radix").then(
      (m) => m.AccordionSample,
    ),
  ),
  "accordion/multiple/radix": dynamic(() =>
    import("@/components/pages/docs/samples/accordion.radix").then(
      (m) => m.AccordionMultipleSample,
    ),
  ),
  "accordion/icons/radix": dynamic(() =>
    import("@/components/pages/docs/samples/accordion.radix").then(
      (m) => m.AccordionWithIconsSample,
    ),
  ),
  "accordion/controlled/radix": dynamic(() =>
    import("@/components/pages/docs/samples/accordion.radix").then(
      (m) => m.AccordionControlledSample,
    ),
  ),
  "accordion/faq/radix": dynamic(() =>
    import("@/components/pages/docs/samples/accordion.radix").then(
      (m) => m.AccordionFAQSample,
    ),
  ),
  "design-collapsible/radix": dynamic(() =>
    import("@/components/pages/design/specimens.radix").then(
      (m) => m.CollapsibleSpecimen,
    ),
  ),
  "elements-collapsible-root/radix": dynamic(() =>
    import("@/registry/demos/elements/collapsible-root.radix").then(
      (m) => m.CollapsibleRootDemo,
    ),
  ),
  "elements-context-display/radix": dynamic(() =>
    import("@/registry/demos/elements/context-display.radix").then(
      (m) => m.ContextDisplayDemo,
    ),
  ),
  "message-timing/runtime/radix": dynamic(() =>
    import("@/components/demo/elements/aui/message-timing.radix").then(
      (m) => m.AuiMessageTimingDemo,
    ),
  ),
  "model-selector/runtime/radix": dynamic(() =>
    import("@/components/demo/elements/aui/model-selector.radix").then(
      (m) => m.AuiModelSelectorDemo,
    ),
  ),
  "thread-list-sidebar/radix": dynamic(() =>
    import("@/components/demo/elements/aui/thread-list-sidebar.radix").then(
      (m) => m.AuiThreadListSidebarDemo,
    ),
  ),
  "tooltip-icon-button/radix": dynamic(() =>
    import("@/components/demo/elements/aui/tooltip-icon-button.radix").then(
      (m) => m.AuiTooltipIconButtonDemo,
    ),
  ),
  "elements-attachment": dynamic(() =>
    import("@/registry/demos/elements/attachment").then(
      (m) => m.AttachmentDemo,
    ),
  ),
  "elements-attachment/radix": dynamic(() =>
    import("@/registry/demos/elements/attachment.radix").then(
      (m) => m.AttachmentDemo,
    ),
  ),
  "elements-assistant-modal": dynamic(() =>
    import("@/registry/demos/elements/assistant-modal").then(
      (m) => m.AssistantModalDemo,
    ),
  ),
  "elements-assistant-modal/radix": dynamic(() =>
    import("@/registry/demos/elements/assistant-modal.radix").then(
      (m) => m.AssistantModalDemo,
    ),
  ),
  // The MCP manager draws a random storage id, which a prerender cannot keep.
  "elements-mcp-config": dynamic(
    () =>
      import("@/registry/demos/elements/mcp-config").then(
        (m) => m.McpConfigDemo,
      ),
    { ssr: false },
  ),
  "elements-mcp-config/radix": dynamic(
    () =>
      import("@/registry/demos/elements/mcp-config.radix").then(
        (m) => m.McpConfigDemo,
      ),
    { ssr: false },
  ),
  "proposed-button": dynamic(() =>
    import("@/registry/ui/demos/button").then((m) => m.ButtonDemo),
  ),
  "proposed-button/radix": dynamic(() =>
    import("@/registry/ui/demos/button.radix").then((m) => m.ButtonDemo),
  ),
  "proposed-button/sizes": dynamic(() =>
    import("@/registry/ui/demos/button").then((m) => m.ButtonSizesDemo),
  ),
  "proposed-button/sizes/radix": dynamic(() =>
    import("@/registry/ui/demos/button.radix").then((m) => m.ButtonSizesDemo),
  ),
  "proposed-button/icon": dynamic(() =>
    import("@/registry/ui/demos/button").then((m) => m.ButtonIconDemo),
  ),
  "proposed-button/icon/radix": dynamic(() =>
    import("@/registry/ui/demos/button.radix").then((m) => m.ButtonIconDemo),
  ),
  "proposed-input": dynamic(() =>
    import("@/registry/ui/demos/input").then((m) => m.InputDemo),
  ),
  "proposed-input/radix": dynamic(() =>
    import("@/registry/ui/demos/input.radix").then((m) => m.InputDemo),
  ),
  "proposed-input/with-button": dynamic(() =>
    import("@/registry/ui/demos/input").then((m) => m.InputWithButtonDemo),
  ),
  "proposed-input/with-button/radix": dynamic(() =>
    import("@/registry/ui/demos/input.radix").then(
      (m) => m.InputWithButtonDemo,
    ),
  ),
  "proposed-switch": dynamic(() =>
    import("@/registry/ui/demos/switch").then((m) => m.SwitchDemo),
  ),
  "proposed-switch/radix": dynamic(() =>
    import("@/registry/ui/demos/switch.radix").then((m) => m.SwitchDemo),
  ),
  "proposed-switch/sizes": dynamic(() =>
    import("@/registry/ui/demos/switch").then((m) => m.SwitchSizesDemo),
  ),
  "proposed-switch/sizes/radix": dynamic(() =>
    import("@/registry/ui/demos/switch.radix").then((m) => m.SwitchSizesDemo),
  ),
  "proposed-badge": dynamic(() =>
    import("@/registry/ui/demos/badge").then((m) => m.BadgeDemo),
  ),
  "proposed-badge/radix": dynamic(() =>
    import("@/registry/ui/demos/badge.radix").then((m) => m.BadgeDemo),
  ),
  "proposed-badge/icons": dynamic(() =>
    import("@/registry/ui/demos/badge").then((m) => m.BadgeIconsDemo),
  ),
  "proposed-badge/icons/radix": dynamic(() =>
    import("@/registry/ui/demos/badge.radix").then((m) => m.BadgeIconsDemo),
  ),
  "proposed-badge/links": dynamic(() =>
    import("@/registry/ui/demos/badge").then((m) => m.BadgeLinksDemo),
  ),
  "proposed-badge/links/radix": dynamic(() =>
    import("@/registry/ui/demos/badge.radix").then((m) => m.BadgeLinksDemo),
  ),
  "proposed-badge/animated": dynamic(() =>
    import("@/registry/ui/demos/badge").then((m) => m.BadgeAnimatedDemo),
  ),
  "proposed-badge/animated/radix": dynamic(() =>
    import("@/registry/ui/demos/badge.radix").then((m) => m.BadgeAnimatedDemo),
  ),
  "proposed-avatar": dynamic(() =>
    import("@/registry/ui/demos/avatar").then((m) => m.AvatarDemo),
  ),
  "proposed-avatar/radix": dynamic(() =>
    import("@/registry/ui/demos/avatar.radix").then((m) => m.AvatarDemo),
  ),
  "proposed-avatar/sizes": dynamic(() =>
    import("@/registry/ui/demos/avatar").then((m) => m.AvatarSizesDemo),
  ),
  "proposed-avatar/sizes/radix": dynamic(() =>
    import("@/registry/ui/demos/avatar.radix").then((m) => m.AvatarSizesDemo),
  ),
  "proposed-avatar/badge": dynamic(() =>
    import("@/registry/ui/demos/avatar").then((m) => m.AvatarBadgeDemo),
  ),
  "proposed-avatar/badge/radix": dynamic(() =>
    import("@/registry/ui/demos/avatar.radix").then((m) => m.AvatarBadgeDemo),
  ),
  "proposed-skeleton": dynamic(() =>
    import("@/registry/ui/demos/skeleton").then((m) => m.SkeletonDemo),
  ),
  "proposed-skeleton/card": dynamic(() =>
    import("@/registry/ui/demos/skeleton").then((m) => m.SkeletonCardDemo),
  ),
  "proposed-separator": dynamic(() =>
    import("@/registry/ui/demos/separator").then((m) => m.SeparatorDemo),
  ),
  "proposed-separator/radix": dynamic(() =>
    import("@/registry/ui/demos/separator.radix").then((m) => m.SeparatorDemo),
  ),
  "proposed-kbd": dynamic(() =>
    import("@/registry/ui/demos/kbd").then((m) => m.KbdDemo),
  ),
  "proposed-callout": dynamic(() =>
    import("@/registry/ui/demos/callout").then((m) => m.CalloutDemo),
  ),
  "proposed-callout/titled": dynamic(() =>
    import("@/registry/ui/demos/callout").then((m) => m.CalloutTitledDemo),
  ),
  "proposed-steps": dynamic(() =>
    import("@/registry/ui/demos/steps").then((m) => m.StepsDemo),
  ),
  "proposed-code-block": dynamic(() =>
    import("@/registry/ui/demos/code-block").then((m) => m.CodeBlockDemo),
  ),
  "proposed-code-block/bare": dynamic(() =>
    import("@/registry/ui/demos/code-block").then((m) => m.CodeBlockBareDemo),
  ),
  "proposed-command-tabs": dynamic(() =>
    import("@/registry/ui/demos/command-tabs").then((m) => m.CommandTabsDemo),
  ),
  "proposed-command-tabs/radix": dynamic(() =>
    import("@/registry/ui/demos/command-tabs.radix").then(
      (m) => m.CommandTabsDemo,
    ),
  ),
  "proposed-command-tabs/sync": dynamic(() =>
    import("@/registry/ui/demos/command-tabs").then(
      (m) => m.CommandTabsSyncDemo,
    ),
  ),
  "proposed-command-tabs/sync/radix": dynamic(() =>
    import("@/registry/ui/demos/command-tabs.radix").then(
      (m) => m.CommandTabsSyncDemo,
    ),
  ),
  "proposed-table": dynamic(() =>
    import("@/registry/ui/demos/table").then((m) => m.TableDemo),
  ),
  "proposed-definition-list": dynamic(() =>
    import("@/registry/ui/demos/definition-list").then(
      (m) => m.DefinitionListDemo,
    ),
  ),
  "proposed-diff-viewer": dynamic(() =>
    import("@/registry/ui/demos/diff-viewer").then((m) => m.DiffViewerDemo),
  ),
  "proposed-diff-viewer/split": dynamic(() =>
    import("@/registry/ui/demos/diff-viewer").then(
      (m) => m.DiffViewerSplitDemo,
    ),
  ),
  "proposed-diff-viewer/view-modes": dynamic(() =>
    import("@/registry/ui/demos/diff-viewer").then(
      (m) => m.DiffViewerViewModesDemo,
    ),
  ),
  "proposed-diff-viewer/variants": dynamic(() =>
    import("@/registry/ui/demos/diff-viewer").then(
      (m) => m.DiffViewerVariantsDemo,
    ),
  ),
  "proposed-diff-viewer/sizes": dynamic(() =>
    import("@/registry/ui/demos/diff-viewer").then(
      (m) => m.DiffViewerSizesDemo,
    ),
  ),
  "proposed-dropdown-menu": dynamic(() =>
    import("@/registry/ui/demos/dropdown-menu").then((m) => m.DropdownMenuDemo),
  ),
  "proposed-dropdown-menu/radix": dynamic(() =>
    import("@/registry/ui/demos/dropdown-menu.radix").then(
      (m) => m.DropdownMenuDemo,
    ),
  ),
  "proposed-dropdown-menu/checklist": dynamic(() =>
    import("@/registry/ui/demos/dropdown-menu").then(
      (m) => m.DropdownMenuChecklistDemo,
    ),
  ),
  "proposed-dropdown-menu/checklist/radix": dynamic(() =>
    import("@/registry/ui/demos/dropdown-menu.radix").then(
      (m) => m.DropdownMenuChecklistDemo,
    ),
  ),
  "proposed-select": dynamic(() =>
    import("@/registry/ui/demos/select").then((m) => m.SelectDemo),
  ),
  "proposed-select/radix": dynamic(() =>
    import("@/registry/ui/demos/select.radix").then((m) => m.SelectDemo),
  ),
  "proposed-select/groups": dynamic(() =>
    import("@/registry/ui/demos/select").then((m) => m.SelectGroupsDemo),
  ),
  "proposed-select/groups/radix": dynamic(() =>
    import("@/registry/ui/demos/select.radix").then((m) => m.SelectGroupsDemo),
  ),
  "proposed-select/sizes": dynamic(() =>
    import("@/registry/ui/demos/select").then((m) => m.SelectSizesDemo),
  ),
  "proposed-select/sizes/radix": dynamic(() =>
    import("@/registry/ui/demos/select.radix").then((m) => m.SelectSizesDemo),
  ),
  "proposed-select/placeholder": dynamic(() =>
    import("@/registry/ui/demos/select").then((m) => m.SelectPlaceholderDemo),
  ),
  "proposed-select/placeholder/radix": dynamic(() =>
    import("@/registry/ui/demos/select.radix").then(
      (m) => m.SelectPlaceholderDemo,
    ),
  ),
  "proposed-select/disabled-items": dynamic(() =>
    import("@/registry/ui/demos/select").then((m) => m.SelectDisabledItemsDemo),
  ),
  "proposed-select/disabled-items/radix": dynamic(() =>
    import("@/registry/ui/demos/select.radix").then(
      (m) => m.SelectDisabledItemsDemo,
    ),
  ),
  "proposed-select/disabled": dynamic(() =>
    import("@/registry/ui/demos/select").then((m) => m.SelectDisabledDemo),
  ),
  "proposed-select/disabled/radix": dynamic(() =>
    import("@/registry/ui/demos/select.radix").then(
      (m) => m.SelectDisabledDemo,
    ),
  ),
  "proposed-select/scrollable": dynamic(() =>
    import("@/registry/ui/demos/select").then((m) => m.SelectScrollableDemo),
  ),
  "proposed-select/scrollable/radix": dynamic(() =>
    import("@/registry/ui/demos/select.radix").then(
      (m) => m.SelectScrollableDemo,
    ),
  ),
  "proposed-combobox": dynamic(() =>
    import("@/registry/ui/demos/combobox").then((m) => m.ComboboxDemo),
  ),
  "proposed-combobox/radix": dynamic(() =>
    import("@/registry/ui/demos/combobox.radix").then((m) => m.ComboboxDemo),
  ),
  "proposed-combobox/groups": dynamic(() =>
    import("@/registry/ui/demos/combobox").then((m) => m.ComboboxGroupsDemo),
  ),
  "proposed-combobox/groups/radix": dynamic(() =>
    import("@/registry/ui/demos/combobox.radix").then(
      (m) => m.ComboboxGroupsDemo,
    ),
  ),
  "proposed-combobox/states": dynamic(() =>
    import("@/registry/ui/demos/combobox").then((m) => m.ComboboxStatesDemo),
  ),
  "proposed-combobox/states/radix": dynamic(() =>
    import("@/registry/ui/demos/combobox.radix").then(
      (m) => m.ComboboxStatesDemo,
    ),
  ),
  "proposed-popover": dynamic(() =>
    import("@/registry/ui/demos/popover").then((m) => m.PopoverDemo),
  ),
  "proposed-popover/radix": dynamic(() =>
    import("@/registry/ui/demos/popover.radix").then((m) => m.PopoverDemo),
  ),
  "proposed-tooltip": dynamic(() =>
    import("@/registry/ui/demos/tooltip").then((m) => m.TooltipDemo),
  ),
  "proposed-tooltip/radix": dynamic(() =>
    import("@/registry/ui/demos/tooltip.radix").then((m) => m.TooltipDemo),
  ),
  "proposed-tooltip/icon": dynamic(() =>
    import("@/registry/ui/demos/tooltip").then((m) => m.TooltipIconDemo),
  ),
  "proposed-tooltip/icon/radix": dynamic(() =>
    import("@/registry/ui/demos/tooltip.radix").then((m) => m.TooltipIconDemo),
  ),
  "proposed-dialog": dynamic(() =>
    import("@/registry/ui/demos/dialog").then((m) => m.DialogDemo),
  ),
  "proposed-dialog/radix": dynamic(() =>
    import("@/registry/ui/demos/dialog.radix").then((m) => m.DialogDemo),
  ),
  "proposed-sheet": dynamic(() =>
    import("@/registry/ui/demos/sheet").then((m) => m.SheetDemo),
  ),
  "proposed-sheet/radix": dynamic(() =>
    import("@/registry/ui/demos/sheet.radix").then((m) => m.SheetDemo),
  ),
  "proposed-sheet/sides": dynamic(() =>
    import("@/registry/ui/demos/sheet").then((m) => m.SheetSidesDemo),
  ),
  "proposed-sheet/sides/radix": dynamic(() =>
    import("@/registry/ui/demos/sheet.radix").then((m) => m.SheetSidesDemo),
  ),
  "proposed-toast": dynamic(() =>
    import("@/registry/ui/demos/toast").then((m) => m.ToastDemo),
  ),
  "proposed-toast/types": dynamic(() =>
    import("@/registry/ui/demos/toast").then((m) => m.ToastTypesDemo),
  ),
  "proposed-tabs": dynamic(() =>
    import("@/registry/ui/demos/tabs").then((m) => m.TabsDemo),
  ),
  "proposed-tabs/radix": dynamic(() =>
    import("@/registry/ui/demos/tabs.radix").then((m) => m.TabsDemo),
  ),
  "proposed-tabs/variants": dynamic(() =>
    import("@/registry/ui/demos/tabs").then((m) => m.TabsVariantsDemo),
  ),
  "proposed-tabs/variants/radix": dynamic(() =>
    import("@/registry/ui/demos/tabs.radix").then((m) => m.TabsVariantsDemo),
  ),
  "proposed-tabs/icons": dynamic(() =>
    import("@/registry/ui/demos/tabs").then((m) => m.TabsWithIconsDemo),
  ),
  "proposed-tabs/icons/radix": dynamic(() =>
    import("@/registry/ui/demos/tabs.radix").then((m) => m.TabsWithIconsDemo),
  ),
  "proposed-tabs/controlled": dynamic(() =>
    import("@/registry/ui/demos/tabs").then((m) => m.TabsControlledDemo),
  ),
  "proposed-tabs/controlled/radix": dynamic(() =>
    import("@/registry/ui/demos/tabs.radix").then((m) => m.TabsControlledDemo),
  ),
  "proposed-tabs/links": dynamic(() =>
    import("@/registry/ui/demos/tabs").then((m) => m.TabsAsLinkDemo),
  ),
  "proposed-tabs/links/radix": dynamic(() =>
    import("@/registry/ui/demos/tabs.radix").then((m) => m.TabsAsLinkDemo),
  ),
  "proposed-accordion": dynamic(() =>
    import("@/registry/ui/demos/accordion").then((m) => m.AccordionDemo),
  ),
  "proposed-accordion/radix": dynamic(() =>
    import("@/registry/ui/demos/accordion.radix").then((m) => m.AccordionDemo),
  ),
  "proposed-accordion/multiple": dynamic(() =>
    import("@/registry/ui/demos/accordion").then(
      (m) => m.AccordionMultipleDemo,
    ),
  ),
  "proposed-accordion/multiple/radix": dynamic(() =>
    import("@/registry/ui/demos/accordion.radix").then(
      (m) => m.AccordionMultipleDemo,
    ),
  ),
  "proposed-accordion/icons": dynamic(() =>
    import("@/registry/ui/demos/accordion").then(
      (m) => m.AccordionWithIconsDemo,
    ),
  ),
  "proposed-accordion/icons/radix": dynamic(() =>
    import("@/registry/ui/demos/accordion.radix").then(
      (m) => m.AccordionWithIconsDemo,
    ),
  ),
  "proposed-accordion/controlled": dynamic(() =>
    import("@/registry/ui/demos/accordion").then(
      (m) => m.AccordionControlledDemo,
    ),
  ),
  "proposed-accordion/controlled/radix": dynamic(() =>
    import("@/registry/ui/demos/accordion.radix").then(
      (m) => m.AccordionControlledDemo,
    ),
  ),
  "proposed-accordion/faq": dynamic(() =>
    import("@/registry/ui/demos/accordion").then((m) => m.AccordionFAQDemo),
  ),
  "proposed-accordion/faq/radix": dynamic(() =>
    import("@/registry/ui/demos/accordion.radix").then(
      (m) => m.AccordionFAQDemo,
    ),
  ),
  "proposed-collapsible": dynamic(() =>
    import("@/registry/ui/demos/collapsible").then((m) => m.CollapsibleDemo),
  ),
  "proposed-collapsible/radix": dynamic(() =>
    import("@/registry/ui/demos/collapsible.radix").then(
      (m) => m.CollapsibleDemo,
    ),
  ),
  "proposed-breadcrumb": dynamic(() =>
    import("@/registry/ui/demos/breadcrumb").then((m) => m.BreadcrumbDemo),
  ),
  "proposed-breadcrumb/radix": dynamic(() =>
    import("@/registry/ui/demos/breadcrumb.radix").then(
      (m) => m.BreadcrumbDemo,
    ),
  ),
  "proposed-breadcrumb/ellipsis": dynamic(() =>
    import("@/registry/ui/demos/breadcrumb").then(
      (m) => m.BreadcrumbEllipsisDemo,
    ),
  ),
  "proposed-breadcrumb/ellipsis/radix": dynamic(() =>
    import("@/registry/ui/demos/breadcrumb.radix").then(
      (m) => m.BreadcrumbEllipsisDemo,
    ),
  ),
  "proposed-number-roll": dynamic(() =>
    import("@/registry/ui/demos/number-roll").then((m) => m.NumberRollDemo),
  ),
  "proposed-number-roll/compact": dynamic(() =>
    import("@/registry/ui/demos/number-roll").then(
      (m) => m.NumberRollCompactDemo,
    ),
  ),
  "proposed-number-roll/format": dynamic(() =>
    import("@/registry/ui/demos/number-roll").then(
      (m) => m.NumberRollFormatDemo,
    ),
  ),
  "proposed-number-roll/live": dynamic(() =>
    import("@/registry/ui/demos/number-roll").then((m) => m.NumberRollLiveDemo),
  ),
  "proposed-dot-matrix": dynamic(() =>
    import("@/registry/ui/demos/dot-matrix").then((m) => m.DotMatrixDemo),
  ),
  "proposed-dot-matrix/lifecycle": dynamic(() =>
    import("@/registry/ui/demos/dot-matrix").then(
      (m) => m.DotMatrixLifecycleDemo,
    ),
  ),
  "proposed-dot-matrix/inline": dynamic(() =>
    import("@/registry/ui/demos/dot-matrix").then((m) => m.DotMatrixInlineDemo),
  ),
  "proposed-dot-matrix/sizes": dynamic(() =>
    import("@/registry/ui/demos/dot-matrix").then((m) => m.DotMatrixSizesDemo),
  ),
  "proposed-scrollbar": dynamic(() =>
    import("@/registry/ui/demos/scrollbar").then((m) => m.ScrollbarDemo),
  ),
  "proposed-scrollbar/radix": dynamic(() =>
    import("@/registry/ui/demos/scrollbar.radix").then((m) => m.ScrollbarDemo),
  ),
  "proposed-direction": dynamic(() =>
    import("@/registry/ui/demos/direction").then((m) => m.DirectionDemo),
  ),
};

/** One Library preview; `demo` is its key in `LIBRARY_DEMOS` or `ELEMENT_DEMOS`. */
export function LibraryDemo({ demo }: { demo: string }) {
  const Demo = LIBRARY_DEMOS[demo] ?? ELEMENT_DEMOS[demo];
  if (!Demo) throw new Error(`Missing Library demo: ${demo}`);
  return <Demo />;
}
