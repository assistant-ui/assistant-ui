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

/**
 * What the CLI writes for a folded command. On a terminal control characters would be carried out instead of read, so
 * they are shown as escapes there, with a notice; piped output is still the command itself.
 */
export const output = (
  folded: string,
  isTerminal: boolean | undefined,
): { stdout: string; stderr: string } => {
  const shown = isTerminal ? printable(folded) : folded;
  return {
    stdout: `${shown}\n`,
    stderr:
      shown === folded
        ? ""
        : "cmdfold: control characters in the command are shown as \\uXXXX\n",
  };
};
