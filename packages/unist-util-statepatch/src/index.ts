export { applyStatepatch } from "./apply.ts";
export { diffTrees, type DiffOptions } from "./diff.ts";
export {
  fromStatepatchPath,
  indexPath,
  keyPath,
  nodeAt,
  toStatepatchPath,
} from "./path.ts";
export { appendText, insertChild, setField } from "./produce.ts";
export type { MountOp, StatepatchOp, StatepatchPath } from "./types.ts";
