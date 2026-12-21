import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VoiceOrb } from "./voice";

type Frame = Record<string, number>;

// A WebGL2 context that keeps the uniforms each frame was drawn with; a
// uniform's location is its name.
const recordFrames = () => {
  const frames: Frame[] = [];
  let uniforms: Frame = {};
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
      frames.push(uniforms);
      uniforms = {};
    },
  };
  const gl = new Proxy(calls, {
    get: (target, name: string) => target[name] ?? (() => null),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    gl as never,
  );
  return frames;
};

// How far the noise pattern moved between the last two frames drawn.
const lastMove = (frames: Frame[]) =>
  frames.at(-1)!.u_phase! - frames.at(-2)!.u_phase!;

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
    const frames = recordFrames();
    const view = render(<VoiceOrb state="speaking" volume={0} />);
    runFor(60_000);
    const ordinaryMove = lastMove(frames);
    expect(ordinaryMove).toBeGreaterThan(0);

    view.rerender(<VoiceOrb state="speaking" volume={1} />);
    nextFrame();

    expect(lastMove(frames)).toBeGreaterThan(ordinaryMove);
    expect(lastMove(frames)).toBeLessThan(2 * ordinaryMove);
  });

  it("keeps moving after a frame whose volume is not a number", () => {
    const frames = recordFrames();
    const view = render(<VoiceOrb state="speaking" volume={0.5} />);
    runFor(1_000);
    const ordinaryMove = lastMove(frames);

    view.rerender(<VoiceOrb state="speaking" volume={Number.NaN} />);
    nextFrame();
    view.rerender(<VoiceOrb state="speaking" volume={0.5} />);
    nextFrame();

    expect(lastMove(frames)).toBeGreaterThan(0);
    expect(lastMove(frames)).toBeLessThan(2 * ordinaryMove);
  });

  it("eases into a faster state a minute after mount, without skipping ahead", () => {
    const frames = recordFrames();
    const view = render(<VoiceOrb state="idle" />);
    runFor(60_000);
    const idleMove = lastMove(frames);

    view.rerender(<VoiceOrb state="speaking" />);
    nextFrame();
    const firstSpeakingMove = lastMove(frames);
    runFor(5_000);

    expect(firstSpeakingMove).toBeGreaterThan(idleMove);
    expect(firstSpeakingMove).toBeLessThan(lastMove(frames));
  });
});
