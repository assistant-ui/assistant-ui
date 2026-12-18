/**
 * `text` made safe to show on a terminal: each control character and each bidirectional control is written out as a
 * `\uXXXX` escape. A terminal obeys these characters, so an escape sequence or a carriage return could otherwise erase
 * or overwrite what is displayed. Newlines and tabs are the layout itself and pass through.
 */
export const printable = (text: string): string =>
  text.replace(
    /(?![\n\t])[\p{Cc}\p{Bidi_Control}]/gu,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
