import { ElementContent } from "hast";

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
  export { BlockNode, BlockquoteNode, CodeBlockNode, CodeSpanNode, EmphasisNode, FootnoteDefinitionNode, HardBreakNode, HeadingNode, HtmlBlockNode, HtmlInlineNode, ImageNode, InlineNode, LineRange, LinkNode, ListItemNode, ListNode, MarkdownNode, MarkdownSession, MarkdownSessionUpdateOptions, MathBlockNode, MathInlineNode, ParagraphNode, RootNode, SoftBreakNode, StrikethroughNode, StrongNode, TableAlign, TableCellNode, TableNode, TableRowNode, TextNode, ThematicBreakNode, createMarkdownSession, parseMarkdown, plainText };
}

declare const markdownToHast: (text: string, options?: MarkdownHastOptions) => ElementContent[];

declare const parseMarkdown: (source: string) => RootNode;

declare const plainText: (nodes: readonly InlineNode[], options?: {
  html?: boolean;
}) => string;

export { entry_hast_exports as entry_hast, entry_root_exports as entry_root };
