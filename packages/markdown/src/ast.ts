/**
 * The zero-based source lines a block spans, `end` exclusive.
 *
 * Experimental: any release can change it.
 */
export type LineRange = {
  start: number;
  end: number;
};

/** Experimental: any release can change it. */
export type RootNode = {
  type: "root";
  children: BlockNode[];
  /** The footnotes the text references, in the order of their numbers; parsed only by a tokenizer with footnotes on. */
  footnotes?: FootnoteDefinitionNode[];
};

/** A GFM footnote (`[^1]: note`), drawn apart from the blocks around it. */
export type FootnoteDefinitionNode = {
  type: "footnoteDefinition";
  /** The label, lowercased and URL-encoded, as GFM names the note's element ids. */
  id: string;
  /** How many references point at it. */
  references: number;
  children: BlockNode[];
};

/** Experimental: any release can change it. */
export type ParagraphNode = {
  type: "paragraph";
  children: InlineNode[];
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type HeadingNode = {
  type: "heading";
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  children: InlineNode[];
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type ThematicBreakNode = {
  type: "thematicBreak";
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type BlockquoteNode = {
  type: "blockquote";
  children: BlockNode[];
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type ListNode = {
  type: "list";
  ordered: boolean;
  /** The number of the first item, present on an ordered list. */
  start?: number;
  /** A tight list renders the paragraphs of its items without paragraph wrappers. */
  tight: boolean;
  children: ListItemNode[];
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type ListItemNode = {
  type: "listItem";
  /** Present on a task list item, whose marker is removed from its first paragraph. */
  checked?: boolean;
  children: BlockNode[];
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type CodeBlockNode = {
  type: "codeBlock";
  /** The first word of a fenced block's info string. */
  lang?: string;
  /** The rest of a fenced block's info string. */
  meta?: string;
  value: string;
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type MathBlockNode = {
  type: "mathBlock";
  /** The TeX source between the delimiters. */
  value: string;
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type HtmlBlockNode = {
  type: "htmlBlock";
  value: string;
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type TableAlign = "left" | "center" | "right" | null;

/** Experimental: any release can change it. */
export type TableNode = {
  type: "table";
  /** The alignment of each column. */
  align: TableAlign[];
  /** The header row followed by the body rows. */
  children: TableRowNode[];
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type TableRowNode = {
  type: "tableRow";
  children: TableCellNode[];
  lines: LineRange;
};

/** Experimental: any release can change it. */
export type TableCellNode = {
  type: "tableCell";
  children: InlineNode[];
};

/** Experimental: any release can change it. */
export type TextNode = {
  type: "text";
  value: string;
};

/** Experimental: any release can change it. */
export type EmphasisNode = {
  type: "emphasis";
  children: InlineNode[];
};

/** Experimental: any release can change it. */
export type StrongNode = {
  type: "strong";
  children: InlineNode[];
};

/** Experimental: any release can change it. */
export type StrikethroughNode = {
  type: "strikethrough";
  children: InlineNode[];
};

/** Experimental: any release can change it. */
export type CodeSpanNode = {
  type: "codeSpan";
  value: string;
};

/** Experimental: any release can change it. */
export type MathInlineNode = {
  type: "mathInline";
  /** The TeX source between the delimiters. */
  value: string;
  /** Written with `$$` or `\[`, so it renders in display style inside the line. */
  display: boolean;
};

/** Experimental: any release can change it. */
export type LinkNode = {
  type: "link";
  url: string;
  title?: string;
  /** Present on a footnote reference (`[^1]`), which links to its note and shows the note's number. */
  footnote?: {
    id: string;
    number: number;
    /** Which reference to the note this is, from 1. */
    occurrence: number;
  };
  children: InlineNode[];
};

/** Experimental: any release can change it. */
export type ImageNode = {
  type: "image";
  url: string;
  title?: string;
  /** The plain text of the image description. */
  alt: string;
};

/** Experimental: any release can change it. */
export type HtmlInlineNode = {
  type: "htmlInline";
  value: string;
};

/** Experimental: any release can change it. */
export type HardBreakNode = {
  type: "hardBreak";
};

/** Experimental: any release can change it. */
export type SoftBreakNode = {
  type: "softBreak";
};

/** Experimental: any release can change it. */
export type BlockNode =
  | ParagraphNode
  | HeadingNode
  | ThematicBreakNode
  | BlockquoteNode
  | ListNode
  | CodeBlockNode
  | MathBlockNode
  | HtmlBlockNode
  | TableNode;

/** Experimental: any release can change it. */
export type InlineNode =
  | TextNode
  | EmphasisNode
  | StrongNode
  | StrikethroughNode
  | CodeSpanNode
  | MathInlineNode
  | LinkNode
  | ImageNode
  | HtmlInlineNode
  | HardBreakNode
  | SoftBreakNode;

/** Experimental: any release can change it. */
export type MarkdownNode =
  | RootNode
  | BlockNode
  | ListItemNode
  | TableRowNode
  | TableCellNode
  | InlineNode;
