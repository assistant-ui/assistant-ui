## aui-perf nightly record

_100 points · 2026-09-03T05:27:14.273Z to 2026-12-12T04:33:27.179Z · latest runner: AMD EPYC 9V45 96-Core Processor · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 435.44µs | -10.7% | -50.4% ⚠︎ | 435.44µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 670.87µs | -11.8% | -45.7% ⚠︎ | 668.50µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 31.10µs | +6.2% | -46.7% ⚠︎ | 29.29µs | 58.12µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 348.87µs | +7.1% | -46.7% ⚠︎ | 325.80µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.335ms | +5.4% | -48.2% ⚠︎ | 5.060ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 142.48µs | +2.1% | -50.8% ⚠︎ | 139.61µs | 287.26µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.348ms | +6.9% | -47.7% ⚠︎ | 1.261ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.384ms | +6.3% | -47.0% ⚠︎ | 5.067ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 5.23µs | -8.5% | -47.3% ⚠︎ | 5.23µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 43.17µs | -9.2% | -50.9% ⚠︎ | 43.17µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 169.40µs | -10.5% | -51.3% ⚠︎ | 169.40µs | 344.63µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 50.09µs | -6.5% | -64.6% ⚠︎ | 49.12µs | 139.87µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 27.16µs | -10.0% | -68.1% ⚠︎ | 25.29µs | 82.82µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 29.37µs | -9.5% | -65.9% ⚠︎ | 26.09µs | 83.42µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 154.96µs | -10.9% | -55.5% ⚠︎ | 151.36µs | 321.38µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 41.36µs | -7.4% | -45.0% ⚠︎ | 38.43µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 429.06µs | -17.4% | -40.7% ⚠︎ | 406.32µs | 702.62µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 5.73µs | -7.3% | -45.2% ⚠︎ | 5.10µs | 10.25µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 47.08µs | -1.9% | -45.6% ⚠︎ | 43.75µs | 83.56µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 361.05µs | -7.8% | -53.5% ⚠︎ | 361.05µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.204ms | -2.6% | -47.7% ⚠︎ | 3.204ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 12.622ms | -1.6% | -48.3% ⚠︎ | 12.622ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 1.906ms | -14.4% |  | 1.906ms | 4.387ms | 23 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 62.464ms | +7.3% |  | 58.235ms | 110.796ms | 23 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 10.361ms | -8.5% |  | 10.361ms | 20.271ms | 23 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 168.14µs | +6.8% | -54.1% ⚠︎ | 157.46µs | 362.46µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.626ms | +11.3% | -54.2% ⚠︎ | 1.462ms | 3.524ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.384ms | +9.3% | -55.0% ⚠︎ | 5.840ms | 13.943ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 141.42µs | -28.4% | -51.7% ⚠︎ | 134.05µs | 284.57µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.030ms | -42.3% | -57.9% ⚠︎ | 809.35µs | 2.376ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 36.11µs | -17.4% | -49.4% ⚠︎ | 33.02µs | 70.70µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 363.14µs | -16.6% | -49.2% ⚠︎ | 340.20µs | 718.31µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.021ms | -14.2% | -47.7% ⚠︎ | 1.840ms | 3.849ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 46.23µs | -17.5% | -43.7% ⚠︎ | 37.74µs | 80.71µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 475.20µs | -16.2% | -43.0% ⚠︎ | 383.15µs | 811.70µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 2.615ms | -17.0% | -40.4% ⚠︎ | 2.003ms | 4.290ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 22.37µs | -10.5% | -47.8% ⚠︎ | 19.93µs | 42.28µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 217.08µs | -9.1% | -48.5% ⚠︎ | 191.62µs | 423.12µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.147ms | -10.3% | -48.6% ⚠︎ | 1.030ms | 2.227ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.15µs | -2.4% | -48.3% ⚠︎ | 0.14µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.26µs | -3.8% | -44.5% ⚠︎ | 0.24µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.40µs | -4.7% | -43.0% ⚠︎ | 1.40µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.42µs | +22.5% | -38.1% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 1.97µs | -6.4% | -43.8% ⚠︎ | 1.64µs | 3.51µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 17.88µs | -5.0% | -43.8% ⚠︎ | 14.52µs | 31.89µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 87.63µs | -18.6% | -41.0% ⚠︎ | 87.63µs | 147.55µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 464.85µs | -20.7% | -47.0% ⚠︎ | 443.75µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.321ms | -26.1% | -53.5% ⚠︎ | 1.321ms | 2.835ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 97.35µs | -11.5% | -53.4% ⚠︎ | 97.05µs | 207.53µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 1.751ms | -24.5% | -52.9% ⚠︎ | 1.751ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 221.26µs | -28.8% | -57.1% ⚠︎ | 221.26µs | 513.94µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 354.02µs | -22.1% | -52.0% ⚠︎ | 349.75µs | 730.35µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 3.553ms | -25.9% | -55.6% ⚠︎ | 3.553ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 440.08µs | -1.0% | -53.3% ⚠︎ | 440.08µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 10.312ms | -22.5% | -59.5% ⚠︎ | 10.312ms | 24.748ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 1.745ms | -18.4% | -53.5% ⚠︎ | 1.738ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.344ms | -16.3% | -53.0% ⚠︎ | 1.344ms | 2.818ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 1.549ms | -19.3% | -56.1% ⚠︎ | 1.452ms | 3.129ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 1.694ms | -19.2% | -55.6% ⚠︎ | 1.649ms | 3.353ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 10.928ms | -13.0% | -52.5% ⚠︎ | 10.834ms | 22.210ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 12.006ms | -12.3% | -51.1% ⚠︎ | 12.006ms | 23.301ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 869.20µs | -26.2% | -47.6% ⚠︎ | 745.44µs | 1.548ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.477ms | -21.1% | -59.3% ⚠︎ | 1.409ms | 3.145ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 5.559ms | -12.4% | -51.5% ⚠︎ | 5.386ms | 10.150ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.421ms | -11.5% | +17.4% ⚠︎ | 1.132ms | 1.793ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.539ms | -15.7% | -18.8% ⚠︎ | 1.175ms | 2.774ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 4.009ms | +1.1% | -7.4% | 2.839ms | 8.515ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 178.29µs | +2.2% | -51.2% ⚠︎ | 174.41µs | 339.09µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.495ms | -1.3% | -49.3% ⚠︎ | 1.495ms | 2.895ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 157.129ms | -7.3% | -49.5% ⚠︎ | 147.209ms | 315.896ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 7.589ms | +2.7% | -43.2% ⚠︎ | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.24µs | +10.4% | -47.9% ⚠︎ | 1.12µs | 2.36µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.47µs | +11.2% | -48.8% ⚠︎ | 4.92µs | 10.92µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 17.73µs | -28.4% | -62.9% ⚠︎ | 17.73µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.52µs | +3.5% | -29.8% ⚠︎ | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 14.51µs | +1.0% | -35.5% ⚠︎ | 13.52µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 44.30µs | +4.1% | -29.8% ⚠︎ | 41.11µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 156.97µs | -7.2% | -49.6% ⚠︎ | 156.97µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 3.190ms | -23.2% | -63.0% ⚠︎ | 3.190ms | 7.091ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 21.922ms | -1.2% | -61.1% ⚠︎ | 21.922ms | 47.566ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 329.145ms | +17.0% | -41.4% ⚠︎ | 281.437ms | 489.768ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 229.90µs | -38.2% | -65.8% ⚠︎ | 229.90µs | 642.58µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 418.00µs | -36.7% | -56.8% ⚠︎ | 392.21µs | 1.039ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 1.919ms | -31.7% | -67.5% ⚠︎ | 1.919ms | 5.257ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 243.51µs | -28.8% | -63.6% ⚠︎ | 243.51µs | 675.28µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 734.77µs | -32.7% | -60.4% ⚠︎ | 691.39µs | 1.705ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 6.704ms | -12.2% | -67.5% ⚠︎ | 6.704ms | 17.063ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 221.16µs | -43.1% | -68.9% ⚠︎ | 221.16µs | 614.58µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 518.83µs | -36.6% | -59.8% ⚠︎ | 498.33µs | 1.278ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 4.189ms | -21.7% | -72.2% ⚠︎ | 3.434ms | 11.469ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 122.71µs | -19.4% | -64.3% ⚠︎ | 119.13µs | 337.38µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 245.17µs | -24.8% | -57.9% ⚠︎ | 237.16µs | 577.09µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.617ms | -34.4% | -71.4% ⚠︎ | 1.617ms | 4.001ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 12.00µs | -13.9% | -52.4% ⚠︎ | 8.85µs | 25.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 20.94µs | -13.2% | -50.3% ⚠︎ | 18.40µs | 42.70µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 131.76µs | -27.2% | -52.9% ⚠︎ | 131.76µs | 288.07µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 358.36µs | -27.8% | -52.9% ⚠︎ | 271.33µs | 733.19µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 543.52µs | -39.2% | -55.5% ⚠︎ | 490.81µs | 1.271ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 4.030ms | -30.5% | -69.6% ⚠︎ | 3.802ms | 10.324ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 133.24µs | -5.3% | -50.4% ⚠︎ | 133.24µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.207ms | -5.7% | -47.2% ⚠︎ | 1.207ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 603.10µs | -6.8% | -47.6% ⚠︎ | 603.10µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 162.87µs | +1.5% | -49.9% ⚠︎ | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.458ms | +4.6% | -45.6% ⚠︎ | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 737.23µs | +3.3% | -45.5% ⚠︎ | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 176.81µs | -18.5% | -50.4% ⚠︎ | 176.81µs | 352.80µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 13.269ms | -12.5% | -53.1% ⚠︎ | 13.269ms | 27.110ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 366.972ms | -37.1% | -48.4% ⚠︎ | 366.972ms | 810.218ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 126.00µs | +4.4% | -48.4% ⚠︎ | 120.63µs | 242.90µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.055ms | +10.1% | -44.5% ⚠︎ | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 540.85µs | +7.7% | -44.0% ⚠︎ | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 95.01µs | -27.0% | -56.0% ⚠︎ | 95.01µs | 212.80µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 437.70µs | -29.3% | -56.5% ⚠︎ | 437.70µs | 983.67µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 105.23µs | -27.3% | -55.6% ⚠︎ | 105.23µs | 232.12µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 470.30µs | -28.8% | -54.7% ⚠︎ | 470.30µs | 1.022ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 1.828ms | -10.3% | -54.7% ⚠︎ | 1.828ms | 3.804ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 1.871ms | -9.0% | -51.0% ⚠︎ | 1.871ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 1.823ms | -9.7% | -53.4% ⚠︎ | 1.818ms | 3.783ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 1.728ms | -13.7% | -57.7% ⚠︎ | 1.728ms | 3.780ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.133ms | -11.3% | -54.7% ⚠︎ | 1.133ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 1.769ms | -8.5% | -49.3% ⚠︎ | 1.769ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 1.654ms | -14.5% | -51.1% ⚠︎ | 1.654ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 139.80µs | -12.2% | -44.4% ⚠︎ | 139.80µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 77.65µs | -3.0% | -49.6% ⚠︎ | 77.65µs | 150.58µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 913.66µs | -10.6% | -47.3% ⚠︎ | 913.66µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.240ms | +10.2% | -42.1% ⚠︎ | 932.57µs | 2.155ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.450ms | +19.6% | -34.7% ⚠︎ | 984.54µs | 2.307ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 35.22µs | +28.1% | -37.1% ⚠︎ | 27.07µs | 54.52µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 37.58µs | +26.5% | -32.9% ⚠︎ | 28.81µs | 54.70µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 83.33µs | +102.8% | +10.3% ⚠︎ | 39.62µs | 115.62µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 813.41µs | -7.0% | -48.2% ⚠︎ | 762.59µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
