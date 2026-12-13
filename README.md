## aui-perf nightly record

_101 points · 2026-09-03T05:27:14.273Z to 2026-12-13T04:35:26.208Z · latest runner: Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 848.39µs | +51.3% | -0.6% | 435.44µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.248ms | +48.2% | +3.6% | 668.50µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 58.76µs | +64.0% | +2.7% | 29.29µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 663.22µs | +80.8% | +3.2% | 325.80µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 10.490ms | +85.8% | +5.5% | 5.060ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 284.50µs | +85.1% | +1.7% | 139.61µs | 287.26µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 2.612ms | +86.7% | +3.9% | 1.261ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 10.307ms | +84.8% | +4.9% | 5.067ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 10.10µs | +56.8% | +4.6% | 5.23µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 82.27µs | +50.1% | -4.4% | 43.17µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 322.81µs | +50.9% | -5.1% | 169.40µs | 344.63µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 118.85µs | +81.5% | -14.5% ⚠︎ | 49.12µs | 139.87µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 66.09µs | +98.4% | -17.5% ⚠︎ | 25.29µs | 82.82µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 69.10µs | +90.5% | -14.3% ⚠︎ | 26.09µs | 83.42µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 325.38µs | +60.5% | +3.3% | 151.36µs | 325.38µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 71.29µs | +40.6% | -4.7% | 38.43µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 775.36µs | +72.7% | +15.9% ⚠︎ | 406.32µs | 775.36µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 11.27µs | +63.7% | +14.1% ⚠︎ | 5.10µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 85.81µs | +60.0% | +2.7% | 43.75µs | 85.81µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 740.33µs | +72.0% | -2.1% | 361.05µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 5.998ms | +65.7% | -0.1% | 3.204ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 23.471ms | +66.2% | -2.4% | 12.622ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 3.771ms | +40.1% |  | 1.906ms | 4.387ms | 24 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 97.754ms | +34.0% |  | 58.235ms | 110.796ms | 24 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 18.171ms | +37.9% |  | 10.361ms | 20.271ms | 24 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 307.89µs | +77.1% | -12.8% ⚠︎ | 157.46µs | 362.46µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.879ms | +78.5% | -12.9% ⚠︎ | 1.462ms | 3.524ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 11.470ms | +80.3% | -12.5% ⚠︎ | 5.840ms | 13.943ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 285.35µs | +27.3% | +3.8% | 134.05µs | 285.35µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.502ms | +62.0% | +27.9% ⚠︎ | 809.35µs | 2.502ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 76.59µs | +57.8% | +8.3% | 33.02µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 781.95µs | +59.9% | +10.5% ⚠︎ | 340.20µs | 781.95µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 4.304ms | +63.1% | +14.6% ⚠︎ | 1.840ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 97.86µs | +58.1% | +22.9% ⚠︎ | 37.74µs | 97.86µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 993.64µs | +54.2% | +23.6% ⚠︎ | 383.15µs | 993.64µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 5.430ms | +58.2% | +28.9% ⚠︎ | 2.003ms | 5.430ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 46.61µs | +67.3% | +11.2% ⚠︎ | 19.93µs | 46.61µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 464.89µs | +74.9% | +11.6% ⚠︎ | 191.62µs | 464.89µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.504ms | +70.6% | +14.4% ⚠︎ | 1.030ms | 2.504ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.26µs | +45.1% | -7.2% | 0.14µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.48µs | +54.8% | +4.9% | 0.24µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.52µs | +58.5% | +4.9% | 1.40µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.69µs | +74.0% | +2.7% | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.07µs | +72.1% | +16.6% ⚠︎ | 1.64µs | 4.07µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 37.18µs | +76.8% | +17.8% ⚠︎ | 14.52µs | 37.18µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 151.11µs | +28.0% | +5.6% | 87.63µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 859.79µs | +29.8% | +4.4% | 443.75µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.709ms | +35.9% | -3.6% | 1.321ms | 2.835ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 186.46µs | +57.0% | -9.9% | 97.05µs | 207.53µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 3.558ms | +38.5% | -8.8% | 1.751ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 511.12µs | +46.3% | +0.2% | 221.26µs | 513.94µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 694.60µs | +36.1% | -3.3% | 349.75µs | 730.35µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 7.394ms | +28.6% | +2.7% | 3.553ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 799.24µs | +65.0% | -12.1% ⚠︎ | 440.08µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 23.488ms | +54.6% | -5.1% | 10.312ms | 24.471ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.890ms | +64.7% | +7.3% | 1.738ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.715ms | +50.3% | -3.1% | 1.344ms | 2.818ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 3.076ms | +46.4% | -1.0% | 1.452ms | 3.129ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.283ms | +45.1% | -1.3% | 1.649ms | 3.353ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 21.084ms | +53.4% | -2.8% | 10.834ms | 22.210ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 22.308ms | +49.6% | -3.9% | 12.006ms | 23.301ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.568ms | +32.7% | +4.6% | 745.44µs | 1.568ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 3.166ms | +50.6% | +1.0% | 1.409ms | 3.166ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 10.254ms | +44.8% | +1.0% | 5.386ms | 10.254ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.874ms | +19.7% | +54.3% ⚠︎ | 1.132ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.933ms | +46.5% | +49.1% ⚠︎ | 1.175ms | 2.933ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 9.022ms | +46.1% | +82.9% ⚠︎ | 2.839ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 324.51µs | +52.9% | -2.7% | 174.41µs | 339.09µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.861ms | +57.2% | +7.4% | 1.495ms | 2.895ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 318.852ms | +66.9% | +5.6% | 147.209ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 13.374ms | +48.8% | +5.8% | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 2.37µs | +79.0% | +3.2% | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 10.96µs | +86.9% | +13.6% ⚠︎ | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 45.82µs | +56.8% | +14.6% ⚠︎ | 17.73µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.00µs | +26.9% | -6.8% | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 24.27µs | +54.8% | +13.5% ⚠︎ | 13.52µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 57.95µs | +25.9% | -7.5% | 41.11µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 329.73µs | +76.9% | +18.1% ⚠︎ | 156.97µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 6.695ms | +48.1% | -4.6% | 3.190ms | 7.091ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 39.823ms | +53.0% | -14.3% ⚠︎ | 21.922ms | 47.566ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 445.728ms | +30.4% | -7.3% | 281.437ms | 489.768ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 647.68µs | +79.5% | +3.7% | 229.90µs | 647.68µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 1.009ms | +51.1% | -2.9% | 392.21µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 5.062ms | +59.4% | +17.2% ⚠︎ | 1.919ms | 5.257ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 615.40µs | +74.7% | -8.9% | 243.51µs | 653.38µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.669ms | +33.9% | +17.8% ⚠︎ | 691.39µs | 1.705ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 17.440ms | +75.5% | +12.8% ⚠︎ | 6.704ms | 17.440ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 634.14µs | +65.0% | +7.5% | 221.16µs | 634.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.310ms | +42.5% | +19.8% ⚠︎ | 498.33µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 11.671ms | +101.8% | +38.7% ⚠︎ | 3.434ms | 11.671ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 346.32µs | +124.7% | +2.6% | 119.13µs | 346.32µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 609.93µs | +68.7% | +13.3% ⚠︎ | 237.16µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 3.430ms | +22.4% | +12.4% ⚠︎ | 1.617ms | 4.001ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 31.51µs | +96.0% | +34.0% ⚠︎ | 8.85µs | 31.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 45.13µs | +67.3% | +13.0% ⚠︎ | 18.40µs | 45.13µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 298.77µs | +44.5% | +8.4% | 131.76µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 735.60µs | +38.5% | +4.3% | 271.33µs | 735.60µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.400ms | +43.0% | +28.0% ⚠︎ | 490.81µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 12.358ms | +101.0% | +42.7% ⚠︎ | 3.802ms | 12.358ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 265.98µs | +68.3% | -1.5% | 133.24µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 2.327ms | +62.0% | +2.7% | 1.207ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 1.175ms | +61.5% | +2.4% | 603.10µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 310.09µs | +67.9% | -0.4% | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.729ms | +66.9% | +5.6% | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.355ms | +65.1% | +3.5% | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 338.51µs | +42.4% | -2.8% | 176.81µs | 352.80µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 25.723ms | +45.0% | -2.4% | 13.269ms | 27.110ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 810.918ms | +23.2% | +22.4% ⚠︎ | 366.972ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 233.16µs | +70.3% | -2.4% | 120.63µs | 242.90µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.958ms | +76.5% | +5.3% | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 984.63µs | +73.9% | +4.1% | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 199.04µs | +22.7% | -6.5% | 95.01µs | 211.62µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 928.55µs | +23.0% | -5.6% | 437.70µs | 976.59µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 217.54µs | +20.6% | -5.6% | 105.23µs | 232.12µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 997.65µs | +21.2% | -2.3% | 470.30µs | 1.022ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.772ms | +58.5% | +5.3% | 1.828ms | 3.804ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.708ms | +55.1% | +3.4% | 1.871ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.645ms | +53.5% | +3.4% | 1.818ms | 3.783ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.818ms | +75.3% | +3.0% | 1.728ms | 3.818ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.356ms | +56.2% | +6.0% | 1.133ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 3.440ms | +61.7% | +3.3% | 1.769ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 3.453ms | +62.5% | +4.2% | 1.654ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 298.49µs | +30.8% | +24.2% ⚠︎ | 139.80µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 117.46µs | +25.8% | -18.1% ⚠︎ | 77.65µs | 150.58µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.775ms | +60.6% | +3.0% | 913.66µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.572ms | +105.1% | +31.0% ⚠︎ | 932.57µs | 2.572ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 3.125ms | +131.4% | +52.3% ⚠︎ | 984.54µs | 3.125ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 65.52µs | +111.7% | +20.2% ⚠︎ | 27.07µs | 65.52µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 65.57µs | +95.6% | +20.1% ⚠︎ | 28.81µs | 65.57µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 153.82µs | +188.5% | +114.1% ⚠︎ | 39.62µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.645ms | +73.6% | +7.5% | 762.59µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
