import "server-only";
import { cachedFetch } from "./cached-fetch";
import { STATUS_URL } from "./constants";
import { normalizeStatusState, type StatusState } from "./status-state";
import { withTimeout } from "./with-timeout";

/** Bounds how often the status host is read, at the cost of a short lag in the badge. */
const STATUS_REVALIDATE = 30;

type StatusPagePayload = {
  data?: { attributes?: { aggregate_state?: unknown } };
};

export async function getStatusState(): Promise<StatusState | null> {
  try {
    const payload = await withTimeout(
      (async () => {
        const res = await cachedFetch(
          `${STATUS_URL}/index.json`,
          STATUS_REVALIDATE,
          {
            Accept: "application/json",
          },
        );
        if (!res.ok) return null;
        return (await res.json()) as StatusPagePayload;
      })(),
    );
    return normalizeStatusState(payload?.data?.attributes?.aggregate_state);
  } catch {
    return null;
  }
}
