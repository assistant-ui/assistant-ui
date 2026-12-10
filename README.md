## aui-perf nightly record

_98 points · 2026-09-03T05:27:14.273Z to 2026-12-10T04:35:52.630Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 530.79µs | -7.8% | -38.4% ⚠︎ | 441.03µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 807.29µs | -4.7% | -33.5% ⚠︎ | 668.50µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 32.10µs | -12.2% | -42.4% ⚠︎ | 29.29µs | 58.39µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 360.50µs | -2.7% | -43.0% ⚠︎ | 325.80µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.593ms | -3.0% | -42.7% ⚠︎ | 5.060ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 151.25µs | -2.7% | -45.3% ⚠︎ | 139.61µs | 289.54µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.377ms | -2.2% | -44.2% ⚠︎ | 1.261ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.483ms | -4.4% | -43.6% ⚠︎ | 5.067ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.17µs | -7.1% | -36.7% ⚠︎ | 5.29µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 51.90µs | -6.8% | -40.1% ⚠︎ | 43.62µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 203.76µs | -7.6% | -40.8% ⚠︎ | 172.08µs | 348.01µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 60.56µs | -2.6% | -57.4% ⚠︎ | 49.12µs | 141.65µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 31.94µs | -2.7% | -60.4% ⚠︎ | 25.29µs | 85.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 33.61µs | +2.2% | -58.6% ⚠︎ | 26.09µs | 86.10µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 194.35µs | +0.0% | -39.4% ⚠︎ | 151.36µs | 348.12µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 49.99µs | +9.2% | -33.1% ⚠︎ | 38.43µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 444.96µs | -8.1% | -34.2% ⚠︎ | 406.32µs | 724.04µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.81µs | +6.8% | -30.6% ⚠︎ | 5.10µs | 10.47µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 52.86µs | -2.1% | -35.8% ⚠︎ | 43.75µs | 86.47µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 424.72µs | -5.2% | -42.7% ⚠︎ | 368.53µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.583ms | -4.6% | -40.2% ⚠︎ | 3.258ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 14.116ms | -2.5% | -40.9% ⚠︎ | 12.831ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.423ms | -7.9% |  | 2.086ms | 4.387ms | 21 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 60.201ms | -7.0% |  | 58.235ms | 110.796ms | 21 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 12.262ms | -3.4% |  | 11.318ms | 20.271ms | 21 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 173.90µs | -18.9% | -50.4% ⚠︎ | 157.46µs | 366.16µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.614ms | -21.7% | -51.5% ⚠︎ | 1.462ms | 3.549ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.325ms | -24.0% | -52.1% ⚠︎ | 5.840ms | 14.192ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 220.49µs | +4.0% | -19.9% ⚠︎ | 134.05µs | 292.71µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.651ms | +1.1% | -9.9% | 809.35µs | 2.447ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 48.72µs | +12.7% | -29.6% ⚠︎ | 33.02µs | 71.30µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 481.00µs | +10.7% | -31.5% ⚠︎ | 340.20µs | 718.31µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.595ms | +11.5% | -29.6% ⚠︎ | 1.840ms | 3.860ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 63.14µs | +16.3% | -20.7% ⚠︎ | 37.74µs | 82.07µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 638.97µs | +17.1% | -19.5% ⚠︎ | 383.15µs | 833.08µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.417ms | +17.4% | -17.8% ⚠︎ | 2.003ms | 4.389ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 28.06µs | -1.5% | -33.5% ⚠︎ | 19.93µs | 42.88µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 267.72µs | +0.6% | -36.2% ⚠︎ | 191.62µs | 423.12µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.493ms | +0.9% | -32.1% ⚠︎ | 1.030ms | 2.231ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.17µs | -2.5% | -37.1% ⚠︎ | 0.14µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | -2.2% | -34.6% ⚠︎ | 0.24µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.57µs | -0.9% | -34.9% ⚠︎ | 1.43µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.38µs | -0.6% | -42.2% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.30µs | +0.1% | -33.5% ⚠︎ | 1.64µs | 3.51µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 20.34µs | +1.7% | -36.0% ⚠︎ | 14.52µs | 31.89µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 116.10µs | +0.4% | -19.6% ⚠︎ | 89.29µs | 148.42µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 652.07µs | +3.4% | -19.9% ⚠︎ | 443.75µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.973ms | +0.9% | -30.0% ⚠︎ | 1.333ms | 2.839ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.50µs | +0.1% | -42.7% ⚠︎ | 97.05µs | 208.98µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.534ms | -0.5% | -31.5% ⚠︎ | 1.758ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 346.68µs | -0.6% | -32.5% ⚠︎ | 247.12µs | 516.21µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 519.55µs | +4.2% | -27.4% ⚠︎ | 349.75µs | 738.31µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.775ms | -0.1% | -27.2% ⚠︎ | 3.744ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 481.55µs | -0.4% | -48.4% ⚠︎ | 440.10µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.387ms | -2.7% | -40.5% ⚠︎ | 10.436ms | 25.457ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.299ms | -2.4% | -38.3% ⚠︎ | 1.738ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.799ms | +0.8% | -30.7% ⚠︎ | 1.348ms | 2.860ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.048ms | -0.5% | -33.7% ⚠︎ | 1.452ms | 3.532ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.227ms | +0.7% | -32.9% ⚠︎ | 1.649ms | 3.813ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.527ms | -1.2% | -36.4% ⚠︎ | 10.834ms | 22.986ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.745ms | -0.7% | -35.5% ⚠︎ | 12.228ms | 24.553ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.195ms | -5.4% | -21.9% ⚠︎ | 745.44µs | 1.659ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.037ms | +0.6% | -36.3% ⚠︎ | 1.409ms | 3.633ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.912ms | +2.7% | -35.1% ⚠︎ | 5.386ms | 11.468ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.438ms | -12.9% | +20.8% ⚠︎ | 1.132ms | 1.793ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.990ms | +1.9% | -1.6% | 1.175ms | 2.774ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.073ms | +0.2% | +23.5% ⚠︎ | 2.839ms | 8.515ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 197.32µs | -7.8% | -38.7% ⚠︎ | 174.41µs | 364.98µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.691ms | -4.6% | -35.2% ⚠︎ | 1.514ms | 2.948ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 185.492ms | -1.0% | -36.6% ⚠︎ | 147.209ms | 315.896ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.029ms | -5.8% | -36.8% ⚠︎ | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.22µs | -4.8% | -44.9% ⚠︎ | 1.12µs | 2.38µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.38µs | -4.1% | -48.6% ⚠︎ | 4.92µs | 10.92µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.41µs | -2.0% | -37.6% ⚠︎ | 17.97µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.71µs | +0.1% | -26.8% ⚠︎ | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.52µs | -2.1% | -26.3% ⚠︎ | 13.52µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.75µs | -0.1% | -27.1% ⚠︎ | 41.11µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 186.75µs | -2.5% | -32.6% ⚠︎ | 169.24µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.733ms | +8.5% | -32.9% ⚠︎ | 3.559ms | 8.611ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 24.671ms | -4.4% | -49.8% ⚠︎ | 22.179ms | 56.308ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 320.633ms | -2.4% | -35.8% ⚠︎ | 281.437ms | 561.414ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 362.88µs | -2.0% | -42.2% ⚠︎ | 235.26µs | 673.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 646.47µs | -14.0% | -28.8% ⚠︎ | 392.21µs | 1.039ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.137ms | +0.8% | -15.8% ⚠︎ | 1.957ms | 5.904ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 427.68µs | +15.9% | -28.3% ⚠︎ | 254.39µs | 675.28µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.216ms | +6.8% | -25.5% ⚠︎ | 691.39µs | 1.857ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 8.460ms | -8.1% | -50.7% ⚠︎ | 6.974ms | 20.626ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 315.69µs | -9.8% | -49.3% ⚠︎ | 227.25µs | 710.78µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 904.42µs | +4.6% | -19.6% ⚠︎ | 498.33µs | 1.290ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 6.181ms | +6.0% | -39.4% ⚠︎ | 3.434ms | 15.089ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 156.63µs | +2.2% | -49.7% ⚠︎ | 119.13µs | 344.03µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 349.96µs | -11.9% | -35.5% ⚠︎ | 237.16µs | 582.62µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.779ms | +3.8% | -8.0% | 1.711ms | 5.662ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.48µs | -1.9% | -34.5% ⚠︎ | 8.85µs | 25.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 26.07µs | -4.0% | -35.3% ⚠︎ | 18.40µs | 42.70µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 207.95µs | +1.1% | -24.4% ⚠︎ | 135.77µs | 288.07µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 509.83µs | +15.9% | -24.0% ⚠︎ | 271.33µs | 760.55µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 985.04µs | +7.0% | -21.6% ⚠︎ | 490.81µs | 1.271ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.233ms | +3.2% | -45.2% ⚠︎ | 3.802ms | 13.244ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 157.85µs | -2.1% | -38.9% ⚠︎ | 137.38µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.405ms | -2.9% | -36.9% ⚠︎ | 1.240ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 718.04µs | -3.6% | -36.3% ⚠︎ | 624.63µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 181.69µs | -0.8% | -39.7% ⚠︎ | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.572ms | -4.2% | -38.0% ⚠︎ | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 800.74µs | -3.3% | -38.1% ⚠︎ | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 236.52µs | -4.2% | -31.9% ⚠︎ | 179.59µs | 356.77µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.582ms | -5.1% | -37.2% ⚠︎ | 13.578ms | 28.310ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 640.776ms | -3.5% | -5.0% | 382.869ms | 810.218ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 132.69µs | -1.3% | -43.7% ⚠︎ | 120.63µs | 243.98µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.067ms | -4.5% | -42.1% ⚠︎ | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 544.31µs | -3.3% | -42.2% ⚠︎ | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 147.87µs | -5.8% | -28.9% ⚠︎ | 98.43µs | 215.84µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 681.30µs | -7.7% | -31.0% ⚠︎ | 457.68µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 162.24µs | -4.9% | -29.7% ⚠︎ | 108.43µs | 237.00µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 725.98µs | -8.5% | -28.2% ⚠︎ | 481.00µs | 1.038ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.206ms | -3.3% | -38.1% ⚠︎ | 1.925ms | 4.032ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.174ms | -6.2% | -39.2% ⚠︎ | 1.934ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.172ms | -2.6% | -38.4% ⚠︎ | 1.818ms | 3.908ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.150ms | -0.6% | -42.3% ⚠︎ | 1.844ms | 4.087ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.372ms | -4.9% | -38.3% ⚠︎ | 1.145ms | 2.503ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.112ms | -2.7% | -36.3% ⚠︎ | 1.809ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.146ms | -1.5% | -35.3% ⚠︎ | 1.705ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 210.27µs | -6.6% | -16.8% ⚠︎ | 145.08µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 93.31µs | -2.8% | -35.2% ⚠︎ | 78.05µs | 153.96µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.090ms | -3.1% | -37.2% ⚠︎ | 921.60µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.239ms | -1.8% | -37.6% ⚠︎ | 932.57µs | 2.155ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.316ms | -1.7% | -39.1% ⚠︎ | 984.54µs | 2.307ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 30.35µs | -1.6% | -43.9% ⚠︎ | 27.07µs | 55.97µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 33.42µs | +1.7% | -38.5% ⚠︎ | 28.81µs | 56.01µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 53.05µs | -3.3% | -25.5% ⚠︎ | 39.62µs | 75.53µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 961.46µs | -7.5% | -37.5% ⚠︎ | 762.59µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
