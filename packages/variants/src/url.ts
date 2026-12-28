export type UrlState = {
  selections: Map<string, string>;
  hideUI: boolean;
  clean: boolean;
  canvas: boolean;
};

const splitList = (values: string[]) =>
  values
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);

const decode = (value: string): string => {
  const spaced = value.replaceAll("+", " ");
  try {
    return decodeURIComponent(spaced);
  } catch {
    return spaced;
  }
};

const rawVariantEntries = (search: string): string[] => {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const entries: string[] = [];
  for (const pair of query.split("&")) {
    const equals = pair.indexOf("=");
    if (equals === -1 || decode(pair.slice(0, equals)) !== "variant") continue;
    entries.push(...pair.slice(equals + 1).split(","));
  }
  return entries;
};

export const parseSearch = (search: string): UrlState => {
  const params = new URLSearchParams(search);
  const selections = new Map<string, string>();
  for (const rawEntry of rawVariantEntries(search)) {
    const entry = rawEntry.trim();
    if (!entry) continue;
    const colon = entry.indexOf(":");
    const [group, value] =
      colon === -1
        ? (() => {
            const decoded = decode(entry);
            const separator = decoded.indexOf(":");
            return separator === -1
              ? [decoded, ""]
              : [decoded.slice(0, separator), decoded.slice(separator + 1)];
          })()
        : [decode(entry.slice(0, colon)), decode(entry.slice(colon + 1))];
    if (!group || !value) continue;
    selections.set(group, value);
  }
  const flags = splitList(params.getAll("variants"));
  return {
    selections,
    hideUI: flags.includes("noui"),
    clean: flags.includes("clean"),
    canvas: flags.includes("canvas"),
  };
};

const encodeGroup = (value: string) => encodeURIComponent(value);
const encodeValue = (value: string) =>
  encodeURIComponent(value).replace(/%3A/gi, ":");

export const serializeSearch = (search: string, state: UrlState): string => {
  const params = new URLSearchParams(search);
  params.delete("variant");
  params.delete("variants");
  const parts: string[] = [];
  const rest = params.toString();
  if (rest) parts.push(rest);
  for (const [group, value] of state.selections) {
    parts.push(`variant=${encodeGroup(group)}:${encodeValue(value)}`);
  }
  const flags = [
    ...(state.hideUI ? ["noui"] : []),
    ...(state.clean ? ["clean"] : []),
    ...(state.canvas ? ["canvas"] : []),
  ];
  if (flags.length > 0) parts.push(`variants=${flags.join(",")}`);
  return parts.length > 0 ? `?${parts.join("&")}` : "";
};
