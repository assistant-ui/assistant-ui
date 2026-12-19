import { runs } from "@/lib/run";

/** Where `reconnectToStream` goes: the tree so far in one mount, then the rest of the run, or 204. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return runs.resume((await params).id);
}
