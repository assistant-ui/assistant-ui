## aui-perf nightly record

_108 points · 2026-09-03T05:27:14.273Z to 2026-12-20T04:29:04.111Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 600.19µs | +37.8% | +10.4% ⚠︎ | 435.44µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 957.00µs | +42.7% | +22.1% ⚠︎ | 670.87µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 17.92µs | -42.4% | -44.5% ⚠︎ | 17.92µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 193.26µs | -44.6% | -46.2% ⚠︎ | 193.26µs | 664.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.977ms | -44.2% | -46.4% ⚠︎ | 2.977ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 81.62µs | -42.7% | -46.8% ⚠︎ | 81.62µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 741.62µs | -45.0% | -46.5% ⚠︎ | 741.62µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.956ms | -45.1% | -47.5% ⚠︎ | 2.956ms | 10.423ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 7.14µs | +36.6% | +12.7% ⚠︎ | 5.23µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 59.12µs | +37.0% | +10.6% ⚠︎ | 43.17µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 232.59µs | +37.3% | +11.6% ⚠︎ | 169.40µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 85.49µs | +70.7% | +54.6% ⚠︎ | 49.12µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 50.90µs | +87.4% | +66.9% ⚠︎ | 26.62µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 50.45µs | +71.7% | +58.3% ⚠︎ | 28.86µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 248.81µs | +60.6% | +25.1% ⚠︎ | 154.96µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 60.07µs | +45.3% | +31.2% ⚠︎ | 40.44µs | 73.54µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 506.25µs | +18.0% | +5.2% | 417.75µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 7.79µs | +35.8% | +22.3% ⚠︎ | 5.47µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 63.18µs | +34.2% | +15.9% ⚠︎ | 47.08µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 521.40µs | +44.4% | +17.8% ⚠︎ | 361.05µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.453ms | +39.0% | +19.6% ⚠︎ | 3.204ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 17.702ms | +40.2% | +21.7% ⚠︎ | 12.622ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.242ms | +17.6% | -16.6% ⚠︎ | 1.906ms | 4.387ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 75.288ms | +20.5% | +20.6% ⚠︎ | 57.519ms | 110.796ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 10.967ms | +5.8% | -8.8% | 10.361ms | 20.271ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 211.23µs | +25.6% | +3.3% | 157.46µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.059ms | +26.6% | +1.8% | 1.462ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 8.199ms | +28.4% | +1.5% | 5.840ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 227.82µs | +61.1% | +12.3% ⚠︎ | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.006ms | +94.8% | +12.4% ⚠︎ | 886.28µs | 2.502ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 54.79µs | +51.8% | +29.8% ⚠︎ | 36.10µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 548.32µs | +51.0% | +30.7% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.947ms | +45.8% | +28.1% ⚠︎ | 2.006ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 86.91µs | +88.0% | +62.4% ⚠︎ | 41.04µs | 117.67µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 871.12µs | +83.3% | +63.6% ⚠︎ | 417.58µs | 1.207ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.590ms | +75.5% | +60.5% ⚠︎ | 2.179ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 48.45µs | +116.6% | +76.0% ⚠︎ | 21.56µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 472.59µs | +117.7% | +83.8% ⚠︎ | 205.68µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.449ms | +113.4% | +74.1% ⚠︎ | 1.107ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.21µs | +43.4% | +21.3% ⚠︎ | 0.15µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.36µs | +39.0% | +17.3% ⚠︎ | 0.26µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.15µs | +53.6% | +36.9% ⚠︎ | 1.40µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.74µs | +76.5% | +95.5% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.51µs | +128.5% | +97.2% ⚠︎ | 1.72µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 42.25µs | +136.3% | +110.3% ⚠︎ | 15.33µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 110.70µs | +26.3% | -3.5% | 87.63µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 623.97µs | +34.2% | -3.2% | 464.85µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 456.49µs |  |  | 456.49µs | 653.15µs | 2 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 206.31µs |  |  | 206.31µs | 281.25µs | 2 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.603ms | +21.4% | -18.0% ⚠︎ | 1.321ms | 2.835ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 160.86µs | +65.2% | +35.9% ⚠︎ | 97.35µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.118ms | +21.0% | -16.7% ⚠︎ | 1.751ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 368.85µs |  |  | 368.85µs | 405.86µs | 2 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 333.80µs | +50.9% | -1.7% | 221.26µs | 513.94µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 381.28µs | +7.7% | -24.8% ⚠︎ | 354.02µs | 730.35µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 2.928ms |  |  | 2.928ms | 4.282ms | 2 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.065ms |  |  | 1.065ms | 1.465ms | 2 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.646ms | +58.9% | -2.4% | 3.553ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 759.04µs | +72.5% | +57.1% ⚠︎ | 440.08µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 15.482ms | +50.1% | +5.5% | 10.312ms | 24.388ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.083ms |  |  | 1.083ms | 1.383ms | 2 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.710ms | +55.3% | +15.5% ⚠︎ | 1.745ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.827ms | +36.0% | +1.9% | 1.344ms | 2.818ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.405ms | +55.2% | +21.1% ⚠︎ | 1.549ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.475ms | +46.1% | +12.7% ⚠︎ | 1.652ms | 3.353ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 16.849ms | +54.2% | +25.0% ⚠︎ | 10.928ms | 22.210ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 17.788ms | +48.2% | +22.0% ⚠︎ | 12.006ms | 23.301ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.115ms | +28.2% | -1.8% | 839.83µs | 1.655ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.225ms | +50.7% | +18.8% ⚠︎ | 1.477ms | 3.205ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.683ms | +38.2% | +17.9% ⚠︎ | 5.559ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.489ms | +4.8% | -1.3% | 1.168ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.134ms | +38.7% | +50.2% ⚠︎ | 1.176ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.746ms | +68.3% | +74.8% ⚠︎ | 2.839ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 239.61µs | +34.4% | +17.1% ⚠︎ | 174.41µs | 339.09µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.106ms | +40.9% | +19.4% ⚠︎ | 1.495ms | 2.895ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 217.036ms | +38.1% | +17.2% ⚠︎ | 157.129ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.231ms | +34.8% | +19.2% ⚠︎ | 7.390ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.87µs | +50.8% | +52.9% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.18µs | +67.8% | +65.2% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 34.99µs | +97.4% | +35.6% ⚠︎ | 17.73µs | 47.46µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.81µs | +50.7% | +44.2% ⚠︎ | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.14µs | +38.8% | +28.8% ⚠︎ | 14.37µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 72.40µs | +63.4% | +57.9% ⚠︎ | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 224.77µs | +43.2% | +14.0% ⚠︎ | 156.97µs | 347.79µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 85.76µs |  |  | 85.76µs | 151.08µs | 3 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 297.98µs |  |  | 297.98µs | 401.78µs | 3 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.746ms | +48.7% | +7.9% | 3.190ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 28.440ms | +29.7% | +4.9% | 21.922ms | 47.566ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 371.709ms | +12.9% | +23.6% ⚠︎ | 281.437ms | 489.768ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 427.03µs | +85.7% | +7.2% | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 578.34µs | +38.4% | -19.2% ⚠︎ | 418.00µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.161ms | +12.6% | -26.3% ⚠︎ | 1.919ms | 5.257ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 504.67µs | +107.2% | +22.4% ⚠︎ | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.092ms | +48.6% | -6.6% | 734.77µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.575ms | +42.8% | +13.0% ⚠︎ | 6.704ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 404.14µs | +82.7% | +15.4% ⚠︎ | 221.16µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 871.93µs | +68.1% | -0.9% | 518.83µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 4.785ms | +14.2% | -11.4% ⚠︎ | 4.189ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 245.14µs | +99.8% | +49.2% ⚠︎ | 122.71µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 293.57µs | +19.7% | -26.9% ⚠︎ | 245.17µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.426ms | -11.8% | -45.1% ⚠︎ | 1.426ms | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 18.98µs | +58.2% | +76.6% ⚠︎ | 9.94µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 30.68µs | +46.5% | +33.1% ⚠︎ | 20.39µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 214.12µs | +62.5% | +4.9% | 131.76µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 557.59µs | +55.6% | +48.2% ⚠︎ | 321.52µs | 797.64µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 868.20µs | +59.7% | -2.2% | 527.94µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.166ms | +28.2% | -8.4% | 4.030ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 115.36µs | -13.4% | -25.1% ⚠︎ | 115.36µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.037ms | -14.1% | -25.8% ⚠︎ | 1.037ms | 2.345ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 525.98µs | -12.8% | -25.9% ⚠︎ | 525.98µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 211.80µs | +30.0% | +22.2% ⚠︎ | 160.51µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.902ms | +30.5% | +23.1% ⚠︎ | 1.394ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 955.64µs | +29.6% | +22.7% ⚠︎ | 713.55µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 250.82µs | +41.9% | +2.6% | 176.81µs | 359.71µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.325ms | +23.0% | -0.1% | 13.269ms | 27.110ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 371.083ms | +1.1% | -42.5% ⚠︎ | 366.972ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 157.55µs | +25.0% | +21.6% ⚠︎ | 120.63µs | 242.90µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.313ms | +24.5% | +23.9% ⚠︎ | 958.52µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 684.22µs | +26.5% | +27.3% ⚠︎ | 501.96µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 167.70µs | +76.5% | +16.8% ⚠︎ | 95.01µs | 211.62µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 813.84µs | +85.9% | +20.9% ⚠︎ | 437.70µs | 989.61µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 187.61µs | +78.3% | +21.5% ⚠︎ | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 867.40µs | +84.4% | +20.5% ⚠︎ | 470.30µs | 1.067ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.634ms | +44.1% | +19.1% ⚠︎ | 1.828ms | 3.804ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.689ms | +43.7% | +17.9% ⚠︎ | 1.871ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.619ms | +43.7% | +19.1% ⚠︎ | 1.823ms | 3.783ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.689ms | +55.6% | +24.6% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.659ms | +46.4% | +16.3% ⚠︎ | 1.133ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.531ms | +43.1% | +16.7% ⚠︎ | 1.769ms | 3.488ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.517ms | +52.1% | +16.5% ⚠︎ | 1.654ms | 3.473ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 223.40µs | +59.8% | +0.9% | 139.80µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 106.93µs | +37.7% | +12.7% ⚠︎ | 77.65µs | 150.58µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.332ms | +45.8% | +21.2% ⚠︎ | 913.66µs | 1.854ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.864ms | +50.3% | +49.4% ⚠︎ | 981.57µs | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.311ms | +59.4% | +73.2% ⚠︎ | 1.064ms | 3.214ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 48.31µs | +37.2% | +58.3% ⚠︎ | 27.50µs | 68.12µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 48.71µs | +29.6% | +47.4% ⚠︎ | 29.70µs | 68.00µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 108.20µs | +29.9% | +124.3% ⚠︎ | 40.31µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.185ms | +45.6% | +12.4% ⚠︎ | 798.46µs | 1.645ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
