---
"@assistant-ui/react": patch
---

Speed up Gemini Live microphone capture: the AudioWorklet and ScriptProcessor resamplers keep their low-pass filter state and output samples in typed arrays, and PCM16 encoding passes integer samples, so these per-chunk loops no longer deoptimize. Output is unchanged.
