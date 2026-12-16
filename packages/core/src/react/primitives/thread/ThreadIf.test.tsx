// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { AuiProvider, useAui } from "@assistant-ui/store";
import { afterEach, expect, it } from "vitest";
import { ExternalThread } from "../../../store/clients/external-thread";
import { ThreadIf } from "./ThreadIf";

function Thread({ running, loading }: { running: boolean; loading: boolean }) {
  const aui = useAui({
    thread: ExternalThread({
      messages: [],
      isRunning: running,
      isLoading: loading,
    }),
  });
  return (
    <AuiProvider value={aui}>
      <ThreadIf>always</ThreadIf>
      <ThreadIf empty> empty</ThreadIf>
      <ThreadIf empty={false}> nonempty</ThreadIf>
      <ThreadIf running> running</ThreadIf>
      <ThreadIf running={false}> idle</ThreadIf>
      <ThreadIf empty running>
        {" "}
        starting
      </ThreadIf>
    </AuiProvider>
  );
}

afterEach(cleanup);

it.each([
  [false, false, "always empty idle"],
  [false, true, "always nonempty idle"],
  [true, false, "always empty running starting"],
  [true, true, "always nonempty running"],
] as const)(
  "ThreadIf combines running=%s and loading=%s",
  (running, loading, expected) => {
    expect(
      render(<Thread running={running} loading={loading} />).container
        .textContent,
    ).toBe(expected);
  },
);
