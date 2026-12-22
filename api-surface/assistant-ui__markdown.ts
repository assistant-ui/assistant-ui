import { ElementContent } from "hast";

import { ComponentType, FC, ReactNode } from "react";

import { Component } from "vue";

type BlockNode = ParagraphNode | HeadingNode | ThematicBreakNode | BlockquoteNode | ListNode | CodeBlockNode | MathBlockNode | HtmlBlockNode | TableNode;

type BlockquoteNode = {
  type: "blockquote";
  children: BlockNode[];
  lines: LineRange;
};

type CodeBlockNode = {
  type: "codeBlock";
  lang?: string;
  meta?: string;
  value: string;
  lines: LineRange;
};

type CodeSpanNode = {
  type: "codeSpan";
  value: string;
};

type EmphasisNode = {
  type: "emphasis";
  children: InlineNode[];
};

type FootnoteDefinitionNode = {
  type: "footnoteDefinition";
  id: string;
  references: number;
  children: BlockNode[];
};

type HardBreakNode = {
  type: "hardBreak";
};

type HeadingNode = {
  type: "heading";
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  children: InlineNode[];
  lines: LineRange;
};

type HtmlBlockNode = {
  type: "htmlBlock";
  value: string;
  lines: LineRange;
};

type HtmlInlineNode = {
  type: "htmlInline";
  value: string;
};

type ImageNode = {
  type: "image";
  url: string;
  title?: string;
  alt: string;
};

type InlineNode = TextNode | EmphasisNode | StrongNode | StrikethroughNode | CodeSpanNode | MathInlineNode | LinkNode | ImageNode | HtmlInlineNode | HardBreakNode | SoftBreakNode;

type LineRange = {
  start: number;
  end: number;
};

type LinkNode = {
  type: "link";
  url: string;
  title?: string;
  footnote?: {
    id: string;
    number: number;
    occurrence: number;
  };
  children: InlineNode[];
};

type ListItemNode = {
  type: "listItem";
  checked?: boolean;
  children: BlockNode[];
  lines: LineRange;
};

type ListNode = {
  type: "list";
  ordered: boolean;
  start?: number;
  tight: boolean;
  children: ListItemNode[];
  lines: LineRange;
};

declare const Markdown: import("vue").DefineSetupFnComponent<MarkdownProps, {}, {}, MarkdownProps & {}, import("vue").PublicProps>;

declare const Markdown$1: FC<MarkdownProps$1>;

declare const Markdown$2: FC<MarkdownProps$2>;

declare const Markdown$3: FC<MarkdownProps$3>;

type MarkdownComponentProps<Type extends RenderedNode["type"] = RenderedNode["type"]> = {
  node: Extract<RenderedNode, {
    type: Type;
  }>;
};

type MarkdownComponentProps$1<Type extends RenderedNode$1["type"] = RenderedNode$1["type"]> = {
  node: Extract<RenderedNode$1, {
    type: Type;
  }>;
  children?: ReactNode;
};

type MarkdownComponentProps$2<Type extends RenderedNode$2["type"] = RenderedNode$2["type"]> = {
  node: Extract<RenderedNode$2, {
    type: Type;
  }>;
  children?: ReactNode;
};

type MarkdownComponentProps$3<Type extends RenderedNode$3["type"] = RenderedNode$3["type"]> = {
  node: Extract<RenderedNode$3, {
    type: Type;
  }>;
  children?: ReactNode;
};

type MarkdownComponents = {
  [Type in RenderedNode["type"]]?: Component<MarkdownComponentProps<Type>> | undefined;
};

type MarkdownComponents$1 = {
  [Type in RenderedNode$1["type"]]?: ComponentType<MarkdownComponentProps$1<Type>> | undefined;
};

type MarkdownComponents$2 = {
  [Type in RenderedNode$2["type"]]?: ComponentType<MarkdownComponentProps$2<Type>> | undefined;
};

type MarkdownComponents$3 = {
  [Type in RenderedNode$3["type"]]?: ComponentType<MarkdownComponentProps$3<Type>> | undefined;
};

type MarkdownHastOptions = {
  allowUrl?: (url: string) => boolean;
  idPrefix?: string;
};

type MarkdownHastSession = {
  update(text: string, options?: MarkdownSessionUpdateOptions): MarkdownHastUpdate;
};

type MarkdownHastUpdate = {
  children: ElementContent[];
  fresh: ElementContent[];
};

type MarkdownNode = RootNode | BlockNode | ListItemNode | TableRowNode | TableCellNode | InlineNode;

type MarkdownProps = {
  text: string;
  final?: boolean | undefined;
  components?: MarkdownComponents | undefined;
};

type MarkdownProps$1 = {
  text: string;
  final?: boolean | undefined;
  components?: MarkdownComponents$1 | undefined;
};

type MarkdownProps$2 = {
  text: string;
  final?: boolean | undefined;
  components?: MarkdownComponents$2 | undefined;
};

type MarkdownProps$3 = {
  text: string;
  final?: boolean | undefined;
  components?: MarkdownComponents$3 | undefined;
};

type MarkdownSession = {
  update(text: string, options?: MarkdownSessionUpdateOptions): RootNode;
};

type MarkdownSessionUpdateOptions = {
  final?: boolean;
};

type MathBlockNode = {
  type: "mathBlock";
  value: string;
  lines: LineRange;
};

type MathInlineNode = {
  type: "mathInline";
  value: string;
  display: boolean;
};

type ParagraphNode = {
  type: "paragraph";
  children: InlineNode[];
  lines: LineRange;
};

type RenderedNode = Exclude<MarkdownNode, {
  type: "root" | "tableCell" | "tableRow";
}>;

type RenderedNode$1 = Exclude<MarkdownNode, {
  type: "root" | "tableCell" | "tableRow";
}>;

type RenderedNode$2 = Exclude<MarkdownNode, {
  type: "root" | "tableCell" | "tableRow";
}>;

type RenderedNode$3 = Exclude<MarkdownNode, {
  type: "root" | "tableCell" | "tableRow";
}>;

type RootNode = {
  type: "root";
  children: BlockNode[];
  footnotes?: FootnoteDefinitionNode[];
};

type SoftBreakNode = {
  type: "softBreak";
};

type StrikethroughNode = {
  type: "strikethrough";
  children: InlineNode[];
};

type StrongNode = {
  type: "strong";
  children: InlineNode[];
};

type TableAlign = "left" | "center" | "right" | null;

type TableCellNode = {
  type: "tableCell";
  children: InlineNode[];
};

type TableNode = {
  type: "table";
  align: TableAlign[];
  children: TableRowNode[];
  lines: LineRange;
};

type TableRowNode = {
  type: "tableRow";
  children: TableCellNode[];
  lines: LineRange;
};

type TextNode = {
  type: "text";
  value: string;
};

type ThematicBreakNode = {
  type: "thematicBreak";
  lines: LineRange;
};

declare const createMarkdownHastSession: (options?: MarkdownHastOptions) => MarkdownHastSession;

declare const createMarkdownSession: () => MarkdownSession;

declare namespace entry_hast_exports {
  export { MarkdownHastOptions, MarkdownHastSession, MarkdownHastUpdate, createMarkdownHastSession, markdownToHast };
}

declare namespace entry_root_exports {
  export { BlockNode, BlockquoteNode, CodeBlockNode, CodeSpanNode, EmphasisNode, HardBreakNode, HeadingNode, HtmlBlockNode, HtmlInlineNode, ImageNode, InlineNode, LineRange, LinkNode, ListItemNode, ListNode, MarkdownNode, MarkdownSession, MarkdownSessionUpdateOptions, MathBlockNode, MathInlineNode, ParagraphNode, RootNode, SoftBreakNode, StrikethroughNode, StrongNode, TableAlign, TableCellNode, TableNode, TableRowNode, TextNode, ThematicBreakNode, createMarkdownSession, parseMarkdown };
}

declare namespace entry_ink_exports {
  export { Markdown$3 as Markdown, MarkdownComponentProps$3 as MarkdownComponentProps, MarkdownComponents$3 as MarkdownComponents, MarkdownProps$3 as MarkdownProps };
}

declare const markdownToHast: (text: string, options?: MarkdownHastOptions) => ElementContent[];

declare const parseMarkdown: (source: string) => RootNode;

declare namespace entry_react_exports {
  export { Markdown$1 as Markdown, MarkdownComponentProps$1 as MarkdownComponentProps, MarkdownComponents$1 as MarkdownComponents, MarkdownProps$1 as MarkdownProps };
}

declare namespace entry_react_native_exports {
  export { Markdown$2 as Markdown, MarkdownComponentProps$2 as MarkdownComponentProps, MarkdownComponents$2 as MarkdownComponents, MarkdownProps$2 as MarkdownProps };
}

declare namespace entry_vue_exports {
  export { Markdown, MarkdownComponentProps, MarkdownComponents, MarkdownProps };
}

export { entry_hast_exports as entry_hast, entry_ink_exports as entry_ink, entry_react_exports as entry_react, entry_react_native_exports as entry_react_native, entry_root_exports as entry_root, entry_vue_exports as entry_vue };
