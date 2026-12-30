## aui-perf nightly record

_118 points · 2026-09-03T05:27:14.273Z to 2026-12-30T04:30:33.903Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 475.32µs | +26.9% | -13.9% ⚠︎ | 374.48µs | 848.39µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 740.33µs | +21.8% | -7.0% | 607.76µs | 1.248ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 13.13µs | +3.6% | -60.0% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 131.33µs | -6.1% | -63.2% ⚠︎ | 128.33µs | 663.22µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.040ms | -5.3% | -63.0% ⚠︎ | 1.988ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 56.53µs | -6.4% | -62.7% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 512.63µs | -4.9% | -62.6% ⚠︎ | 497.60µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.034ms | -5.4% | -63.4% ⚠︎ | 1.990ms | 10.307ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 5.49µs | +19.2% | -13.0% ⚠︎ | 4.61µs | 10.10µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 44.49µs | +18.6% | -16.2% ⚠︎ | 37.52µs | 84.46µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 176.72µs | +20.9% | -16.3% ⚠︎ | 146.14µs | 337.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 63.60µs | +34.4% | +16.8% ⚠︎ | 47.34µs | 139.90µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 34.22µs | +33.0% | +11.2% ⚠︎ | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 35.43µs | +19.1% | +10.3% ⚠︎ | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 214.62µs | +40.5% | +9.3% | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 49.66µs | +29.9% | +6.9% | 38.22µs | 72.49µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 465.04µs | +26.8% | -2.4% | 366.67µs | 800.11µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.83µs | +22.0% | +10.0% | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 52.11µs | +14.5% | +3.4% | 45.52µs | 86.08µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 370.39µs | +12.0% | -14.6% ⚠︎ | 330.73µs | 740.33µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.191ms | +8.9% | -12.9% ⚠︎ | 2.929ms | 5.998ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 12.317ms | +6.4% | -13.9% ⚠︎ | 11.579ms | 23.471ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 1.894ms | +27.2% | -22.7% ⚠︎ | 1.489ms | 3.771ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 53.187ms | -4.6% | -15.4% ⚠︎ | 51.670ms | 100.257ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 9.780ms | +17.6% | -17.9% ⚠︎ | 8.314ms | 18.171ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 143.87µs | +1.7% | -29.9% ⚠︎ | 141.42µs | 307.89µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.326ms | -1.3% | -32.9% ⚠︎ | 1.319ms | 2.879ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 5.246ms | -1.2% | -34.5% ⚠︎ | 5.205ms | 11.470ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 194.17µs | +28.2% | -4.6% | 141.42µs | 295.01µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.187ms | +89.2% | +67.0% ⚠︎ | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 46.56µs | +31.1% | +10.6% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 459.52µs | +24.9% | +9.2% | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.470ms | +22.6% | +8.5% | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 79.87µs | +47.0% | +50.3% ⚠︎ | 46.23µs | 118.93µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 779.17µs | +39.9% | +47.3% ⚠︎ | 475.20µs | 1.223ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.203ms | +36.2% | +48.1% ⚠︎ | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 44.50µs | +40.8% | +61.4% ⚠︎ | 22.37µs | 69.09µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 425.74µs | +38.0% | +62.5% ⚠︎ | 217.08µs | 670.41µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.300ms | +42.5% | +62.2% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.19µs | +25.5% | +3.1% | 0.15µs | 0.28µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.31µs | +24.3% | +1.1% | 0.25µs | 0.48µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.58µs | +12.9% | -0.3% | 1.39µs | 2.52µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.57µs | +2.6% | +47.4% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.16µs | +42.6% | +79.4% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 39.17µs | +43.6% | +97.7% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 112.50µs | +35.5% | -2.4% | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 657.79µs | +49.9% | +3.0% | 438.77µs | 869.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 447.74µs | +63.0% |  | 274.76µs | 676.46µs | 12 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 206.34µs | +64.7% |  | 125.30µs | 319.73µs | 12 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.386ms | +56.8% | -29.2% ⚠︎ | 883.48µs | 2.709ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 116.61µs | +20.2% | -1.1% | 97.02µs | 207.23µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 1.841ms | +47.3% | -27.5% ⚠︎ | 1.250ms | 3.558ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 295.55µs | +98.7% |  | 148.73µs | 409.76µs | 12 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 276.99µs | +31.5% | -18.7% ⚠︎ | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 374.21µs | +39.8% | -27.4% ⚠︎ | 267.63µs | 694.60µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 2.801ms | +56.2% |  | 1.794ms | 4.282ms | 12 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.035ms | +52.6% |  | 677.99µs | 1.589ms | 12 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.156ms | +50.7% | -11.1% ⚠︎ | 3.422ms | 7.938ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 459.97µs | +5.6% | -1.4% | 435.71µs | 981.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.377ms | +40.0% | -1.7% | 10.268ms | 24.376ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 861.54µs | +33.3% |  | 646.20µs | 1.431ms | 12 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.287ms | +20.5% | -2.2% | 1.745ms | 3.890ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.694ms | +36.5% | -5.7% | 1.241ms | 2.715ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.119ms | +39.5% | +4.2% | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.311ms | +39.1% | +3.7% | 1.661ms | 3.320ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 14.047ms | +28.9% | +2.6% | 10.894ms | 21.373ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 15.143ms | +24.8% | +2.3% | 12.006ms | 22.595ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.229ms | +44.7% | +4.0% | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.103ms | +41.7% | +8.0% | 1.477ms | 3.217ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.255ms | +32.7% | +10.6% ⚠︎ | 5.465ms | 10.372ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.563ms | +9.3% | -5.5% | 1.421ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.017ms | +37.4% | +4.8% | 1.468ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.243ms | +41.0% | +3.5% | 3.966ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 199.08µs | +24.3% | +0.5% | 160.11µs | 324.51µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.755ms | +27.4% | +8.3% | 1.377ms | 2.861ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 194.300ms | +24.9% | +7.5% | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.406ms | +17.2% | +7.1% | 7.175ms | 13.374ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.30µs | +5.0% | +7.1% | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.33µs | -1.0% | -1.1% | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.29µs | +41.6% | +3.2% | 17.73µs | 45.82µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.74µs | +4.4% | +0.4% | 4.37µs | 7.34µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.42µs | +21.2% | +0.6% | 12.73µs | 24.27µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 46.02µs | +3.8% | +0.6% | 42.54µs | 72.62µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 184.24µs | +22.9% | -4.2% | 149.86µs | 329.73µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 48.20µs | +17.5% |  | 41.01µs | 151.08µs | 13 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 212.88µs | +16.4% |  | 182.91µs | 401.78µs | 13 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.352ms | +40.6% | +2.5% | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 23.993ms | +13.1% | +0.2% | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 325.032ms | +3.2% | +6.1% | 281.437ms | 482.261ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 357.79µs | +48.0% | -2.1% | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 561.45µs | +70.6% | -8.6% | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.140ms | +72.7% | -30.8% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 345.29µs | +39.9% | -7.2% | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.143ms | +75.1% | +1.9% | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 8.142ms | +38.8% | -0.8% | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 347.07µs | +61.0% | +6.7% | 215.51µs | 658.29µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 907.54µs | +135.5% | +7.6% | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 4.850ms | +62.9% | -14.0% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 148.38µs | +36.1% | -0.4% | 109.06µs | 352.94µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 285.73µs | +86.4% | -22.8% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.647ms | +95.1% | -41.1% ⚠︎ | 844.12µs | 3.430ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.55µs | +33.9% | +1.9% | 11.61µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 25.61µs | +27.1% | -3.1% | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 199.78µs | +57.6% | -0.1% | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 513.12µs | +71.7% | +8.6% | 298.90µs | 871.44µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 915.41µs | +87.9% | +4.1% | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.635ms | +75.4% | -7.4% | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 84.74µs | +5.2% | -46.7% ⚠︎ | 80.56µs | 265.98µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 745.80µs | +1.8% | -47.0% ⚠︎ | 732.45µs | 2.327ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 372.08µs | +1.6% | -48.2% ⚠︎ | 366.32µs | 1.175ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 153.93µs | +2.5% | -12.2% ⚠︎ | 150.21µs | 310.09µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.393ms | +3.6% | -10.4% ⚠︎ | 1.345ms | 2.729ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 703.32µs | +3.2% | -10.0% ⚠︎ | 681.29µs | 1.355ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 233.29µs | +33.6% | -4.2% | 174.62µs | 371.19µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 13.348ms | +26.2% | -18.6% ⚠︎ | 10.581ms | 25.723ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 267.854ms | +2.2% | -58.4% ⚠︎ | 242.617ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 113.57µs | +1.5% | -13.3% ⚠︎ | 110.49µs | 233.16µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 957.41µs | +2.7% | -10.8% ⚠︎ | 927.37µs | 1.958ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 493.05µs | +2.6% | -8.7% | 472.83µs | 984.63µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 148.17µs | +43.6% | -4.5% | 95.01µs | 210.93µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 710.16µs | +47.4% | +2.6% | 437.70µs | 999.85µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 160.49µs | +41.7% | -2.5% | 105.23µs | 239.14µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 764.94µs | +45.8% | +3.5% | 470.30µs | 1.071ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.294ms | +27.0% | +3.7% | 1.806ms | 3.772ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.280ms | +24.4% | +1.1% | 1.832ms | 3.724ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.229ms | +25.1% | +2.4% | 1.781ms | 3.645ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.149ms | +24.3% | +1.2% | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.450ms | +30.5% | +2.0% | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.241ms | +26.8% | +5.1% | 1.768ms | 3.440ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.131ms | +29.6% | -2.8% | 1.644ms | 3.453ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 166.18µs | +20.2% | -6.1% | 138.21µs | 298.49µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 93.32µs | +20.3% | -1.9% | 77.60µs | 147.87µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.159ms | +26.5% | +4.3% | 913.66µs | 1.775ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.615ms | +31.4% | +32.6% ⚠︎ | 1.124ms | 2.613ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.923ms | +34.6% | +49.8% ⚠︎ | 1.212ms | 3.336ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 29.96µs | -14.0% | -0.4% | 27.50µs | 72.37µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 33.88µs | -8.5% | +4.6% | 29.70µs | 70.31µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 59.90µs | -25.1% | +28.2% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 988.01µs | +24.5% | -1.3% | 793.40µs | 1.770ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
