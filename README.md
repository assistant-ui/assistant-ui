## aui-perf nightly record

_104 points · 2026-09-03T05:27:14.273Z to 2026-12-16T04:29:37.649Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.15.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 513.49µs | -26.2% | -39.3% ⚠︎ | 435.44µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 786.62µs | -24.5% | -34.9% ⚠︎ | 668.50µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 32.09µs | -25.0% | -43.0% ⚠︎ | 29.29µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 345.97µs | -30.8% | -46.2% ⚠︎ | 325.80µs | 684.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.297ms | -32.1% | -47.4% ⚠︎ | 5.060ms | 10.600ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 145.77µs | -30.9% | -47.7% ⚠︎ | 139.61µs | 287.26µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.352ms | -31.5% | -46.2% ⚠︎ | 1.261ms | 2.673ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.308ms | -31.9% | -46.2% ⚠︎ | 5.067ms | 10.547ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.06µs | -26.8% | -37.1% ⚠︎ | 5.23µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 50.47µs | -27.4% | -41.1% ⚠︎ | 43.17µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 198.04µs | -27.0% | -41.8% ⚠︎ | 169.40µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 57.08µs | -34.5% | -59.2% ⚠︎ | 49.12µs | 138.43µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 32.00µs | -36.9% | -61.0% ⚠︎ | 25.29µs | 82.82µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 32.69µs | -38.5% | -60.3% ⚠︎ | 26.09µs | 83.42µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 186.27µs | -27.3% | -40.6% ⚠︎ | 151.36µs | 325.38µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 46.02µs | -25.7% | -35.2% ⚠︎ | 38.43µs | 76.80µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 431.26µs | -14.6% | -34.2% ⚠︎ | 406.32µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.42µs | -21.7% | -34.3% ⚠︎ | 5.10µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 50.41µs | -23.0% | -39.2% ⚠︎ | 43.75µs | 85.81µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 411.60µs | -29.1% | -44.7% ⚠︎ | 361.05µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.500ms | -29.8% | -41.6% ⚠︎ | 3.204ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 13.523ms | -31.6% | -42.5% ⚠︎ | 12.622ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.229ms | -23.0% |  | 1.906ms | 4.387ms | 27 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 57.519ms | -35.2% |  | 57.519ms | 110.796ms | 27 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 11.405ms | -19.4% |  | 10.361ms | 20.271ms | 27 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 168.84µs | -32.4% | -51.8% ⚠︎ | 157.46µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.575ms | -34.8% | -51.6% ⚠︎ | 1.462ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.207ms | -36.4% | -52.4% ⚠︎ | 5.840ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 185.75µs | -14.6% | -31.2% ⚠︎ | 134.05µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.000ms | +18.4% | -8.6% | 809.35µs | 2.502ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 46.44µs | -17.3% | -32.4% ⚠︎ | 33.02µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 458.28µs | -20.2% | -34.8% ⚠︎ | 340.20µs | 781.95µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.474ms | -18.7% | -33.3% ⚠︎ | 1.840ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 64.72µs | -5.6% | -19.2% ⚠︎ | 37.74µs | 97.86µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 642.47µs | -9.5% | -19.8% ⚠︎ | 383.15µs | 993.64µs | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.429ms | -7.9% | -18.1% ⚠︎ | 2.003ms | 5.430ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 30.25µs | -5.1% | -27.4% ⚠︎ | 19.93µs | 46.61µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 292.79µs | -1.8% | -30.8% ⚠︎ | 191.62µs | 464.89µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.546ms | -2.3% | -30.2% ⚠︎ | 1.030ms | 2.504ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.17µs | -20.7% | -40.5% ⚠︎ | 0.14µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | -16.8% | -34.5% ⚠︎ | 0.24µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.55µs | -27.1% | -35.4% ⚠︎ | 1.40µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.40µs | -17.5% | -39.7% ⚠︎ | 0.34µs | 0.70µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.55µs | -0.0% | -26.3% ⚠︎ | 1.64µs | 4.07µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 23.26µs | +0.5% | -27.1% ⚠︎ | 14.52µs | 37.18µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 110.70µs | -2.2% | -23.3% ⚠︎ | 87.63µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 632.26µs | +3.1% | -21.2% ⚠︎ | 443.75µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.961ms | -7.8% | -30.0% ⚠︎ | 1.321ms | 2.835ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.43µs | -26.5% | -42.8% ⚠︎ | 97.05µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.523ms | -8.4% | -33.1% ⚠︎ | 1.751ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 329.79µs | -15.4% | -35.4% ⚠︎ | 221.26µs | 513.94µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 483.13µs | -4.7% | -32.4% ⚠︎ | 349.75µs | 730.35µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.765ms | -5.7% | -29.0% ⚠︎ | 3.553ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 480.38µs | -37.0% | -48.5% ⚠︎ | 440.08µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.068ms | -12.4% | -42.5% ⚠︎ | 10.312ms | 24.388ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.306ms | -16.4% | -36.5% ⚠︎ | 1.738ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.752ms | -9.9% | -37.4% ⚠︎ | 1.344ms | 2.818ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.017ms | -16.6% | -33.5% ⚠︎ | 1.452ms | 3.129ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.195ms | -12.6% | -32.8% ⚠︎ | 1.649ms | 3.353ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.613ms | -20.4% | -36.2% ⚠︎ | 10.834ms | 22.210ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.688ms | -19.2% | -34.6% ⚠︎ | 12.006ms | 23.301ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.161ms | +4.7% | -22.7% ⚠︎ | 745.44µs | 1.568ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.921ms | -15.7% | -38.9% ⚠︎ | 1.409ms | 3.166ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.550ms | -13.9% | -35.2% ⚠︎ | 5.386ms | 10.254ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.615ms | +10.9% | +37.3% ⚠︎ | 1.132ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.937ms | -11.7% | +1.4% | 1.175ms | 2.933ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 5.920ms | -11.8% | +19.6% ⚠︎ | 2.839ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 177.13µs | -29.4% | -46.8% ⚠︎ | 174.41µs | 339.09µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.504ms | -29.2% | -44.3% ⚠︎ | 1.495ms | 2.895ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 185.937ms | -17.7% | -37.4% ⚠︎ | 147.209ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 7.861ms | -26.3% | -37.7% ⚠︎ | 7.390ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.17µs | -36.0% | -47.4% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.38µs | -42.6% | -43.0% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 25.22µs | -33.1% | -34.4% ⚠︎ | 17.73µs | 48.41µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.71µs | -15.7% | -26.7% ⚠︎ | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.16µs | -25.2% | -24.5% ⚠︎ | 13.52µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.70µs | -16.1% | -27.0% ⚠︎ | 41.11µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 176.73µs | -22.5% | -34.8% ⚠︎ | 156.97µs | 347.79µs | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.001ms | -26.6% | -41.9% ⚠︎ | 3.190ms | 7.091ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 23.214ms | -27.0% | -49.0% ⚠︎ | 21.922ms | 47.566ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 282.789ms | -31.0% | -39.5% ⚠︎ | 281.437ms | 489.768ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 377.08µs | -18.4% | -39.9% ⚠︎ | 229.90µs | 647.68µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 615.23µs | -20.1% | -30.8% ⚠︎ | 392.21µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.913ms | -19.0% | -33.8% ⚠︎ | 1.919ms | 5.257ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 343.89µs | -29.2% | -45.2% ⚠︎ | 243.51µs | 653.38µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.142ms | -13.1% | -22.5% ⚠︎ | 691.39µs | 1.705ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 7.944ms | -37.1% | -44.6% ⚠︎ | 6.704ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 325.53µs | -23.6% | -44.0% ⚠︎ | 221.16µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 890.60µs | +1.1% | -21.6% ⚠︎ | 498.33µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.753ms | -41.4% | -21.1% ⚠︎ | 3.434ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 149.98µs | -45.8% | -53.3% ⚠︎ | 119.13µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 354.22µs | -15.2% | -35.9% ⚠︎ | 237.16µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.408ms | -6.5% | -29.5% ⚠︎ | 1.617ms | 4.001ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 14.72µs | -24.8% | -38.0% ⚠︎ | 8.85µs | 31.51µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 25.83µs | -21.2% | -33.5% ⚠︎ | 18.40µs | 45.13µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 183.71µs | -12.9% | -34.8% ⚠︎ | 131.76µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 518.89µs | -9.3% | -28.1% ⚠︎ | 271.33µs | 735.60µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 944.72µs | -5.1% | -14.6% ⚠︎ | 490.81µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.953ms | -20.9% | -27.4% ⚠︎ | 3.802ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 147.42µs | -25.1% | -43.3% ⚠︎ | 133.24µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.339ms | -22.8% | -40.3% ⚠︎ | 1.207ms | 2.346ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 673.62µs | -23.2% | -40.8% ⚠︎ | 603.10µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 165.92µs | -31.6% | -47.7% ⚠︎ | 160.51µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.480ms | -31.2% | -42.7% ⚠︎ | 1.394ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 754.04µs | -29.5% | -42.7% ⚠︎ | 713.55µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 230.18µs | -13.1% | -34.7% ⚠︎ | 176.81µs | 352.80µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.058ms | -22.4% | -39.8% ⚠︎ | 13.269ms | 27.110ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 633.356ms | +29.5% | -4.0% | 366.972ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 122.13µs | -35.2% | -48.9% ⚠︎ | 120.63µs | 242.90µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.022ms | -33.9% | -45.2% ⚠︎ | 958.52µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 525.74µs | -33.5% | -44.8% ⚠︎ | 501.96µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 139.74µs | -15.5% | -33.4% ⚠︎ | 95.01µs | 211.62µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 661.92µs | -11.9% | -32.2% ⚠︎ | 437.70µs | 971.92µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 149.67µs | -19.5% | -35.5% ⚠︎ | 105.23µs | 231.84µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 700.43µs | -13.2% | -31.1% ⚠︎ | 470.30µs | 1.022ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.179ms | -35.7% | -39.9% ⚠︎ | 1.828ms | 3.804ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.214ms | -35.2% | -38.8% ⚠︎ | 1.871ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.160ms | -35.5% | -39.1% ⚠︎ | 1.818ms | 3.783ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.079ms | -23.5% | -45.0% ⚠︎ | 1.728ms | 3.818ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.353ms | -45.6% | -38.6% ⚠︎ | 1.133ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.095ms | -15.6% | -38.7% ⚠︎ | 1.769ms | 3.535ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.021ms | -17.8% | -39.9% ⚠︎ | 1.654ms | 3.549ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 154.38µs | -40.1% | -36.1% ⚠︎ | 139.80µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 92.57µs | -19.2% | -36.6% ⚠︎ | 77.65µs | 150.58µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.109ms | -12.6% | -37.1% ⚠︎ | 913.66µs | 1.901ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.610ms | +11.9% | -21.3% ⚠︎ | 932.57µs | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.842ms | +22.6% | -14.5% ⚠︎ | 984.54µs | 3.125ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 39.61µs | +2.8% | -26.3% ⚠︎ | 27.07µs | 65.52µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 39.72µs | -1.2% | -26.7% ⚠︎ | 28.81µs | 65.57µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 90.42µs | +69.0% | +32.0% ⚠︎ | 39.62µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.013ms | -10.9% | -34.2% ⚠︎ | 762.59µs | 1.717ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
