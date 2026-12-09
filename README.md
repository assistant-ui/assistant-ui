## aui-perf nightly record

_97 points · 2026-09-03T05:27:14.273Z to 2026-12-09T04:35:20.326Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 532.88µs | -23.6% | +41.7% ⚠︎ | 441.03µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 812.11µs | -21.6% | +57.4% ⚠︎ | 668.50µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 32.36µs | -25.8% | +36.4% ⚠︎ | 29.29µs | 58.39µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 359.87µs | -28.2% | +25.3% ⚠︎ | 325.80µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.734ms | -26.3% | +27.5% ⚠︎ | 5.060ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 152.08µs | -27.5% | +26.8% ⚠︎ | 139.61µs | 289.54µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.397ms | -30.7% | +24.8% ⚠︎ | 1.261ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.689ms | -26.5% | +25.5% ⚠︎ | 5.067ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.18µs | -25.2% | +41.4% ⚠︎ | 5.29µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 51.46µs | -26.5% | +37.8% ⚠︎ | 43.62µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 203.32µs | -25.3% | +38.4% ⚠︎ | 172.08µs | 348.01µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 64.10µs | -22.0% | +78.7% ⚠︎ | 49.12µs | 142.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 33.39µs | -26.3% | +88.5% ⚠︎ | 25.29µs | 85.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 36.10µs | -18.2% | +124.6% ⚠︎ | 26.09µs | 86.10µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 200.13µs | -21.2% | +62.7% ⚠︎ | 151.36µs | 348.12µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 49.92µs | -5.6% | +62.0% ⚠︎ | 38.43µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 445.50µs | -11.8% | +47.1% ⚠︎ | 406.32µs | 724.04µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.88µs | -8.2% | +80.8% ⚠︎ | 5.10µs | 10.47µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 52.96µs | -13.5% | +61.0% ⚠︎ | 43.75µs | 86.47µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 429.45µs | -26.5% | +48.3% ⚠︎ | 368.53µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.605ms | -27.7% | +37.2% ⚠︎ | 3.258ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 14.124ms | -28.0% | +36.0% ⚠︎ | 12.831ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.516ms | -12.3% |  | 2.086ms | 4.387ms | 20 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 61.007ms | -28.5% |  | 58.235ms | 110.796ms | 20 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 12.364ms | -13.8% |  | 11.318ms | 20.271ms | 20 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 173.74µs | -38.9% | +13.2% ⚠︎ | 157.46µs | 366.16µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.606ms | -41.8% | +7.4% | 1.462ms | 3.549ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.315ms | -42.5% | +6.2% | 5.840ms | 14.192ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 203.34µs | -8.9% | +86.3% ⚠︎ | 134.05µs | 292.71µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.946ms | +25.1% | +147.6% ⚠︎ | 809.35µs | 2.447ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 48.46µs | -3.2% | +81.4% ⚠︎ | 33.02µs | 71.30µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 472.57µs | -6.9% | +69.5% ⚠︎ | 340.20µs | 718.31µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.570ms | -4.1% | +71.6% ⚠︎ | 1.840ms | 3.860ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 61.67µs | +5.2% | +102.3% ⚠︎ | 37.74µs | 82.07µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 620.35µs | +4.2% | +100.0% ⚠︎ | 383.15µs | 833.08µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.320ms | +6.8% | +101.9% ⚠︎ | 2.003ms | 4.389ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 27.03µs | -12.1% | +68.5% ⚠︎ | 19.93µs | 42.88µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 260.88µs | -11.1% | +65.1% ⚠︎ | 191.62µs | 423.12µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.396ms | -12.3% | +63.9% ⚠︎ | 1.030ms | 2.231ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.17µs | -18.2% | +53.0% ⚠︎ | 0.14µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | -20.4% | +54.0% ⚠︎ | 0.24µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.58µs | -25.0% | +41.3% ⚠︎ | 1.43µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.38µs | -20.5% | +25.8% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.41µs | -3.3% | +75.1% ⚠︎ | 1.64µs | 3.51µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 20.10µs | -12.0% | +67.0% ⚠︎ | 14.52µs | 31.89µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 113.85µs | +1.2% | +92.6% ⚠︎ | 89.29µs | 148.42µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 649.79µs | +12.3% | +87.3% ⚠︎ | 443.75µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.975ms | -6.6% | +74.4% ⚠︎ | 1.333ms | 2.839ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.76µs | -26.3% | +46.7% ⚠︎ | 97.05µs | 208.98µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.566ms | -6.7% | +71.3% ⚠︎ | 1.758ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 344.38µs | -11.8% | +63.1% ⚠︎ | 247.12µs | 516.21µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 502.55µs | +0.0% | +74.1% ⚠︎ | 349.75µs | 738.31µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.755ms | +1.8% | +82.7% ⚠︎ | 3.744ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 484.33µs | -36.5% | +33.9% ⚠︎ | 440.10µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.776ms | -9.4% | +76.0% ⚠︎ | 10.436ms | 25.457ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.371ms | -13.4% | +62.8% ⚠︎ | 1.738ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.787ms | -7.7% | +71.7% ⚠︎ | 1.348ms | 2.860ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.081ms | -12.3% | +75.4% ⚠︎ | 1.452ms | 3.532ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.315ms | -5.7% | +73.5% ⚠︎ | 1.649ms | 3.813ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.753ms | -18.2% | +51.6% ⚠︎ | 10.834ms | 22.986ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.835ms | -17.1% | +44.7% ⚠︎ | 12.228ms | 24.553ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.196ms | +7.8% | +171.7% ⚠︎ | 745.44µs | 1.659ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.975ms | -10.8% | +88.1% ⚠︎ | 1.409ms | 3.633ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.886ms | -7.0% | +67.3% ⚠︎ | 5.386ms | 11.468ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.427ms | -10.6% | +19.8% ⚠︎ | 1.132ms | 1.793ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.966ms | -7.2% | +91.3% ⚠︎ | 1.175ms | 2.774ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.016ms | -8.7% | +115.9% ⚠︎ | 2.839ms | 8.515ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 201.66µs | -17.9% | +76.8% ⚠︎ | 174.41µs | 364.98µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.728ms | -17.3% | +61.6% ⚠︎ | 1.514ms | 2.948ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 188.012ms | -11.3% | +62.4% ⚠︎ | 147.209ms | 315.896ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.073ms | -21.8% | +51.1% ⚠︎ | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.24µs | -31.1% | +23.6% ⚠︎ | 1.12µs | 2.38µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.47µs | -38.5% | +13.4% ⚠︎ | 4.92µs | 10.92µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.29µs | -25.6% | +55.4% ⚠︎ | 17.97µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.71µs | -35.7% | +27.0% ⚠︎ | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.65µs | -19.4% | +30.1% ⚠︎ | 13.52µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.98µs | -36.5% | +26.0% ⚠︎ | 41.11µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 186.16µs | -20.2% | +34.6% ⚠︎ | 169.24µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.776ms | +4.9% | +157.6% ⚠︎ | 3.559ms | 8.611ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 26.002ms | -12.8% | +86.3% ⚠︎ | 22.179ms | 56.308ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 331.492ms | -11.8% | +59.4% ⚠︎ | 281.437ms | 561.414ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 368.93µs | -23.6% | +98.3% ⚠︎ | 235.26µs | 673.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 637.93µs | -17.3% | +102.5% ⚠︎ | 392.21µs | 1.039ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.111ms | -5.0% | +118.6% ⚠︎ | 1.957ms | 5.904ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 375.39µs | -21.4% | +108.0% ⚠︎ | 254.39µs | 675.28µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.180ms | +4.2% | +120.8% ⚠︎ | 691.39µs | 1.857ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.361ms | -8.7% | +95.7% ⚠︎ | 6.974ms | 20.626ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 392.96µs | -17.8% | +136.9% ⚠︎ | 227.25µs | 710.78µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 943.76µs | +5.8% | +157.9% ⚠︎ | 498.33µs | 1.290ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 6.266ms | -5.0% | +146.6% ⚠︎ | 3.434ms | 15.089ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 153.17µs | -42.4% | +82.0% ⚠︎ | 119.13µs | 344.03µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 358.82µs | -19.0% | +102.8% ⚠︎ | 237.16µs | 582.62µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.451ms | -15.0% | +111.6% ⚠︎ | 1.711ms | 5.662ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.52µs | -19.8% | +145.9% ⚠︎ | 8.85µs | 25.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 26.32µs | -18.8% | +83.1% ⚠︎ | 18.40µs | 42.70µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 212.66µs | -0.9% | +108.7% ⚠︎ | 135.77µs | 288.07µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 538.33µs | +5.2% | +200.3% ⚠︎ | 271.33µs | 760.55µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.024ms | +14.0% | +177.1% ⚠︎ | 490.81µs | 1.271ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.333ms | +2.7% | +132.2% ⚠︎ | 3.802ms | 13.244ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 155.35µs | -20.9% | +42.6% ⚠︎ | 137.38µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.425ms | -17.7% | +42.1% ⚠︎ | 1.240ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 714.78µs | -18.3% | +41.1% ⚠︎ | 624.63µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 176.46µs | -26.9% | +37.4% ⚠︎ | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.525ms | -27.9% | +31.5% ⚠︎ | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 777.78µs | -27.0% | +32.8% ⚠︎ | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 234.52µs | -11.9% | +59.6% ⚠︎ | 179.59µs | 356.77µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.866ms | -17.3% | +53.7% ⚠︎ | 13.578ms | 28.310ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 645.840ms | +39.3% | +119.3% ⚠︎ | 382.869ms | 810.218ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 130.87µs | -30.1% | +33.0% ⚠︎ | 120.63µs | 243.98µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.052ms | -32.0% | +24.5% ⚠︎ | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 540.50µs | -31.6% | +25.3% ⚠︎ | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 146.50µs | -8.4% |  | 98.43µs | 215.84µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 686.47µs | -6.6% |  | 457.68µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 163.20µs | -8.4% |  | 108.43µs | 237.00µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 739.45µs | -7.1% |  | 481.00µs | 1.038ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.237ms | -14.9% | +48.2% ⚠︎ | 1.925ms | 4.032ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.272ms | -14.9% | +49.8% ⚠︎ | 1.934ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.193ms | -15.2% | +49.8% ⚠︎ | 1.818ms | 3.908ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.151ms | -19.0% | +57.2% ⚠︎ | 1.844ms | 4.087ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.460ms | -13.5% | +68.5% ⚠︎ | 1.145ms | 2.503ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.048ms | -18.1% | +46.9% ⚠︎ | 1.809ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.061ms | -18.5% | +49.1% ⚠︎ | 1.705ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 206.11µs | +5.3% | +81.6% ⚠︎ | 145.08µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 93.02µs | -13.6% | +44.9% ⚠︎ | 78.05µs | 153.96µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.129ms | -13.8% | +53.4% ⚠︎ | 921.60µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.258ms | -10.4% | +66.4% ⚠︎ | 932.57µs | 2.155ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.358ms | -8.5% | +77.8% ⚠︎ | 984.54µs | 2.307ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 30.30µs | -19.6% | +39.6% ⚠︎ | 27.07µs | 55.97µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 33.30µs | -16.2% | +49.3% ⚠︎ | 28.81µs | 56.01µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 48.82µs | -7.4% | +49.0% ⚠︎ | 39.62µs | 75.53µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 946.69µs | -17.0% | +49.0% ⚠︎ | 762.59µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
