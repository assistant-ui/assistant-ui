/*
 * Sine tones as a WAV file. The block's tone route serves it, because the
 * site's content policy plays audio only from its own origin.
 */

export const RATE = 22050;

/** A mono 16-bit WAV of sine tones. */
export function toneWav(
  frequencies: readonly number[],
  seconds: number,
  together: boolean,
) {
  const noteSamples = Math.round(seconds * RATE);
  const total = together ? noteSamples : noteSamples * frequencies.length;
  const bytes = new Uint8Array(44 + total * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) =>
    [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + total * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, total * 2, true);

  const envelope = (i: number) =>
    Math.min(1, i / (RATE * 0.02), (noteSamples - i) / (RATE * 0.25));
  for (let i = 0; i < total; i++) {
    const t = i / RATE;
    let sample = 0;
    if (together) {
      for (const f of frequencies) sample += Math.sin(2 * Math.PI * f * t);
      sample = (sample / frequencies.length) * envelope(i);
    } else {
      const note = Math.floor(i / noteSamples);
      const local = i - note * noteSamples;
      sample =
        Math.sin(2 * Math.PI * (frequencies[note] ?? 0) * (local / RATE)) *
        envelope(local);
    }
    view.setInt16(44 + i * 2, Math.round(sample * 0.5 * 32767), true);
  }

  return bytes;
}

export const MAX_NOTES = 8;

export const clampFrequency = (value: number) =>
  Math.min(4000, Math.max(20, value));

export const clampSeconds = (value: number) =>
  Math.min(6, Math.max(0.5, value));

export function toneDurationMs(
  notes: number,
  seconds: number,
  together: boolean,
) {
  const noteSamples = Math.round(seconds * RATE);
  return ((together ? noteSamples : noteSamples * notes) / RATE) * 1000;
}

/** The address the player loads a tone from. */
export function toneUrl(
  frequencies: readonly number[],
  seconds: number,
  together: boolean,
) {
  const params = new URLSearchParams();
  for (const frequency of frequencies) params.append("f", String(frequency));
  params.set("s", String(seconds));
  params.set("t", together ? "1" : "0");
  return `/blocks/demos/full-chat/api/tone?${params}`;
}
