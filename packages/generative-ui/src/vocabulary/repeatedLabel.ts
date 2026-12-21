const MAX_REPEATED_LABEL_LENGTH = 100;

/**
 * Shortens a label that every cell or point under it repeats in its own text,
 * so that text grows with the data and not with the label's length times it.
 */
export const repeatedLabel = (label: string): string =>
  label.length > MAX_REPEATED_LABEL_LENGTH
    ? `${label.slice(0, MAX_REPEATED_LABEL_LENGTH)}…`
    : label;
