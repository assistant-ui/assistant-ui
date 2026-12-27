## aui-perf nightly record

_115 points · 2026-09-03T05:27:14.273Z to 2026-12-27T04:30:45.524Z · latest runner: AMD EPYC 7763 64-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 717.50µs | +19.5% | +23.6% ⚠︎ | 374.48µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.107ms | +15.6% | +23.9% ⚠︎ | 607.76µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 22.34µs | +24.7% | -38.8% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 237.30µs | +22.8% | -36.5% ⚠︎ | 128.33µs | 663.22µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 3.655ms | +22.8% | -38.8% ⚠︎ | 1.988ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 104.37µs | +27.9% | -34.5% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 916.79µs | +23.6% | -36.5% ⚠︎ | 497.60µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 3.650ms | +23.5% | -38.5% ⚠︎ | 1.990ms | 10.307ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.07µs | +13.0% | +21.1% ⚠︎ | 4.61µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 72.62µs | +22.8% | +29.7% ⚠︎ | 37.52µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 289.07µs | +24.3% | +30.2% ⚠︎ | 146.14µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 138.75µs | +62.3% | +128.9% ⚠︎ | 47.34µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 92.33µs | +81.4% | +196.0% ⚠︎ | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 89.61µs | +77.6% | +174.2% ⚠︎ | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 337.91µs | +35.8% | +44.2% ⚠︎ | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 70.47µs | +17.3% | +52.4% ⚠︎ | 38.22µs | 71.81µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 760.29µs | +50.2% | +60.8% ⚠︎ | 366.67µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 10.34µs | +32.8% | +58.5% ⚠︎ | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 84.21µs | +33.3% | +48.1% ⚠︎ | 45.52µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 660.00µs | +26.6% | +41.0% ⚠︎ | 330.73µs | 767.57µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 5.102ms | +14.6% | +31.2% ⚠︎ | 2.929ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 20.267ms | +14.5% | +33.3% ⚠︎ | 11.579ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.995ms | +33.6% | -1.4% | 1.489ms | 3.771ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 79.859ms | +6.1% | +5.3% | 51.670ms | 106.087ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 12.588ms | +14.8% | -15.4% ⚠︎ | 8.314ms | 18.171ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 250.57µs | +18.6% | +18.3% ⚠︎ | 141.42µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.382ms | +15.7% | +9.7% | 1.319ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.456ms | +15.3% | +8.5% | 5.205ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 280.48µs | +23.1% | +19.9% ⚠︎ | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.004ms | -0.1% | +2.1% | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 75.33µs | +37.5% | +79.6% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 749.22µs | +36.6% | +76.6% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.967ms | +34.6% | +71.1% ⚠︎ | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 118.93µs | +36.8% | +126.3% ⚠︎ | 46.23µs | 118.93µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 1.223ms | +40.4% | +128.9% ⚠︎ | 475.20µs | 1.223ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 6.300ms | +37.3% | +119.2% ⚠︎ | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 66.54µs | +37.4% | +139.9% ⚠︎ | 22.37µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 661.41µs | +40.0% | +142.2% ⚠︎ | 217.08µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 3.424ms | +39.8% | +136.7% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.27µs | +26.4% | +59.7% ⚠︎ | 0.15µs | 0.27µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.47µs | +29.1% | +63.7% ⚠︎ | 0.25µs | 0.48µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.45µs | +14.0% | +40.9% ⚠︎ | 1.39µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.95µs | +27.9% | +162.9% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 6.39µs | +41.7% | +192.8% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 60.75µs | +43.8% | +203.6% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 137.15µs | +23.9% | +20.5% ⚠︎ | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 807.34µs | +29.4% | +29.4% ⚠︎ | 438.77µs | 869.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 676.46µs | +48.2% |  | 274.76µs | 676.46µs | 9 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 319.73µs | +55.0% |  | 125.30µs | 319.73µs | 9 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.841ms | +14.9% | -1.5% | 883.48µs | 2.723ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 206.35µs | +28.3% | +84.6% ⚠︎ | 97.02µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.753ms | +30.0% | +13.7% ⚠︎ | 1.250ms | 3.558ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 337.01µs | -8.6% |  | 148.73µs | 409.76µs | 9 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 433.01µs | +29.7% | +27.8% ⚠︎ | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 538.01µs | +41.1% | +8.0% | 267.63µs | 694.60µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 4.177ms | +42.7% |  | 1.794ms | 4.282ms | 9 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.589ms | +49.2% |  | 677.99µs | 1.589ms | 9 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 7.916ms | +40.2% | +45.6% ⚠︎ | 3.422ms | 7.916ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 929.79µs | +22.5% | +104.1% ⚠︎ | 435.71µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 24.142ms | +55.9% | +62.5% ⚠︎ | 10.268ms | 24.376ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.346ms | +24.3% |  | 646.20µs | 1.383ms | 9 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.646ms | +34.5% | +50.9% ⚠︎ | 1.745ms | 3.890ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.553ms | +39.7% | +43.4% ⚠︎ | 1.241ms | 2.715ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 3.138ms | +30.5% | +65.2% ⚠︎ | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.283ms | +32.6% | +55.3% ⚠︎ | 1.661ms | 3.320ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 21.135ms | +25.4% | +65.2% ⚠︎ | 10.894ms | 21.643ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 22.259ms | +25.1% | +59.2% ⚠︎ | 12.006ms | 22.763ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.630ms | +46.2% | +41.7% ⚠︎ | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 3.217ms | +44.6% | +64.3% ⚠︎ | 1.477ms | 3.217ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 9.953ms | +29.5% | +47.3% ⚠︎ | 5.465ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.800ms | +20.9% | +35.2% ⚠︎ | 1.276ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.849ms | +33.5% | +96.1% ⚠︎ | 1.462ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 8.508ms | +26.1% | +120.3% ⚠︎ | 3.966ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 307.70µs | +28.4% | +38.6% ⚠︎ | 160.11µs | 324.51µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.681ms | +27.3% | +41.5% ⚠︎ | 1.377ms | 2.861ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 297.874ms | +37.2% | +61.3% ⚠︎ | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 12.521ms | +22.4% | +34.0% ⚠︎ | 7.175ms | 13.374ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 2.19µs | +17.0% | +38.7% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 8.44µs | -8.0% | +36.3% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 34.61µs | -1.1% | +21.9% ⚠︎ | 17.73µs | 45.82µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.42µs | -5.7% | +42.3% ⚠︎ | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 19.82µs | -1.6% | +5.9% | 12.73µs | 24.27µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 62.46µs | -13.7% | +43.6% ⚠︎ | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 243.81µs | +8.5% | +16.4% ⚠︎ | 149.86µs | 329.73µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 147.00µs | +71.4% |  | 41.01µs | 151.08µs | 10 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 379.99µs | +27.5% |  | 182.91µs | 401.78µs | 10 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 6.958ms | +46.6% | +48.3% ⚠︎ | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 43.064ms | +51.4% | +50.4% ⚠︎ | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 452.898ms | +21.8% | +29.1% ⚠︎ | 281.437ms | 482.261ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 640.88µs | +50.1% | +55.4% ⚠︎ | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 808.08µs | +39.7% | +10.3% ⚠︎ | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.678ms | +23.9% | -14.8% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 608.98µs | +20.7% | +53.8% ⚠︎ | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.342ms | +22.9% | +18.4% ⚠︎ | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 10.870ms | +13.5% | +25.3% ⚠︎ | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 658.29µs | +62.9% | +66.9% ⚠︎ | 215.51µs | 658.29µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.001ms | +14.8% | +11.8% ⚠︎ | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.631ms | +17.7% | -9.0% | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 352.94µs | +44.0% | +120.4% ⚠︎ | 109.06µs | 352.94µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 414.19µs | +41.1% | +9.0% | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.649ms | +15.6% | -44.8% ⚠︎ | 844.12µs | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 37.38µs | +96.9% | +234.1% ⚠︎ | 11.61µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 49.99µs | +62.9% | +112.3% ⚠︎ | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 262.92µs | +22.8% | +29.7% ⚠︎ | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 871.44µs | +56.3% | +104.4% ⚠︎ | 298.90µs | 871.44µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.105ms | +27.3% | +22.3% ⚠︎ | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.237ms | +20.7% | +1.0% | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 145.46µs | +26.1% | -9.8% | 80.56µs | 265.98µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.250ms | +20.6% | -16.3% ⚠︎ | 732.45µs | 2.327ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 637.01µs | +21.1% | -14.0% ⚠︎ | 366.32µs | 1.175ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 263.51µs | +24.4% | +41.7% ⚠︎ | 150.21µs | 317.60µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.310ms | +21.4% | +36.4% ⚠︎ | 1.345ms | 2.729ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.162ms | +21.6% | +35.4% ⚠︎ | 681.29µs | 1.365ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 371.19µs | +48.0% | +56.5% ⚠︎ | 174.62µs | 371.19µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 19.250ms | +17.9% | +6.9% | 10.581ms | 25.723ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 432.461ms | +16.5% | -35.5% ⚠︎ | 256.575ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 204.14µs | +29.6% | +51.8% ⚠︎ | 110.49µs | 240.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.589ms | +21.0% | +38.0% ⚠︎ | 927.37µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 816.29µs | +19.3% | +38.4% ⚠︎ | 472.83µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 209.87µs | +25.1% | +31.5% ⚠︎ | 95.01µs | 210.09µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 997.26µs | +22.5% | +35.4% ⚠︎ | 437.70µs | 997.26µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 235.27µs | +25.4% | +39.8% ⚠︎ | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 1.069ms | +23.2% | +33.2% ⚠︎ | 470.30µs | 1.069ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.524ms | +33.8% | +52.1% ⚠︎ | 1.806ms | 3.772ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.436ms | +27.8% | +45.0% ⚠︎ | 1.832ms | 3.724ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.423ms | +30.7% | +53.7% ⚠︎ | 1.781ms | 3.645ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.769ms | +40.2% | +77.3% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.163ms | +30.4% | +38.0% ⚠︎ | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 3.377ms | +33.4% | +45.1% ⚠︎ | 1.768ms | 3.440ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 3.349ms | +33.1% | +48.8% ⚠︎ | 1.644ms | 3.453ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 248.28µs | +11.1% | -2.2% | 138.21µs | 298.49µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 147.50µs | +37.9% | +75.5% ⚠︎ | 77.60µs | 147.50µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.690ms | +26.8% | +40.2% ⚠︎ | 913.66µs | 1.775ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.613ms | +40.2% | +93.7% ⚠︎ | 1.124ms | 2.613ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 3.336ms | +44.4% | +142.1% ⚠︎ | 1.212ms | 3.336ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 72.37µs | +49.8% | +124.2% ⚠︎ | 27.50µs | 72.37µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 70.31µs | +44.4% | +99.0% ⚠︎ | 29.70µs | 70.31µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 139.21µs | +28.7% | +139.8% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.770ms | +49.4% | +72.6% ⚠︎ | 793.40µs | 1.770ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
