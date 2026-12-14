## aui-perf nightly record

_102 points · 2026-09-03T05:27:14.273Z to 2026-12-14T04:37:17.042Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 522.06µs | -0.5% | -25.9% ⚠︎ | 435.44µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 807.96µs | +1.1% | -20.1% ⚠︎ | 668.50µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 35.80µs | +10.5% | -21.5% ⚠︎ | 29.29µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 354.42µs | +1.1% | -33.2% ⚠︎ | 325.80µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.457ms | +0.2% | -33.3% ⚠︎ | 5.060ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 153.63µs | +4.0% | -30.9% ⚠︎ | 139.61µs | 287.26µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.390ms | +4.0% | -34.6% ⚠︎ | 1.261ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.529ms | +2.6% | -31.8% ⚠︎ | 5.067ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.19µs | +0.2% | -25.7% ⚠︎ | 5.23µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 51.02µs | -0.3% | -27.5% ⚠︎ | 43.17µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 201.42µs | +0.2% | -26.7% ⚠︎ | 169.40µs | 344.63µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 62.14µs | +7.2% | -24.8% ⚠︎ | 49.12µs | 139.87µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 33.07µs | +4.8% | -25.6% ⚠︎ | 25.29µs | 82.82µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 34.44µs | +1.2% | -18.9% ⚠︎ | 26.09µs | 83.42µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 197.63µs | +5.2% | -23.1% ⚠︎ | 151.36µs | 325.38µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 48.92µs | +3.5% | -8.4% | 38.43µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 549.76µs | +23.0% | +3.9% | 406.32µs | 775.36µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.81µs | +3.3% | -11.2% ⚠︎ | 5.10µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 51.85µs | +2.2% | -17.6% ⚠︎ | 43.75µs | 85.81µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 418.85µs | -0.6% | -29.0% ⚠︎ | 361.05µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.561ms | +0.6% | -29.9% ⚠︎ | 3.204ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 13.825ms | +0.8% | -30.7% ⚠︎ | 12.622ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.465ms | +1.4% |  | 1.906ms | 4.387ms | 25 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 62.068ms | +4.4% |  | 58.235ms | 110.796ms | 25 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 12.124ms | +3.6% |  | 10.361ms | 20.271ms | 25 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 170.21µs | -0.4% | -41.3% ⚠︎ | 157.46µs | 362.46µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.590ms | -0.7% | -43.9% ⚠︎ | 1.462ms | 3.524ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.233ms | -0.6% | -43.7% ⚠︎ | 5.840ms | 13.943ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 184.01µs | -3.0% | -14.9% ⚠︎ | 134.05µs | 285.35µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.083ms | +51.3% | +33.8% ⚠︎ | 809.35µs | 2.502ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 48.06µs | -0.1% | -4.8% | 33.02µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 475.80µs | +0.7% | -6.9% | 340.20µs | 781.95µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.549ms | +1.2% | -6.0% | 1.840ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 64.94µs | +7.0% | +9.0% | 37.74µs | 97.86µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 654.53µs | +7.0% | +8.3% | 383.15µs | 993.64µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.532ms | +5.9% | +11.1% ⚠︎ | 2.003ms | 5.430ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 30.57µs | +11.7% | -1.5% | 19.93µs | 46.61µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 293.16µs | +12.1% | -1.5% | 191.62µs | 464.89µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.591ms | +13.4% | +0.5% | 1.030ms | 2.504ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.17µs | -0.0% | -18.6% ⚠︎ | 0.14µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.31µs | +1.3% | -16.6% ⚠︎ | 0.24µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.57µs | +0.7% | -24.9% ⚠︎ | 1.40µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.42µs | +9.2% | -14.7% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.56µs | +13.0% | +1.4% | 1.64µs | 4.07µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 23.27µs | +16.1% | -0.4% | 14.52µs | 37.18µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 113.34µs | +0.5% | -0.5% | 87.63µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 639.46µs | -2.9% | +9.3% | 443.75µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.967ms | +1.1% | -7.9% | 1.321ms | 2.835ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.78µs | +0.5% | -26.2% ⚠︎ | 97.05µs | 207.53µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.544ms | +0.9% | -4.1% | 1.751ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 345.44µs | +2.0% | -11.5% ⚠︎ | 221.26µs | 513.94µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 496.48µs | -1.4% | -1.9% | 349.75µs | 730.35µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.786ms | +0.9% | -5.5% | 3.553ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 467.01µs | -3.1% | -38.6% ⚠︎ | 440.08µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.578ms | +0.6% | -11.0% ⚠︎ | 10.312ms | 24.471ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.378ms | +4.9% | -13.9% ⚠︎ | 1.738ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.778ms | -2.5% | -7.6% | 1.344ms | 2.818ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.054ms | -1.5% | -12.5% ⚠︎ | 1.452ms | 3.129ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.292ms | +2.4% | -8.0% | 1.649ms | 3.353ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.531ms | -0.3% | -20.5% ⚠︎ | 10.834ms | 22.210ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.590ms | -1.0% | -19.6% ⚠︎ | 12.006ms | 23.301ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.235ms | +4.2% | +21.3% ⚠︎ | 745.44µs | 1.568ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.993ms | +1.7% | -7.7% | 1.409ms | 3.166ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.811ms | +1.2% | -9.5% | 5.386ms | 10.254ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.529ms | -2.1% | +12.8% ⚠︎ | 1.132ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.954ms | +0.9% | +40.3% ⚠︎ | 1.175ms | 2.933ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.102ms | +3.3% | +43.7% ⚠︎ | 2.839ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 207.40µs | +10.6% | -19.2% ⚠︎ | 174.41µs | 339.09µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.742ms | +6.6% | -20.3% ⚠︎ | 1.495ms | 2.895ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 188.312ms | +1.6% | -11.6% ⚠︎ | 147.209ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.031ms | +2.2% | -25.1% ⚠︎ | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.20µs | -0.9% | -34.8% ⚠︎ | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.38µs | +1.6% | -43.2% ⚠︎ | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.75µs | +5.6% | -28.4% ⚠︎ | 17.73µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.72µs | +0.6% | -31.1% ⚠︎ | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.65µs | +1.6% | -20.4% ⚠︎ | 13.52µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.95µs | +0.5% | -28.1% ⚠︎ | 41.11µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 181.24µs | +2.3% | -27.9% ⚠︎ | 156.97µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.506ms | -2.8% | -4.5% | 3.190ms | 7.091ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 25.235ms | +5.0% | -21.6% ⚠︎ | 21.922ms | 47.566ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 318.675ms | -3.2% | -19.3% ⚠︎ | 281.437ms | 489.768ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 368.70µs | -4.0% | -30.0% ⚠︎ | 229.90µs | 647.68µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 668.28µs | -5.3% | -12.6% ⚠︎ | 392.21µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.248ms | +5.8% | -3.3% | 1.919ms | 5.257ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 377.40µs | -0.1% | -32.2% ⚠︎ | 243.51µs | 653.38µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.306ms | -1.6% | +16.1% ⚠︎ | 691.39µs | 1.705ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 8.913ms | -1.0% | -29.1% ⚠︎ | 6.704ms | 17.440ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 347.03µs | -7.6% | -26.5% ⚠︎ | 221.16µs | 634.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 971.96µs | -0.8% | +10.7% ⚠︎ | 498.33µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 6.280ms | +7.5% | -38.1% ⚠︎ | 3.434ms | 11.671ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 171.30µs | +10.0% | -36.8% ⚠︎ | 119.13µs | 346.32µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 390.16µs | +0.2% | -18.2% ⚠︎ | 237.16µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.520ms | -6.1% | -12.9% ⚠︎ | 1.617ms | 4.001ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.36µs | +0.6% | +19.2% ⚠︎ | 8.85µs | 31.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 26.29µs | +1.4% | -1.1% | 18.40µs | 45.13µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 205.83µs | +3.3% | +0.4% | 131.76µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 475.82µs | -3.5% | +5.1% | 271.33µs | 735.60µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.015ms | +0.3% | +14.2% ⚠︎ | 490.81µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.365ms | +6.8% | -8.5% | 3.802ms | 12.358ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 157.93µs | +4.5% | -21.5% ⚠︎ | 133.24µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.424ms | +2.2% | -21.6% ⚠︎ | 1.207ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 712.02µs | +2.4% | -22.0% ⚠︎ | 603.10µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 174.99µs | +0.0% | -28.4% ⚠︎ | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.564ms | +3.5% | -27.1% ⚠︎ | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 792.05µs | +3.6% | -27.5% ⚠︎ | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 237.24µs | +1.7% | -11.3% ⚠︎ | 176.81µs | 352.80µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.621ms | +1.6% | -21.0% ⚠︎ | 13.269ms | 27.110ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 645.186ms | +0.5% | +35.0% ⚠︎ | 366.972ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 126.87µs | -1.8% | -33.5% ⚠︎ | 120.63µs | 242.90µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.054ms | +2.3% | -32.8% ⚠︎ | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 534.25µs | +0.9% | -33.5% ⚠︎ | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 159.18µs | +8.1% | -2.5% | 95.01µs | 211.62µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 736.86µs | +4.2% | -3.6% | 437.70µs | 976.59µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 163.71µs | +1.5% | -9.2% | 105.23µs | 232.12µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 740.17µs | -1.5% | -7.6% | 470.30µs | 1.022ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.218ms | +1.0% | -17.7% ⚠︎ | 1.828ms | 3.804ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.237ms | +2.0% | -17.9% ⚠︎ | 1.871ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.151ms | -0.7% | -19.3% ⚠︎ | 1.818ms | 3.783ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.129ms | -0.3% | -19.8% ⚠︎ | 1.728ms | 3.818ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.406ms | +3.3% | -16.1% ⚠︎ | 1.133ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.090ms | +0.2% | -17.4% ⚠︎ | 1.769ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.050ms | -4.4% | -19.0% ⚠︎ | 1.654ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 187.17µs | +19.4% | -10.2% ⚠︎ | 139.80µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 92.77µs | +0.5% | -15.5% ⚠︎ | 77.65µs | 150.58µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.119ms | +1.0% | -14.1% ⚠︎ | 913.66µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.685ms | +39.0% | +18.1% ⚠︎ | 932.57µs | 2.572ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.908ms | +47.7% | +29.0% ⚠︎ | 984.54µs | 3.125ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 41.57µs | +40.9% | +10.5% ⚠︎ | 27.07µs | 65.52µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 42.04µs | +30.6% | +5.7% | 28.81µs | 65.57µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 100.93µs | +124.6% | +86.3% ⚠︎ | 39.62µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.010ms | +6.1% | -12.2% ⚠︎ | 762.59µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
