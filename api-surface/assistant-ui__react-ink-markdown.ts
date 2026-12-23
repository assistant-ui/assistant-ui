import { RenderOptions, Theme, Theme as Theme$1, ThemeName, ThemeName as ThemeName$1 } from "markdansi";

declare const MarkdownText: import("react").MemoExoticComponent<typeof MarkdownTextImpl>;

declare function MarkdownTextImpl(_param0: MarkdownTextProps): import("react").JSX.Element;

declare namespace MarkdownTextImpl {
  var displayName: string;
}

declare function MarkdownTextPrimitive(_param1: MarkdownTextPrimitiveProps): import("react").JSX.Element;

declare namespace MarkdownTextPrimitive {
  var displayName: string;
}

type MarkdownTextPrimitiveProps = Omit<MarkdownTextProps, "text"> & {
  preprocess?: ((text: string) => string) | undefined;
};

type MarkdownTextProps = {
  text: string;
  highlighter?: (code: string, lang?: string) => string;
  theme?: ThemeName$1 | Theme$1;
  width?: number;
  wrap?: boolean;
  codeBox?: boolean;
  codeGutter?: boolean;
  codeWrap?: boolean;
  hyperlinks?: boolean;
  color?: boolean;
  tableBorder?: "ascii" | "none" | "unicode";
  tablePadding?: number;
  tableDense?: boolean;
  tableTruncate?: boolean;
  tableEllipsis?: string;
  quotePrefix?: string;
  listIndent?: number;
};

type UseShikiHighlighterOptions = {
  theme?: string;
  langs?: string[];
};

declare namespace entry_root_exports {
  export { MarkdownText, MarkdownTextPrimitive, MarkdownTextPrimitiveProps, MarkdownTextProps, RenderOptions, Theme, ThemeName, UseShikiHighlighterOptions, useShikiHighlighter };
}

declare function useShikiHighlighter(options?: UseShikiHighlighterOptions): ((code: string, lang?: string) => string) | undefined;

export { entry_root_exports as entry_root };
