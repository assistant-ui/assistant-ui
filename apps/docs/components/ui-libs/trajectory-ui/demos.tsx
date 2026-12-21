import {
  highlight,
  toTree,
  type TrajectoryNode,
} from "@assistant-ui/trajectory/tree";
import { KITCHEN_SINK } from "./kitchen-sink";
import { TranscriptView } from "./transcript-view";

let kitchenSink: Promise<TrajectoryNode> | undefined;

const kitchenSinkTree = () => {
  kitchenSink ??= highlight(toTree(KITCHEN_SINK)!).catch((error: unknown) => {
    kitchenSink = undefined;
    throw error;
  });
  return kitchenSink;
};

export async function TranscriptDemo() {
  return <TranscriptView tree={await kitchenSinkTree()} />;
}
