## aui-perf nightly record

_105 points · 2026-09-03T05:27:14.273Z to 2026-12-17T04:30:18.721Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.15.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 540.16µs | +1.4% | +22.5% ⚠︎ | 435.44µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 811.40µs | -0.1% | +21.4% ⚠︎ | 670.87µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 34.75µs | +7.4% | +14.3% ⚠︎ | 29.29µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 358.58µs | -0.4% | +1.7% | 325.80µs | 664.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.507ms | -4.0% | -0.2% | 5.060ms | 10.490ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 151.06µs | -0.7% | +2.0% | 139.61µs | 284.50µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.401ms | +0.3% | +0.6% | 1.261ms | 2.612ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.524ms | -2.9% | +1.3% | 5.067ms | 10.423ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.27µs | +1.5% | +18.6% ⚠︎ | 5.23µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 52.55µs | +2.1% | +20.5% ⚠︎ | 43.17µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 205.24µs | +0.9% | +19.3% ⚠︎ | 169.40µs | 344.63µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 61.85µs | -3.5% | +21.6% ⚠︎ | 49.12µs | 138.43µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 34.28µs | +2.7% | +35.6% ⚠︎ | 26.62µs | 82.82µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 35.92µs | -0.5% | +37.7% ⚠︎ | 28.86µs | 83.42µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 209.06µs | +4.5% | +38.1% ⚠︎ | 154.96µs | 325.38µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 48.94µs | -2.0% | +27.4% ⚠︎ | 40.44µs | 73.54µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 459.19µs | +3.1% | +13.0% ⚠︎ | 417.75µs | 775.36µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.84µs | -0.6% | +34.2% ⚠︎ | 5.47µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 52.66µs | -0.6% | +20.4% ⚠︎ | 47.08µs | 85.81µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 426.48µs | -0.7% | +15.7% ⚠︎ | 361.05µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.634ms | +0.8% | +11.5% ⚠︎ | 3.204ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 14.105ms | -0.1% | +9.0% | 12.622ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.669ms | +6.1% |  | 1.906ms | 4.387ms | 28 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 67.588ms | +10.8% |  | 57.519ms | 110.796ms | 28 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 11.979ms | -3.1% |  | 10.361ms | 20.271ms | 28 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 171.80µs | -1.1% | -11.6% ⚠︎ | 157.46µs | 362.46µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.613ms | +0.4% | -15.0% ⚠︎ | 1.462ms | 3.524ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.352ms | +0.6% | -13.6% ⚠︎ | 5.840ms | 13.943ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 202.93µs | -0.2% | +51.4% ⚠︎ | 141.42µs | 285.35µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.973ms | +1.4% | +143.7% ⚠︎ | 886.28µs | 2.502ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 48.15µs | -0.6% | +45.8% ⚠︎ | 36.10µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 476.27µs | +0.8% | +40.0% ⚠︎ | 363.14µs | 781.95µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.590ms | +0.8% | +40.8% ⚠︎ | 2.006ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 65.84µs | +6.8% | +74.5% ⚠︎ | 41.04µs | 97.86µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 678.04µs | +9.3% | +77.0% ⚠︎ | 417.58µs | 993.64µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.600ms | +8.4% | +79.8% ⚠︎ | 2.179ms | 5.430ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 31.29µs | +15.8% | +57.0% ⚠︎ | 21.56µs | 46.61µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 302.89µs | +16.1% | +58.1% ⚠︎ | 205.68µs | 464.89µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.654ms | +18.4% | +60.6% ⚠︎ | 1.107ms | 2.504ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.17µs | +0.1% | +20.7% ⚠︎ | 0.15µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | -0.4% | +24.7% ⚠︎ | 0.26µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.57µs | -0.9% | +9.7% | 1.40µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.42µs | +9.5% | +18.6% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.54µs | +5.2% | +54.6% ⚠︎ | 1.72µs | 4.07µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 23.50µs | +16.9% | +61.8% ⚠︎ | 15.33µs | 37.18µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 117.05µs | +2.8% | +31.1% ⚠︎ | 87.63µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 694.00µs | +6.8% | +56.4% ⚠︎ | 464.85µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.963ms | -0.6% | +47.3% ⚠︎ | 1.321ms | 2.835ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 119.06µs | +0.3% | +22.7% ⚠︎ | 97.35µs | 207.53µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.546ms | -0.8% | +44.8% ⚠︎ | 1.751ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 350.89µs | +1.9% | +42.0% ⚠︎ | 221.26µs | 513.94µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 510.64µs | +1.6% | +46.0% ⚠︎ | 354.02µs | 730.35µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.804ms | +0.9% | +55.0% ⚠︎ | 3.553ms | 7.897ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 466.40µs | -3.7% | +6.0% | 440.08µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.895ms | +0.8% | +42.7% ⚠︎ | 10.312ms | 24.388ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.431ms | +2.5% | +39.8% ⚠︎ | 1.745ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.812ms | +1.4% | +34.4% ⚠︎ | 1.344ms | 2.818ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.136ms | +2.7% | +47.1% ⚠︎ | 1.549ms | 3.129ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.338ms | +1.0% | +41.8% ⚠︎ | 1.652ms | 3.353ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 14.094ms | +2.5% | +30.1% ⚠︎ | 10.928ms | 22.210ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 15.430ms | +4.0% | +26.2% ⚠︎ | 12.006ms | 23.301ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.232ms | +3.0% | +65.3% ⚠︎ | 839.83µs | 1.568ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.071ms | +4.9% | +47.0% ⚠︎ | 1.477ms | 3.166ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.946ms | +0.9% | +29.0% ⚠︎ | 5.559ms | 10.254ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.535ms | +7.6% | +35.6% ⚠︎ | 1.168ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.007ms | +2.1% | +70.9% ⚠︎ | 1.176ms | 2.933ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.302ms | +4.8% | +117.3% ⚠︎ | 2.839ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 205.61µs | +2.0% | +13.4% ⚠︎ | 174.41µs | 339.09µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.773ms | +2.6% | +16.2% ⚠︎ | 1.495ms | 2.895ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 187.543ms | -0.2% | +27.4% ⚠︎ | 157.129ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.275ms | +2.5% | +8.9% | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.22µs | -1.7% | -1.6% | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.48µs | +0.1% | -5.5% | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.27µs | -0.1% | +46.2% ⚠︎ | 17.73µs | 47.46µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.72µs | +0.4% | +4.1% | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.88µs | +1.5% | +17.4% ⚠︎ | 14.37µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.93µs | -0.1% | +11.7% ⚠︎ | 42.54µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 187.91µs | +0.9% | -0.0% | 156.97µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.632ms | -3.0% | +30.2% ⚠︎ | 3.190ms | 7.091ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 25.961ms | -0.2% | +8.2% | 21.922ms | 47.566ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 329.484ms | -0.6% | +4.2% | 281.437ms | 489.768ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 393.47µs | +6.7% | +67.3% ⚠︎ | 229.90µs | 647.68µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 687.76µs | +7.8% | +75.4% ⚠︎ | 418.00µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.381ms | +8.7% | +72.8% ⚠︎ | 1.919ms | 5.257ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 389.74µs | +3.8% | +53.2% ⚠︎ | 243.51µs | 632.00µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.275ms | +8.0% | +84.4% ⚠︎ | 734.77µs | 1.669ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.185ms | -1.9% | +31.7% ⚠︎ | 6.704ms | 17.579ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 383.39µs | -2.4% | +68.7% ⚠︎ | 221.16µs | 634.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.086ms | +15.1% | +118.0% ⚠︎ | 518.83µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.915ms | -5.6% | +72.3% ⚠︎ | 4.189ms | 13.630ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 169.38µs | +10.6% | +42.2% ⚠︎ | 122.71µs | 346.32µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 433.79µs | +20.9% | +82.9% ⚠︎ | 245.17µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.767ms | +12.9% | +61.7% ⚠︎ | 1.617ms | 3.510ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.10µs | -2.7% | +70.7% ⚠︎ | 9.94µs | 31.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 26.81µs | +1.8% | +45.7% ⚠︎ | 20.39µs | 45.13µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 194.88µs | -8.4% | +43.5% ⚠︎ | 131.76µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 573.04µs | +6.4% | +111.2% ⚠︎ | 321.52µs | 735.60µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.079ms | +5.4% | +119.9% ⚠︎ | 527.94µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.130ms | -3.2% | +61.2% ⚠︎ | 4.030ms | 14.455ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 154.49µs | -0.6% | +12.5% ⚠︎ | 133.24µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.418ms | -0.5% | +14.3% ⚠︎ | 1.207ms | 2.345ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 713.89µs | -0.1% | +14.3% ⚠︎ | 603.10µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 175.19µs | -0.7% | +3.8% | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.561ms | +2.3% | +4.1% | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 787.01µs | +1.2% | +2.8% | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 239.06µs | +1.9% | +33.1% ⚠︎ | 176.81µs | 352.80µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.578ms | -1.7% | +22.1% ⚠︎ | 13.269ms | 27.110ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 694.667ms | +7.6% | +81.4% ⚠︎ | 366.972ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 124.80µs | -4.6% | -3.6% | 120.63µs | 242.90µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.035ms | -1.6% | -5.6% | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 525.93µs | -2.7% | -4.1% | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 161.45µs | +10.2% | +64.0% ⚠︎ | 95.01µs | 211.62µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 745.21µs | +8.6% | +62.8% ⚠︎ | 437.70µs | 971.92µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 171.30µs | +5.0% | +58.0% ⚠︎ | 105.23µs | 231.84µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 789.08µs | +6.7% | +64.1% ⚠︎ | 470.30µs | 1.022ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.467ms | +10.3% | +28.2% ⚠︎ | 1.828ms | 3.804ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.502ms | +10.1% | +29.4% ⚠︎ | 1.871ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.490ms | +13.5% | +36.9% ⚠︎ | 1.823ms | 3.783ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.176ms | +1.2% | +18.0% ⚠︎ | 1.728ms | 3.818ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.583ms | +8.4% | +38.3% ⚠︎ | 1.133ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.142ms | +4.6% | +18.4% ⚠︎ | 1.769ms | 3.488ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.125ms | +3.1% | +24.6% ⚠︎ | 1.654ms | 3.473ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 235.98µs | +14.5% | +62.7% ⚠︎ | 139.80µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 93.24µs | +0.2% | +19.5% ⚠︎ | 77.65µs | 150.58µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.128ms | -0.1% | +22.4% ⚠︎ | 913.66µs | 1.854ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.663ms | +32.2% | +78.3% ⚠︎ | 981.57µs | 2.572ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.936ms | +42.6% | +96.7% ⚠︎ | 1.064ms | 3.125ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 42.27µs | +39.5% | +56.2% ⚠︎ | 27.50µs | 65.52µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 43.35µs | +30.2% | +50.4% ⚠︎ | 29.70µs | 65.57µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 104.84µs | +114.7% | +164.6% ⚠︎ | 40.31µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.026ms | +8.4% | +34.5% ⚠︎ | 798.46µs | 1.645ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
