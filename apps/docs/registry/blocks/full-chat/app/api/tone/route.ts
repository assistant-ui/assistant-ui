import {
  clampFrequency,
  clampSeconds,
  MAX_NOTES,
  toneWav,
} from "../../../lib/tone";

/** A WAV of the tones in the query: `f` once per frequency, `s` seconds each, `t=1` to play them together. */
export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const frequencies = params
    .getAll("f")
    .map(Number)
    .filter(Number.isFinite)
    .map(clampFrequency)
    .slice(0, MAX_NOTES);
  const seconds = Number(params.get("s"));
  if (frequencies.length === 0 || !Number.isFinite(seconds)) {
    return new Response("Give at least one frequency and a length.", {
      status: 400,
    });
  }
  const wav = toneWav(
    frequencies,
    clampSeconds(seconds),
    params.get("t") === "1",
  );
  return new Response(wav, {
    headers: {
      "content-type": "audio/wav",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
