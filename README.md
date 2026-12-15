## aui-perf nightly record

_103 points · 2026-09-03T05:27:14.273Z to 2026-12-15T04:35:40.381Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 695.51µs | -0.0% | -17.8% ⚠︎ | 435.44µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.051ms | +0.8% | -13.0% ⚠︎ | 668.50µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 44.42µs | +3.9% | -21.1% ⚠︎ | 29.29µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 505.16µs | +1.0% | -21.4% ⚠︎ | 325.80µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 7.813ms | +0.1% | -22.4% ⚠︎ | 5.060ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 214.06µs | +1.5% | -23.3% ⚠︎ | 139.61µs | 287.26µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.965ms | -0.4% | -21.9% ⚠︎ | 1.261ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 7.820ms | +0.4% | -20.7% ⚠︎ | 5.067ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.32µs | +0.5% | -13.7% ⚠︎ | 5.23µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 68.66µs | -1.2% | -19.9% ⚠︎ | 43.17µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 267.43µs | -1.4% | -21.4% ⚠︎ | 169.40µs | 344.63µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 89.79µs | +3.0% | -35.8% ⚠︎ | 49.12µs | 138.43µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 50.68µs | -0.0% | -38.2% ⚠︎ | 25.29µs | 82.82µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 52.88µs | -0.4% | -35.8% ⚠︎ | 26.09µs | 83.42µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 255.06µs | -0.4% | -18.7% ⚠︎ | 151.36µs | 325.38µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 63.43µs | +2.5% | -10.6% ⚠︎ | 38.43µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 517.86µs | +2.6% | -21.0% ⚠︎ | 406.32µs | 775.36µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 8.25µs | +0.5% | -15.7% ⚠︎ | 5.10µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 66.31µs | +1.3% | -20.1% ⚠︎ | 43.75µs | 85.81µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 591.28µs | +1.8% | -20.5% ⚠︎ | 361.05µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 5.162ms | +3.5% | -13.9% ⚠︎ | 3.204ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 20.137ms | +1.9% | -14.4% ⚠︎ | 12.622ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.955ms | +2.1% |  | 1.906ms | 4.387ms | 26 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 100.257ms | +13.0% |  | 58.235ms | 110.796ms | 26 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 15.168ms | +7.2% |  | 10.361ms | 20.271ms | 26 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 250.76µs | +0.4% | -28.5% ⚠︎ | 157.46µs | 362.46µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.460ms | +1.9% | -24.4% ⚠︎ | 1.462ms | 3.524ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.820ms | +0.6% | -24.7% ⚠︎ | 5.840ms | 13.943ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 219.62µs | +1.0% | -18.7% ⚠︎ | 134.05µs | 285.35µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.009ms | +18.9% | -8.2% | 809.35µs | 2.502ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 55.95µs | -0.3% | -18.6% ⚠︎ | 33.02µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 571.59µs | -0.5% | -18.6% ⚠︎ | 340.20µs | 781.95µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.022ms | -0.7% | -18.6% ⚠︎ | 1.840ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 73.52µs | +7.3% | -8.3% | 37.74µs | 97.86µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 751.62µs | +5.9% | -6.2% | 383.15µs | 993.64µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.027ms | +8.1% | -3.8% | 2.003ms | 5.430ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 35.06µs | +10.0% | -15.9% ⚠︎ | 19.93µs | 46.61µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 348.55µs | +16.9% | -17.6% ⚠︎ | 191.62µs | 464.89µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.830ms | +15.7% | -17.4% ⚠︎ | 1.030ms | 2.504ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.21µs | -2.2% | -26.6% ⚠︎ | 0.14µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.36µs | +0.0% | -21.3% ⚠︎ | 0.24µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.20µs | +3.0% | -8.7% | 1.40µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.58µs | +19.9% | -12.4% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 3.03µs | +18.9% | -12.4% ⚠︎ | 1.64µs | 4.07µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 27.23µs | +17.7% | -14.6% ⚠︎ | 14.52µs | 37.18µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 112.09µs | -0.9% | -22.4% ⚠︎ | 87.63µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 631.78µs | +3.0% | -21.3% ⚠︎ | 443.75µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.120ms | -0.4% | -24.4% ⚠︎ | 1.321ms | 2.835ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 160.52µs | -0.3% | -22.5% ⚠︎ | 97.05µs | 207.53µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.767ms | +0.5% | -26.7% ⚠︎ | 1.751ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 393.21µs | +0.9% | -22.9% ⚠︎ | 221.26µs | 513.94µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 514.83µs | +1.5% | -28.0% ⚠︎ | 349.75µs | 730.35µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.637ms | -7.8% | -30.6% ⚠︎ | 3.553ms | 7.897ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 735.82µs | -3.5% | -21.2% ⚠︎ | 440.08µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 16.001ms | -0.3% | -34.6% ⚠︎ | 10.312ms | 24.388ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.777ms | +0.7% | -23.5% ⚠︎ | 1.738ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.952ms | +0.4% | -30.3% ⚠︎ | 1.344ms | 2.818ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.488ms | +2.9% | -18.0% ⚠︎ | 1.452ms | 3.129ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.527ms | +0.6% | -22.6% ⚠︎ | 1.649ms | 3.353ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 17.724ms | +3.7% | -16.9% ⚠︎ | 10.834ms | 22.210ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 18.453ms | +1.5% | -17.8% ⚠︎ | 12.006ms | 23.301ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.138ms | +2.6% | -24.3% ⚠︎ | 745.44µs | 1.568ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.323ms | +1.9% | -26.1% ⚠︎ | 1.409ms | 3.166ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 8.441ms | +10.9% | -16.6% ⚠︎ | 5.386ms | 10.254ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.450ms | -0.3% | +23.3% ⚠︎ | 1.132ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.249ms | +2.5% | +17.7% ⚠︎ | 1.175ms | 2.933ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 7.465ms | +11.2% | +50.7% ⚠︎ | 2.839ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 265.80µs | +6.0% | -20.2% ⚠︎ | 174.41µs | 339.09µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.363ms | +11.2% | -12.5% ⚠︎ | 1.495ms | 2.895ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 233.056ms | +3.1% | -21.6% ⚠︎ | 147.209ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 11.160ms | +4.7% | -11.6% ⚠︎ | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.90µs | +3.8% | -14.7% ⚠︎ | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 10.13µs | +8.1% | +7.2% | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 38.48µs | +2.0% | +0.0% | 17.73µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 7.34µs | +31.4% | +14.4% ⚠︎ | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.97µs | +3.5% | +4.4% | 13.52µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 72.62µs | +33.4% | +15.9% ⚠︎ | 41.11µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 247.60µs | +8.6% | -8.7% | 156.97µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 5.759ms | +5.7% | -16.4% ⚠︎ | 3.190ms | 7.091ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 36.351ms | +14.3% | -20.1% ⚠︎ | 21.922ms | 47.566ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 426.605ms | +4.1% | -8.8% | 281.437ms | 489.768ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 463.48µs | +0.2% | -26.2% ⚠︎ | 229.90µs | 647.68µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 751.51µs | -2.4% | -15.5% ⚠︎ | 392.21µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 5.141ms | +42.9% | +16.8% ⚠︎ | 1.919ms | 5.257ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 458.95µs | -5.5% | -26.8% ⚠︎ | 243.51µs | 653.38µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.303ms | -0.9% | -11.6% ⚠︎ | 691.39µs | 1.705ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 17.579ms | +39.1% | +22.5% ⚠︎ | 6.704ms | 17.579ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 491.35µs | +15.4% | -15.5% ⚠︎ | 221.16µs | 634.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 952.57µs | +8.2% | -16.2% ⚠︎ | 498.33µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 13.630ms | +38.8% | +86.8% ⚠︎ | 3.434ms | 13.630ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 269.23µs | -2.8% | -16.1% ⚠︎ | 119.13µs | 346.32µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 425.00µs | +1.8% | -23.0% ⚠︎ | 237.16µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 3.071ms | +19.3% | -10.1% ⚠︎ | 1.617ms | 4.001ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 21.44µs | +9.5% | -9.7% | 8.85µs | 31.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 33.06µs | +0.8% | -14.9% ⚠︎ | 18.40µs | 45.13µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 212.10µs | +0.6% | -24.8% ⚠︎ | 131.76µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 579.49µs | +1.3% | -19.7% ⚠︎ | 271.33µs | 735.60µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.017ms | +2.1% | -8.1% | 490.81µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 14.455ms | +92.1% | +76.3% ⚠︎ | 3.802ms | 14.455ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 198.48µs | +0.9% | -23.7% ⚠︎ | 133.24µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.751ms | +0.9% | -21.9% ⚠︎ | 1.207ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 890.39µs | +1.5% | -21.7% ⚠︎ | 603.10µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 237.39µs | -2.1% | -25.2% ⚠︎ | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.136ms | -0.7% | -17.3% ⚠︎ | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.063ms | -0.5% | -19.2% ⚠︎ | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 265.33µs | +0.2% | -24.7% ⚠︎ | 176.81µs | 352.80µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 21.174ms | +2.3% | -20.7% ⚠︎ | 13.269ms | 27.110ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 501.122ms | +2.4% | -24.0% ⚠︎ | 366.972ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 183.84µs | -2.5% | -23.1% ⚠︎ | 120.63µs | 242.90µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.560ms | +1.0% | -16.3% ⚠︎ | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 797.06µs | +0.8% | -16.2% ⚠︎ | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 167.10µs | +1.1% | -20.4% ⚠︎ | 95.01µs | 211.62µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 769.40µs | +2.4% | -21.2% ⚠︎ | 437.70µs | 971.92µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 180.18µs | -3.1% | -22.4% ⚠︎ | 105.23µs | 231.84µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 828.80µs | +2.8% | -18.5% ⚠︎ | 470.30µs | 1.022ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.729ms | -19.5% | -24.7% ⚠︎ | 1.828ms | 3.804ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.769ms | -19.0% | -23.5% ⚠︎ | 1.871ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.719ms | -18.8% | -23.3% ⚠︎ | 1.818ms | 3.783ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.779ms | +2.3% | -26.5% ⚠︎ | 1.728ms | 3.818ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.650ms | -33.7% | -25.1% ⚠︎ | 1.133ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.562ms | +3.3% | -25.0% ⚠︎ | 1.769ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.548ms | +3.7% | -24.2% ⚠︎ | 1.654ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 224.16µs | -13.0% | -7.2% | 139.80µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 108.97µs | -4.8% | -25.4% ⚠︎ | 77.65µs | 150.58µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.345ms | +6.0% | -23.7% ⚠︎ | 913.66µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.917ms | +33.2% | -6.3% | 932.57µs | 2.572ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.350ms | +56.4% | +9.0% | 984.54µs | 3.125ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 49.14µs | +27.6% | -8.5% | 27.07µs | 65.52µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 49.94µs | +24.3% | -7.9% | 28.81µs | 65.57µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 114.90µs | +114.7% | +67.8% ⚠︎ | 39.62µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.237ms | +8.8% | -19.7% ⚠︎ | 762.59µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
