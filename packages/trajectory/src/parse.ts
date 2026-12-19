import type {
  DocumentMeta,
  ExtensionRecord,
  SessionRecord,
  Step,
  Trajectory,
  TrajectoryDocument,
  TrajectoryWithSteps,
} from "./types.ts";

/** The `schema_version` of a document in this format. */
export const TRAJECTORY_SCHEMA_VERSION = "trajectory-v1";

/**
 * Integer fields a Proto3 JSON encoder may write as decimal strings, which
 * readers accept.
 */
const INTEGER_FIELDS = new Set([
  "step_id",
  "first_step_id",
  "parent_step_id",
  "step_count",
  "trajectory_depth",
  "step_id_start",
  "step_id_end",
  "tokens_before",
  "tokens_after",
  "input_tokens",
  "output_tokens",
  "cache_read_tokens",
  "cache_write_tokens",
  "reasoning_tokens",
  "total_input_tokens",
  "total_output_tokens",
  "total_cache_read_tokens",
  "total_cache_write_tokens",
  "total_reasoning_tokens",
  "total_steps",
  "total_llm_calls",
  "duration_ms",
  "time_to_first_token_ms",
  "total_duration_ms",
  "context_window_tokens",
  "reasoning_budget",
  "exit_code",
  "line_start",
  "line_end",
  "lines_added",
  "lines_deleted",
  "retry_count",
  "size_bytes",
  "original_bytes",
  "seq",
]);

/**
 * Fields whose value is the producer's own JSON (tool arguments, extension
 * payloads, schemas), where a key that happens to share a schema field's name
 * is not that field and keeps its value as written.
 */
const FREE_FORM_FIELDS = new Set([
  "arguments",
  "extensions",
  "data",
  "parameters",
  "input_schema",
  "output_schema",
  "annotations",
  "sandbox",
  "manifest",
]);

function reviveIntegers(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) reviveIntegers(item);
    return;
  }
  if (!isObject(value)) return;
  for (const [key, field] of Object.entries(value)) {
    if (FREE_FORM_FIELDS.has(key)) continue;
    if (
      typeof field === "string" &&
      INTEGER_FIELDS.has(key) &&
      /^-?\d+$/.test(field)
    ) {
      value[key] = Number(field);
    } else {
      reviveIntegers(field);
    }
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isAtifVersion = (version: string) => version.startsWith("ATIF-v2.");

function parseDocument(
  text: string,
  accepts: (version: string) => boolean,
  expected: string,
): TrajectoryDocument {
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  const rows: unknown[] = [];
  for (const [index, line] of lines.entries()) {
    try {
      rows.push(JSON.parse(line));
    } catch (error) {
      if (index === lines.length - 1 && index > 0) break;
      throw new Error(`Trajectory line ${index + 1} is not JSON`, {
        cause: error,
      });
    }
  }

  reviveIntegers(rows);
  const [first, ...body] = rows;
  const meta =
    isObject(first) && first["type"] === "meta" ? first["meta"] : undefined;
  if (!isObject(meta) || typeof meta["schema_version"] !== "string") {
    throw new Error("Trajectory document has no meta row on line 1");
  }
  if (!accepts(meta["schema_version"])) {
    throw new Error(
      `Unsupported schema version ${meta["schema_version"]} (expected ${expected})`,
    );
  }
  if (meta["document_type"] !== "trajectories") {
    throw new Error(
      `Expected a "trajectories" document, got "${String(meta["document_type"])}"`,
    );
  }

  const document: TrajectoryDocument = {
    meta: meta as unknown as DocumentMeta,
    trajectories: [],
  };
  const byId = new Map<string, TrajectoryWithSteps>();
  const trajectoryFor = (id: string, sessionId: unknown) => {
    let entry = byId.get(id);
    if (!entry) {
      entry = {
        type: "trajectory",
        trajectory_id: id,
        trajectory: {},
        steps: [],
      };
      if (typeof sessionId === "string") entry.session_id = sessionId;
      byId.set(id, entry);
      document.trajectories.push(entry);
    }
    return entry;
  };

  for (const row of body) {
    if (!isObject(row)) continue;
    const trajectoryId = row["trajectory_id"];
    switch (row["type"]) {
      case "session":
        if (typeof row["session_id"] === "string" && isObject(row["session"])) {
          (document.sessions ??= []).push(row as unknown as SessionRecord);
        }
        break;
      case "trajectory":
        if (typeof trajectoryId === "string" && isObject(row["trajectory"])) {
          trajectoryFor(trajectoryId, row["session_id"]).trajectory = row[
            "trajectory"
          ] as Trajectory;
        }
        break;
      case "step":
        if (typeof trajectoryId === "string" && isObject(row["step"])) {
          trajectoryFor(trajectoryId, row["session_id"]).steps.push(
            row["step"] as unknown as Step,
          );
        }
        break;
      case "extension":
        if (isObject(row["extension"])) {
          (document.extensions ??= []).push(row as unknown as ExtensionRecord);
        }
        break;
    }
  }

  for (const entry of document.trajectories) {
    entry.steps.sort((a, b) => (a.step_id ?? 0) - (b.step_id ?? 0));
  }
  return document;
}

/**
 * Reads a `"trajectories"` document (JSON lines) into its in-memory form.
 *
 * Line 1 must be the `meta` row, with schema version `trajectory-v1` or an
 * ATIF v2 version (`ATIF-v2.x`), whose documents share this shape. Unknown row
 * types are skipped, steps may arrive interleaved, and an unparseable last
 * line (a write cut short) is dropped. An `"events"` stream has to be
 * consolidated first.
 */
export const parseTrajectory = (text: string): TrajectoryDocument =>
  parseDocument(
    text,
    (version) =>
      version === TRAJECTORY_SCHEMA_VERSION || isAtifVersion(version),
    `${TRAJECTORY_SCHEMA_VERSION} or ATIF-v2.x`,
  );

/**
 * Reads an ATIF v2 file (`.atif.jsonl`, schema version `ATIF-v2.x`) as a
 * `trajectory-v1` document, by the same rules as `parseTrajectory`. It refuses
 * any other schema version.
 */
export function readAtif(text: string): TrajectoryDocument {
  const document = parseDocument(text, isAtifVersion, "ATIF-v2.x");
  document.meta.schema_version = TRAJECTORY_SCHEMA_VERSION;
  return document;
}
