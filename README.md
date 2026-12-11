## aui-perf nightly record

_99 points · 2026-09-03T05:27:14.273Z to 2026-12-11T04:35:31.017Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 702.44µs | +44.0% | +1.0% | 441.03µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.061ms | +39.5% | +6.4% | 668.50µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 43.81µs | +49.6% | -4.0% | 29.29µs | 58.39µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 496.01µs | +52.2% | -6.6% | 325.80µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 7.698ms | +52.1% | -5.6% | 5.060ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 210.57µs | +50.8% | -5.5% | 139.61µs | 289.54µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.936ms | +53.6% | -5.5% | 1.261ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 7.657ms | +51.1% | -6.2% | 5.067ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.20µs | +43.6% | -0.9% | 5.29µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 68.60µs | +44.3% | -0.9% | 43.62µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 272.60µs | +44.1% | -0.3% | 172.08µs | 348.01µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 86.92µs | +62.3% | +9.7% | 49.12µs | 141.65µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 51.14µs | +69.5% | +17.1% ⚠︎ | 25.29µs | 85.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 51.59µs | +59.0% | +20.9% ⚠︎ | 26.09µs | 86.10µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 251.26µs | +44.4% | -3.1% | 151.36µs | 348.12µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 58.53µs | +31.1% | +7.8% | 38.43µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 511.03µs | -1.6% | -4.6% | 406.32µs | 724.04µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 8.08µs | +30.5% | +4.7% | 5.10µs | 10.47µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 63.29µs | +31.9% | -0.7% | 43.75µs | 86.47µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 574.86µs | +46.8% | -2.5% | 368.53µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.994ms | +51.8% | -2.2% | 3.258ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 19.868ms | +54.8% | -0.6% | 12.831ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.876ms | +29.2% |  | 2.086ms | 4.387ms | 22 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 94.583ms | +62.4% |  | 58.235ms | 110.796ms | 22 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 14.506ms | +28.2% |  | 11.318ms | 20.271ms | 22 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 246.77µs | +56.7% | -15.2% ⚠︎ | 157.46µs | 366.16µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.380ms | +62.9% | -15.7% ⚠︎ | 1.462ms | 3.549ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.645ms | +65.2% | -13.7% ⚠︎ | 5.840ms | 14.192ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 213.76µs | +8.2% | -3.3% | 134.05µs | 292.71µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.825ms | +2.2% | +10.0% ⚠︎ | 809.35µs | 2.447ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 55.35µs | +26.6% | +9.6% | 33.02µs | 71.30µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 562.23µs | +29.1% | +10.7% ⚠︎ | 340.20µs | 718.31µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.017ms | +28.2% | +12.1% ⚠︎ | 1.840ms | 3.860ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 73.20µs | +30.6% | +21.1% ⚠︎ | 37.74µs | 82.07µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 760.09µs | +34.1% | +24.3% ⚠︎ | 383.15µs | 833.08µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.948ms | +25.4% | +23.9% ⚠︎ | 2.003ms | 4.389ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 35.48µs | +42.0% | +12.1% ⚠︎ | 19.93µs | 42.88µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 352.31µs | +47.5% | +16.9% ⚠︎ | 191.62µs | 423.12µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.862ms | +45.6% | +14.3% ⚠︎ | 1.030ms | 2.231ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.21µs | +37.8% | -3.5% | 0.14µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.36µs | +34.5% | -4.2% | 0.24µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.15µs | +46.0% | +3.1% | 1.43µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.57µs | +65.5% | +15.7% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 3.00µs | +42.3% | +21.2% ⚠︎ | 1.64µs | 3.51µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 27.29µs | +45.0% | +18.5% ⚠︎ | 14.52µs | 31.89µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 112.70µs | +4.6% | -0.8% | 89.29µs | 148.42µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 636.28µs | +8.6% | +7.8% | 443.75µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.123ms | +18.8% | +0.4% | 1.333ms | 2.839ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 160.54µs | +45.9% | -0.2% | 97.05µs | 208.98µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.751ms | +18.7% | -0.3% | 1.758ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 390.78µs | +25.7% | -0.4% | 247.12µs | 516.21µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 509.58µs | +12.2% | +0.2% | 349.75µs | 738.31µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 6.108ms | +27.5% | +0.1% | 3.744ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 763.63µs | +71.8% | +0.6% | 440.10µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 16.054ms | +20.7% | -3.1% | 10.436ms | 25.457ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.748ms | +28.4% | -0.6% | 1.738ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.933ms | +20.4% | +6.1% | 1.348ms | 2.860ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.450ms | +27.6% | +3.7% | 1.452ms | 3.532ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.559ms | +22.0% | +2.0% | 1.649ms | 3.813ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 17.444ms | +38.8% | +3.3% | 10.834ms | 22.986ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 18.363ms | +34.1% | +0.7% | 12.228ms | 24.553ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.159ms | -1.6% | +13.0% ⚠︎ | 745.44µs | 1.659ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.288ms | +22.2% | +5.5% | 1.409ms | 3.633ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 8.193ms | +29.0% | +8.4% | 5.386ms | 11.468ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.458ms | -9.2% | +11.7% ⚠︎ | 1.132ms | 1.793ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.171ms | +18.9% | +49.5% ⚠︎ | 1.175ms | 2.774ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.898ms | +73.9% | +64.1% ⚠︎ | 2.839ms | 8.515ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 254.00µs | +45.6% | -1.8% | 174.41µs | 364.98µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.170ms | +43.3% | +0.5% | 1.514ms | 2.948ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 228.707ms | +34.9% | +5.4% | 147.209ms | 315.896ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.390ms | +40.6% | -2.6% | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.86µs | +66.0% | -0.8% | 1.12µs | 2.38µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.52µs | +93.6% | +1.4% | 4.92µs | 10.92µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 37.39µs | +51.0% | +1.3% | 17.97µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 7.33µs | +67.9% | +0.0% | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.17µs | +40.4% | +0.9% | 13.52µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 72.45µs | +70.3% | -0.3% | 41.11µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 236.03µs | +39.5% | -6.3% | 169.24µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 5.242ms | +26.1% | +8.8% | 3.559ms | 8.611ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 31.914ms | +43.9% | +0.4% | 22.179ms | 56.308ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 412.540ms | +46.6% | +6.1% | 281.437ms | 561.414ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 467.27µs | +25.6% | +5.8% | 235.26µs | 673.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 753.59µs | +14.2% | +7.3% | 392.21µs | 1.039ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.238ms | +15.2% | -3.3% | 1.957ms | 5.904ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 484.63µs | +41.7% | +8.0% | 254.39µs | 675.28µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.253ms | +14.8% | +5.8% | 691.39µs | 1.857ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 16.567ms | +116.9% | +30.0% ⚠︎ | 6.974ms | 20.626ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 409.03µs | +5.2% | -4.5% | 227.25µs | 710.78µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 864.38µs | +5.6% | +8.8% | 498.33µs | 1.290ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 8.425ms | +57.4% | +4.9% | 3.434ms | 15.089ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 232.48µs | +52.6% | +7.2% | 119.13µs | 344.03µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 404.86µs | +24.2% | -0.2% | 237.16µs | 582.62µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.594ms | +5.3% | +7.3% | 1.711ms | 5.662ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 19.90µs | +42.7% | +53.4% ⚠︎ | 8.85µs | 25.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 33.14µs | +37.4% | +23.5% ⚠︎ | 18.40µs | 42.70µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 217.80µs | +20.4% | +4.6% | 135.77µs | 288.07µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 561.90µs | +13.2% | +24.4% ⚠︎ | 271.33µs | 760.55µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 896.85µs | +0.3% | +6.0% | 490.81µs | 1.271ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 10.324ms | +78.0% | +37.9% ⚠︎ | 3.802ms | 13.244ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 198.71µs | +41.3% | -1.6% | 137.38µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.764ms | +37.8% | -3.3% | 1.240ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 887.40µs | +37.2% | -1.7% | 624.63µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 236.19µs | +47.2% | -4.9% | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.157ms | +54.7% | +0.6% | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.072ms | +50.2% | -1.1% | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 265.28µs | +22.3% | -1.1% | 179.59µs | 356.77µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 20.872ms | +37.7% | -0.6% | 13.578ms | 28.310ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 484.347ms | -17.0% | +4.1% | 382.869ms | 810.218ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 184.15µs | +52.7% | -2.1% | 120.63µs | 243.98µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.555ms | +62.2% | -0.9% | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 787.99µs | +57.0% | -1.2% | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 167.05µs | +28.3% | +0.5% | 98.43µs | 215.84µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 743.14µs | +20.1% | -3.9% | 457.68µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 177.71µs | +22.8% | -2.2% | 108.43µs | 237.00µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 803.99µs | +21.7% | -0.8% | 481.00µs | 1.038ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.685ms | +31.8% | -0.5% | 1.925ms | 4.032ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.748ms | +33.7% | -1.0% | 1.934ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.691ms | +33.4% | +0.2% | 1.818ms | 3.908ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.722ms | +36.0% | -0.4% | 1.844ms | 4.087ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.629ms | +27.5% | -4.6% | 1.145ms | 2.503ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.548ms | +31.8% | +0.6% | 1.809ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.519ms | +30.3% | -1.2% | 1.705ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 201.81µs | +26.7% | -0.1% | 145.08µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 107.71µs | +34.5% | -1.4% | 78.05µs | 153.96µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.325ms | +29.6% | -0.2% | 921.60µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.846ms | +64.2% | +29.3% ⚠︎ | 932.57µs | 2.155ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.288ms | +88.8% | +55.7% ⚠︎ | 984.54µs | 2.307ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 49.62µs | +80.5% | +28.8% ⚠︎ | 27.07µs | 55.97µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 49.77µs | +67.6% | +24.1% ⚠︎ | 28.81µs | 56.01µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 115.62µs | +181.4% | +111.7% ⚠︎ | 39.62µs | 115.62µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.188ms | +35.9% | +3.0% | 762.59µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
