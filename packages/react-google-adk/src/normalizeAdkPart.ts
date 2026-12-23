import { isRecord } from "@assistant-ui/core/internal";

const renameField = (
  fields: Record<string, unknown>,
  from: string,
  to: string,
) => {
  if (!(from in fields)) return;
  if (!(to in fields)) fields[to] = fields[from];
  delete fields[from];
};

export const normalizeAdkPart = (
  part: Record<string, unknown>,
): Record<string, unknown> => {
  const result = { ...part };
  renameField(result, "function_call", "functionCall");
  renameField(result, "function_response", "functionResponse");
  renameField(result, "inline_data", "inlineData");
  renameField(result, "file_data", "fileData");
  renameField(result, "executable_code", "executableCode");
  renameField(result, "code_execution_result", "codeExecutionResult");
  for (const key of ["functionCall", "functionResponse"]) {
    const fn = result[key];
    if (fn === undefined) continue;
    if (!isRecord(fn) || typeof fn.name !== "string" || !fn.name)
      delete result[key];
  }
  if (isRecord(result.inlineData)) {
    const data = { ...result.inlineData };
    renameField(data, "mime_type", "mimeType");
    renameField(data, "display_name", "displayName");
    if (typeof data.data === "string")
      data.data = data.data.replaceAll("-", "+").replaceAll("_", "/");
    result.inlineData = data;
  }
  if (isRecord(result.fileData)) {
    const data = { ...result.fileData };
    renameField(data, "mime_type", "mimeType");
    renameField(data, "file_uri", "fileUri");
    renameField(data, "display_name", "displayName");
    result.fileData = data;
  }
  return result;
};
