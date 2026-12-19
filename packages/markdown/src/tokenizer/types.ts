import type { BlockNode, FootnoteDefinitionNode } from "../ast";

export type TokenizeResult = {
  blocks: BlockNode[];
  /** A link reference or footnote definition can turn text in any other block into a link. */
  hasReferenceDefinitions: boolean;
  /** The footnotes referenced, in the order of their numbers. */
  footnotes?: FootnoteDefinitionNode[];
};

export type Tokenizer = {
  parse(source: string): TokenizeResult;
};
