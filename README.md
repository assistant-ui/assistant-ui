## aui-perf nightly record

_116 points · 2026-09-03T05:27:14.273Z to 2026-12-28T04:33:39.632Z · latest runner: AMD EPYC 7763 64-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 718.27µs | +21.5% | -18.9% ⚠︎ | 374.48µs | 848.39µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.097ms | +14.4% | -15.0% ⚠︎ | 607.76µs | 1.248ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 23.51µs | +20.4% | -56.6% ⚠︎ | 12.67µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 246.95µs | +27.9% | -61.2% ⚠︎ | 128.33µs | 663.22µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 3.807ms | +27.1% | -61.7% ⚠︎ | 1.988ms | 10.490ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 108.75µs | +34.4% | -60.2% ⚠︎ | 55.16µs | 284.50µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 955.16µs | +30.8% | -61.8% ⚠︎ | 497.60µs | 2.612ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 3.793ms | +33.2% | -61.5% ⚠︎ | 1.990ms | 10.307ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.14µs | +14.5% | -22.4% ⚠︎ | 4.61µs | 10.10µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 72.46µs | +24.2% | -17.7% ⚠︎ | 37.52µs | 84.46µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 289.09µs | +26.5% | -16.1% ⚠︎ | 146.14µs | 337.49µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 139.90µs | +64.2% | +34.1% ⚠︎ | 47.34µs | 139.90µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 91.12µs | +89.2% | +47.9% ⚠︎ | 25.72µs | 96.41µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 89.74µs | +82.7% | +51.1% ⚠︎ | 29.37µs | 90.49µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 346.18µs | +19.9% | +13.1% ⚠︎ | 152.76µs | 352.91µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 72.49µs | +15.2% | +2.0% | 38.22µs | 72.49µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 800.11µs | +37.5% | +24.1% ⚠︎ | 366.67µs | 800.11µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 10.46µs | +8.9% | +9.7% | 5.60µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 86.08µs | +20.3% | +11.5% ⚠︎ | 45.52µs | 86.08µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 657.69µs | +23.8% | -14.3% ⚠︎ | 330.73µs | 740.33µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 5.254ms | +20.9% | -17.8% ⚠︎ | 2.929ms | 5.998ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 20.740ms | +22.8% | -17.8% ⚠︎ | 11.579ms | 23.471ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.947ms | +13.8% | -21.4% ⚠︎ | 1.489ms | 3.771ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 85.394ms | +21.0% | -19.5% ⚠︎ | 51.670ms | 100.257ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 12.952ms | +4.8% | -26.2% ⚠︎ | 8.314ms | 18.171ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 257.07µs | +21.6% | -29.1% ⚠︎ | 141.42µs | 307.89µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.432ms | +15.5% | -31.0% ⚠︎ | 1.319ms | 2.879ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.668ms | +18.2% | -30.7% ⚠︎ | 5.205ms | 11.470ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 295.01µs | +12.9% | +8.1% | 141.42µs | 295.01µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.427ms | -4.5% | +20.9% ⚠︎ | 1.030ms | 2.541ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 75.52µs | +14.7% | +16.9% ⚠︎ | 35.52µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 759.01µs | +18.3% | +17.1% ⚠︎ | 363.14µs | 786.06µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 4.039ms | +20.4% | +18.1% ⚠︎ | 2.015ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 118.76µs | +14.4% | +55.6% ⚠︎ | 46.23µs | 118.93µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 1.219ms | +15.1% | +59.5% ⚠︎ | 475.20µs | 1.223ms | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 6.334ms | +15.5% | +57.6% ⚠︎ | 2.615ms | 6.404ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 69.09µs | +19.0% | +74.5% ⚠︎ | 22.37µs | 69.09µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 670.41µs | +20.4% | +73.2% ⚠︎ | 217.08µs | 670.41µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 3.473ms | +19.1% | +68.8% ⚠︎ | 1.147ms | 3.495ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.28µs | +23.5% | +1.2% | 0.15µs | 0.28µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.46µs | +19.0% | +0.0% | 0.25µs | 0.48µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.46µs | +14.9% | -8.2% | 1.39µs | 2.52µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.97µs | +8.0% | +52.0% ⚠︎ | 0.34µs | 0.98µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 6.51µs | +22.2% | +101.2% ⚠︎ | 1.97µs | 6.56µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 61.70µs | +24.2% | +107.8% ⚠︎ | 17.88µs | 62.81µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 140.87µs | -1.2% | +0.3% | 83.01µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 859.51µs | -1.2% | +9.3% | 438.77µs | 869.87µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 670.21µs | +13.7% |  | 274.76µs | 676.46µs | 10 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 272.82µs | +1.1% |  | 125.30µs | 319.73µs | 10 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.838ms | -6.7% | -32.5% ⚠︎ | 883.48µs | 2.709ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 206.63µs | -0.3% | -0.4% | 97.02µs | 207.23µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.753ms | +5.0% | -22.6% ⚠︎ | 1.250ms | 3.558ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 346.05µs | -15.5% |  | 148.73µs | 409.76µs | 10 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 432.60µs | +12.0% | -14.3% ⚠︎ | 210.57µs | 511.12µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 545.31µs | +12.8% | -16.1% ⚠︎ | 267.63µs | 694.60µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 4.141ms | +11.2% |  | 1.794ms | 4.282ms | 10 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.472ms | +4.9% |  | 677.99µs | 1.589ms | 10 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 7.938ms | +5.2% | +0.5% | 3.422ms | 7.938ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 931.99µs | -5.1% | -5.4% | 435.71µs | 981.87µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 24.151ms | +23.7% | +13.3% ⚠︎ | 10.268ms | 24.376ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.431ms | +10.4% |  | 646.20µs | 1.431ms | 10 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.657ms | +14.3% | +2.4% | 1.745ms | 3.890ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.585ms | +10.2% | +4.3% | 1.241ms | 2.715ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 3.124ms | +8.6% | -0.0% | 1.519ms | 3.195ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.276ms | +8.9% | +0.2% | 1.661ms | 3.320ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 21.081ms | +10.3% | -2.6% | 10.894ms | 21.373ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 22.214ms | +8.1% | -2.4% | 12.006ms | 22.595ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.667ms | -0.2% | +7.6% | 849.84µs | 1.670ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 3.187ms | +6.1% | +3.4% | 1.477ms | 3.217ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 10.372ms | +12.7% | +5.0% | 5.465ms | 10.372ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.806ms | -1.1% | +0.7% | 1.421ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.921ms | +7.5% | +5.3% | 1.468ms | 2.936ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 8.809ms | +8.5% | +3.5% | 3.966ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 308.85µs | +12.2% | -4.8% | 160.11µs | 324.51µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.748ms | +15.0% | -1.2% | 1.377ms | 2.861ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 305.239ms | +15.9% | +11.9% ⚠︎ | 155.581ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 12.951ms | +10.3% | -0.4% | 7.175ms | 13.374ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 2.28µs | +19.8% | -2.7% | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.08µs | +21.2% | -12.5% ⚠︎ | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 36.65µs | +7.0% | -9.3% | 17.73µs | 45.82µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.42µs | -4.1% | -32.0% ⚠︎ | 4.37µs | 7.34µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.30µs | -11.8% | -12.4% ⚠︎ | 12.73µs | 24.27µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 62.54µs | -3.1% | -33.1% ⚠︎ | 42.54µs | 72.62µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 242.86µs | +15.4% | -11.9% ⚠︎ | 149.86µs | 329.73µs | 29 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 133.28µs | +56.8% |  | 41.01µs | 151.08µs | 11 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 272.57µs | -13.8% |  | 182.91µs | 401.78µs | 11 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 7.068ms | +15.7% | +21.1% ⚠︎ | 3.095ms | 7.326ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 44.263ms | +42.5% | +10.5% ⚠︎ | 21.205ms | 46.423ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 469.943ms | +22.9% | +6.7% | 281.437ms | 482.261ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 655.69µs | +17.5% | +3.3% | 229.90µs | 689.90µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 887.28µs | +10.7% | -4.4% | 329.11µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.419ms | -17.5% | -45.6% ⚠︎ | 1.239ms | 5.141ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 628.21µs | +6.8% | +6.3% | 243.51µs | 645.76µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.425ms | -0.5% | -5.0% | 652.80µs | 1.669ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 11.037ms | +10.0% | -12.4% ⚠︎ | 5.864ms | 17.579ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 590.49µs | +21.4% | -3.9% | 215.51µs | 658.29µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 979.66µs | -8.5% | -20.6% ⚠︎ | 385.29µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.602ms | -21.4% | -27.2% ⚠︎ | 2.977ms | 13.630ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 342.87µs | +47.9% | +6.5% | 109.06µs | 352.94µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 405.66µs | +2.8% | -29.7% ⚠︎ | 153.31µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.646ms | -23.0% | -53.1% ⚠︎ | 844.12µs | 3.430ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 38.53µs | +94.3% | +51.1% ⚠︎ | 11.61µs | 39.06µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 51.35µs | +45.6% | +20.3% ⚠︎ | 20.15µs | 52.95µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 281.19µs | +9.4% | +2.1% | 126.79µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 797.17µs | +22.8% | +10.9% ⚠︎ | 298.90µs | 871.44µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.114ms | +1.0% | -1.1% | 487.23µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.863ms | -8.7% | -29.3% ⚠︎ | 3.213ms | 14.455ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 147.55µs | +10.2% | -41.6% ⚠︎ | 80.56µs | 265.98µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.281ms | +6.7% | -42.5% ⚠︎ | 732.45µs | 2.327ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 650.32µs | +8.0% | -42.1% ⚠︎ | 366.32µs | 1.175ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 267.30µs | +21.0% | -15.8% ⚠︎ | 150.21µs | 310.09µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.378ms | +17.0% | -12.1% ⚠︎ | 1.345ms | 2.729ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.198ms | +16.0% | -12.2% ⚠︎ | 681.29µs | 1.355ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 367.02µs | +26.3% | +6.7% | 174.62µs | 371.19µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 19.548ms | +14.9% | -23.8% ⚠︎ | 10.581ms | 25.723ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 442.551ms | -13.7% | -25.9% ⚠︎ | 256.575ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 209.95µs | +30.0% | -12.9% ⚠︎ | 110.49µs | 233.16µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.658ms | +22.2% | -16.1% ⚠︎ | 927.37µs | 1.958ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 854.01µs | +24.5% | -15.1% ⚠︎ | 472.83µs | 984.63µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 210.93µs | +10.8% | +0.4% | 95.01µs | 210.93µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 999.85µs | +8.2% | +4.1% | 437.70µs | 999.85µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 239.14µs | +9.8% | +4.2% | 105.23µs | 239.14µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 1.071ms | +7.6% | +5.3% | 470.30µs | 1.071ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.541ms | +13.4% | +3.8% | 1.806ms | 3.772ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.507ms | +17.3% | +3.1% | 1.832ms | 3.724ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.480ms | +16.1% | +3.5% | 1.781ms | 3.645ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.819ms | +18.1% | +6.5% | 1.728ms | 3.839ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.176ms | +8.2% | +1.2% | 1.111ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 3.313ms | +14.6% | -2.8% | 1.768ms | 3.440ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 3.292ms | +12.6% | -0.1% | 1.644ms | 3.453ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 265.31µs | +15.6% | +8.5% | 138.21µs | 298.49µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 147.87µs | +26.6% | +5.6% | 77.60µs | 147.87µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.690ms | +13.4% | -1.1% | 913.66µs | 1.775ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.445ms | +5.3% | +28.9% ⚠︎ | 1.124ms | 2.613ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 3.153ms | +13.2% | +60.0% ⚠︎ | 1.212ms | 3.336ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 52.88µs | -8.0% | +6.2% | 27.50µs | 72.37µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 53.00µs | -9.1% | +4.6% | 29.70µs | 70.31µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 77.91µs | -38.3% | +16.0% ⚠︎ | 41.08µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.542ms | +10.2% | +2.2% | 793.40µs | 1.770ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
