import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VoiceOrb } from "./voice";

const recordMotion = () => {
  let previous = 0;
  let move = 0;
  const uniforms: Record<string, number> = {};
  const calls: Record<string, (...args: never[]) => unknown> = {
    createShader: () => ({}),
    createProgram: () => ({}),
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_program: unknown, name: string) => name,
    uniform1f: (name: string, value: number) => {
      uniforms[name] = value;
    },
    drawArrays: () => {
      const phase = uniforms.u_phase ?? uniforms.u_time! * uniforms.u_speed!;
      move = phase - previous;
      previous = phase;
    },
  };
  const gl = new Proxy(calls, {
    get: (target, name: string) => target[name] ?? (() => null),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    gl as never,
  );
  return () => move;
};

const nextFrame = () =>
  act(() => {
    vi.advanceTimersToNextFrame();
  });

// The orb starts drawing on the frame after it mounts.
const runFor = (ms: number) => {
  nextFrame();
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("VoiceOrb", () => {
  it("speeds its pattern up when the volume jumps a minute into a call, without skipping ahead", () => {
    const lastMove = recordMotion();
    const view = render(<VoiceOrb state="speaking" volume={0} />);
    runFor(60_000);
    const ordinaryMove = lastMove();
    expect(ordinaryMove).toBeGreaterThan(0);

    view.rerender(<VoiceOrb state="speaking" volume={1} />);
    nextFrame();

    expect(lastMove()).toBeGreaterThan(ordinaryMove);
    expect(lastMove()).toBeLessThan(2 * ordinaryMove);
  });

  it("keeps moving after a frame whose volume is not a number", () => {
    const lastMove = recordMotion();
    const view = render(<VoiceOrb state="speaking" volume={0.5} />);
    runFor(1_000);
    const ordinaryMove = lastMove();

    view.rerender(<VoiceOrb state="speaking" volume={Number.NaN} />);
    nextFrame();
    view.rerender(<VoiceOrb state="speaking" volume={0.5} />);
    nextFrame();

    expect(lastMove()).toBeGreaterThan(0);
    expect(lastMove()).toBeLessThan(2 * ordinaryMove);
  });

  it("eases into a faster state a minute after mount, without skipping ahead", () => {
    const lastMove = recordMotion();
    const view = render(<VoiceOrb state="idle" />);
    runFor(60_000);
    const idleMove = lastMove();

    view.rerender(<VoiceOrb state="speaking" />);
    nextFrame();
    const firstSpeakingMove = lastMove();
    runFor(5_000);

    expect(firstSpeakingMove).toBeGreaterThan(idleMove);
    expect(firstSpeakingMove).toBeLessThan(lastMove());
  });
});
