## aui-perf nightly record

_92 points · 2026-09-03T05:27:14.273Z to 2026-12-03T04:38:22.137Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 689.41µs | +18.7% | +87.5% ⚠︎ | 371.34µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.032ms | +15.5% | +94.8% ⚠︎ | 516.00µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 42.32µs | +16.0% | +68.2% ⚠︎ | 23.60µs | 58.39µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 492.89µs | +32.0% | +68.6% ⚠︎ | 283.89µs | 684.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 7.720ms | +29.3% | +67.0% ⚠︎ | 4.419ms | 10.600ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 204.96µs | +28.7% | +66.6% ⚠︎ | 118.58µs | 289.54µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.918ms | +32.9% | +66.9% ⚠︎ | 1.102ms | 2.673ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 7.594ms | +28.0% | +63.5% ⚠︎ | 4.374ms | 10.547ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.17µs | +22.7% | +87.7% ⚠︎ | 4.36µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 67.86µs | +21.2% | +85.8% ⚠︎ | 36.02µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 268.90µs | +21.1% | +88.5% ⚠︎ | 141.91µs | 348.01µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 89.30µs | +47.3% |  | 35.87µs | 142.03µs | 28 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 51.33µs | +64.6% |  | 17.71µs | 85.03µs | 28 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 52.01µs | +59.2% |  | 16.08µs | 86.10µs | 28 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 252.77µs | +7.9% |  | 123.04µs | 348.12µs | 28 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 58.72µs | +27.0% | +79.8% ⚠︎ | 30.82µs | 76.80µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 513.88µs | +8.7% | +61.0% ⚠︎ | 302.91µs | 724.04µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 8.17µs | +25.2% | +89.0% ⚠︎ | 3.81µs | 10.47µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 65.57µs | +15.4% | +82.7% ⚠︎ | 32.90µs | 86.47µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 585.49µs | +25.1% | +105.4% ⚠︎ | 285.79µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.982ms | +28.1% | +96.3% ⚠︎ | 2.554ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 19.847ms | +30.6% | +100.0% ⚠︎ | 9.985ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.988ms | -1.7% |  | 2.086ms | 4.387ms | 15 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 91.338ms | +20.4% |  | 62.415ms | 110.796ms | 15 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 14.033ms | -5.7% |  | 11.911ms | 20.271ms | 15 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 249.30µs | +17.7% | +74.8% ⚠︎ | 141.46µs | 366.16µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.429ms | +11.8% | +77.3% ⚠︎ | 1.346ms | 3.549ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.648ms | +10.7% | +77.7% ⚠︎ | 5.326ms | 14.192ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 210.33µs | -10.1% | +105.1% ⚠︎ | 106.15µs | 292.71µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.713ms | -12.7% | +103.0% ⚠︎ | 786.03µs | 2.447ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 56.65µs | +35.1% | +88.4% ⚠︎ | 26.72µs | 71.30µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 571.84µs | +34.8% | +89.8% ⚠︎ | 278.76µs | 718.31µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.056ms | +31.8% | +97.2% ⚠︎ | 1.498ms | 3.860ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 69.12µs | +31.5% | +97.7% ⚠︎ | 30.49µs | 82.07µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 712.35µs | +33.3% | +100.1% ⚠︎ | 310.12µs | 833.08µs | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.716ms | +29.3% | +96.9% ⚠︎ | 1.644ms | 4.389ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 31.12µs | +12.2% | +66.6% ⚠︎ | 16.04µs | 42.88µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 300.93µs | +10.2% | +62.2% ⚠︎ | 158.01µs | 423.12µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.614ms | +11.6% | +59.9% ⚠︎ | 851.76µs | 2.231ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.22µs | +32.4% | +87.4% ⚠︎ | 0.11µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.36µs | +26.6% | +77.0% ⚠︎ | 0.20µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.17µs | +24.4% | +96.5% ⚠︎ | 1.09µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.50µs | +40.2% | +86.8% ⚠︎ | 0.27µs | 0.70µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.60µs | +18.9% | +73.4% ⚠︎ | 1.38µs | 3.51µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 23.66µs | +18.2% | +71.2% ⚠︎ | 12.04µs | 31.89µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 115.35µs | +1.3% | +56.4% ⚠︎ | 59.12µs | 148.42µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 616.56µs | -1.2% | +46.1% ⚠︎ | 346.91µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.123ms | +13.6% | +55.9% ⚠︎ | 1.133ms | 2.839ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 161.00µs | +44.0% | +102.7% ⚠︎ | 79.58µs | 208.98µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.772ms | +14.4% | +57.1% ⚠︎ | 1.498ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 381.30µs | +12.6% | +69.9% ⚠︎ | 211.20µs | 516.21µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 506.90µs | +1.7% | +52.9% ⚠︎ | 288.59µs | 738.31µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 6.135ms | +12.9% | +67.3% ⚠︎ | 3.149ms | 8.120ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 761.57µs | +67.2% | +138.5% ⚠︎ | 319.48µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 16.084ms | +8.3% | +58.9% ⚠︎ | 8.393ms | 25.457ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.731ms | +13.0% | +71.9% ⚠︎ | 1.456ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.966ms | +10.4% | +74.6% ⚠︎ | 1.041ms | 2.860ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.445ms | +28.7% | +83.5% ⚠︎ | 1.186ms | 3.532ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.524ms | +19.4% | +67.3% ⚠︎ | 1.335ms | 3.813ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 17.054ms | +33.3% | +78.6% ⚠︎ | 9.073ms | 22.986ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 17.908ms | +28.1% | +62.1% ⚠︎ | 10.256ms | 24.553ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.109ms | -3.5% | +108.9% ⚠︎ | 440.23µs | 1.659ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.263ms | +15.5% | +93.1% ⚠︎ | 1.050ms | 3.633ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.695ms | +13.9% | +72.8% ⚠︎ | 4.115ms | 11.468ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.451ms | +8.9% | +30.2% ⚠︎ | 1.109ms | 1.793ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.175ms | +49.7% | +94.4% ⚠︎ | 1.027ms | 2.774ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.788ms | +75.8% | +147.6% ⚠︎ | 2.593ms | 8.515ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 252.02µs | +13.6% | +111.6% ⚠︎ | 114.09µs | 364.98µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.184ms | +15.3% | +96.5% ⚠︎ | 1.069ms | 2.948ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 223.077ms | +20.8% | +73.8% ⚠︎ | 115.765ms | 315.896ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.789ms | +15.5% | +92.2% ⚠︎ | 5.344ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.89µs | +19.8% | +87.1% ⚠︎ | 1.00µs | 2.38µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.79µs | +58.0% | +77.1% ⚠︎ | 4.82µs | 10.92µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 39.07µs | +37.6% | +64.8% ⚠︎ | 16.92µs | 48.41µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 7.08µs | +56.9% | +130.7% ⚠︎ | 3.08µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 21.48µs | +14.9% | +57.5% ⚠︎ | 12.03µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 64.03µs | +47.3% | +111.7% ⚠︎ | 30.35µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 229.63µs | +9.6% | +58.5% ⚠︎ | 138.29µs | 347.79µs | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.981ms | +6.2% | +142.9% ⚠︎ | 1.854ms | 8.611ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 31.464ms | +9.9% | +125.8% ⚠︎ | 13.949ms | 56.308ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 405.820ms | +15.7% | +123.5% ⚠︎ | 182.087ms | 561.414ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 459.58µs | +11.4% | +127.9% ⚠︎ | 185.96µs | 673.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 719.78µs | -1.7% | +97.6% ⚠︎ | 315.10µs | 1.039ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.329ms | +5.9% | +95.6% ⚠︎ | 1.423ms | 5.904ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 507.55µs | +28.1% | +148.8% ⚠︎ | 180.48µs | 675.28µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.174ms | +3.6% | +85.5% ⚠︎ | 534.65µs | 1.857ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 11.994ms | +38.3% | +128.9% ⚠︎ | 4.693ms | 20.626ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 486.15µs | +23.2% | +148.3% ⚠︎ | 165.84µs | 710.78µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 873.65µs | -2.5% | +93.0% ⚠︎ | 365.89µs | 1.290ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 8.409ms | +35.9% | +158.7% ⚠︎ | 2.541ms | 15.089ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 247.21µs | +54.4% | +187.3% ⚠︎ | 84.15µs | 344.03µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 422.21µs | +11.1% | +101.8% ⚠︎ | 176.94µs | 582.62µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.871ms | -3.9% | +111.9% ⚠︎ | 1.158ms | 5.662ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 19.74µs | +76.4% | +189.8% ⚠︎ | 6.31µs | 25.51µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 33.66µs | +43.0% | +114.7% ⚠︎ | 14.38µs | 42.70µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 220.11µs | +8.6% | +71.8% ⚠︎ | 101.89µs | 288.07µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 537.98µs | +26.2% | +168.3% ⚠︎ | 172.05µs | 760.55µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 926.22µs | +2.4% | +125.1% ⚠︎ | 369.62µs | 1.271ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.430ms | +4.1% | +97.1% ⚠︎ | 2.728ms | 15.054ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 199.17µs | +23.5% | +69.4% ⚠︎ | 108.91µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.748ms | +17.0% | +65.2% ⚠︎ | 999.64µs | 2.346ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 879.54µs | +18.7% | +64.2% ⚠︎ | 503.83µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 248.72µs | +33.7% | +93.4% ⚠︎ | 125.86µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.154ms | +27.2% | +88.4% ⚠︎ | 1.148ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.083ms | +26.2% | +86.2% ⚠︎ | 583.09µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 265.04µs | +11.8% | +54.2% ⚠︎ | 146.98µs | 356.77µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 20.708ms | +14.9% | +67.4% ⚠︎ | 10.932ms | 28.310ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 496.822ms | -25.9% | +12.5% ⚠︎ | 294.483ms | 810.218ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 187.41µs | +39.3% | +99.1% ⚠︎ | 93.28µs | 243.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.551ms | +34.6% | +96.7% ⚠︎ | 786.61µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 793.17µs | +34.5% | +95.8% ⚠︎ | 391.90µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 165.43µs | +3.6% |  | 98.43µs | 215.84µs | 24 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 750.85µs | +2.0% |  | 457.68µs | 1.006ms | 24 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 181.92µs | +8.1% |  | 108.43µs | 237.00µs | 24 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 796.90µs | -0.6% |  | 481.00µs | 1.038ms | 24 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.687ms | +16.0% | +65.4% ⚠︎ | 1.509ms | 4.032ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.689ms | +13.4% | +64.8% ⚠︎ | 1.517ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.640ms | +18.6% | +59.8% ⚠︎ | 1.464ms | 3.908ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.721ms | +28.0% | +94.9% ⚠︎ | 1.368ms | 4.087ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.648ms | +5.1% | +70.0% ⚠︎ | 866.42µs | 2.503ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.459ms | +5.7% | +68.1% ⚠︎ | 1.394ms | 3.535ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.462ms | +9.4% | +69.0% ⚠︎ | 1.382ms | 3.549ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 195.66µs | -22.9% | +74.2% ⚠︎ | 113.51µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 108.57µs | +29.2% | +71.2% ⚠︎ | 64.09µs | 153.96µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.278ms | +6.0% | +69.3% ⚠︎ | 736.21µs | 1.901ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.489ms | +10.4% | +73.0% ⚠︎ | 756.24µs | 2.155ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.550ms | +12.5% | +74.9% ⚠︎ | 763.62µs | 2.307ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 38.22µs | +18.4% | +77.4% ⚠︎ | 21.24µs | 55.97µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 39.92µs | +13.0% | +77.6% ⚠︎ | 21.99µs | 56.01µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 53.70µs | -7.5% | +55.3% ⚠︎ | 32.23µs | 75.53µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.167ms | +13.9% | +69.7% ⚠︎ | 635.40µs | 1.717ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
