## aui-perf nightly record

_119 points · 2026-09-03T05:27:14.273Z to 2026-12-31T04:31:09.773Z · latest runner: Intel(R) Xeon(R) 6973P-C · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 558.22µs | +14.6% | -3.5% | 374.48µs | 848.39µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 871.59µs | +14.2% | +1.4% | 607.76µs | 1.248ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 14.72µs | +15.4% | -60.3% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 144.99µs | +12.2% | -60.8% ⚠︎ | 128.33µs | 663.22µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.237ms | +11.5% | -61.3% ⚠︎ | 1.988ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 60.53µs | +9.7% | -60.6% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 562.10µs | +12.1% | -59.8% ⚠︎ | 497.60µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.205ms | +10.1% | -61.2% ⚠︎ | 1.990ms | 10.307ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.45µs | +17.4% | -3.3% | 4.61µs | 10.10µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 52.56µs | +13.7% | -7.2% | 37.52µs | 84.46µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 207.76µs | +12.3% | -8.0% | 146.14µs | 337.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 77.05µs | +19.0% | +15.2% ⚠︎ | 47.34µs | 139.90µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 40.66µs | +17.8% | +23.2% ⚠︎ | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 41.67µs | +14.5% | +25.0% ⚠︎ | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 293.80µs | +33.5% | +41.0% ⚠︎ | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 57.14µs | +17.9% | +22.3% ⚠︎ | 38.22µs | 72.49µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 466.08µs | -14.3% | -6.7% | 366.67µs | 800.11µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 7.66µs | +12.4% | +17.7% ⚠︎ | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 62.88µs | +21.1% | +14.3% ⚠︎ | 45.52µs | 86.08µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 438.30µs | +17.9% | -0.9% | 330.73µs | 740.33µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.686ms | +16.1% | -1.6% | 2.929ms | 5.998ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 14.345ms | +15.9% | -3.8% | 11.579ms | 23.471ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.453ms | +27.2% | -15.9% ⚠︎ | 1.489ms | 3.771ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 70.262ms | +36.0% | -0.4% | 51.670ms | 100.257ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 11.704ms | +16.9% | -13.7% ⚠︎ | 8.314ms | 18.171ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 166.18µs | +15.4% | -20.6% ⚠︎ | 141.42µs | 307.89µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.550ms | +15.0% | -25.1% ⚠︎ | 1.319ms | 2.879ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.145ms | +16.3% | -26.0% ⚠︎ | 5.205ms | 11.470ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 269.11µs | +20.6% | +25.2% ⚠︎ | 141.42µs | 295.01µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.416ms | +10.0% | +42.6% ⚠︎ | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 51.37µs | +7.6% | +16.9% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 521.93µs | +10.9% | +17.5% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.854ms | +10.5% | +16.8% ⚠︎ | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 87.55µs | +10.0% | +60.1% ⚠︎ | 46.23µs | 118.93µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 873.98µs | +9.8% | +58.2% ⚠︎ | 475.20µs | 1.223ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.670ms | +8.6% | +55.5% ⚠︎ | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 48.62µs | +8.5% | +71.1% ⚠︎ | 22.37µs | 69.09µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 466.58µs | +9.1% | +68.4% ⚠︎ | 217.08µs | 670.41µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.564ms | +11.7% | +73.1% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.19µs | +4.3% | -1.6% | 0.15µs | 0.28µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.33µs | +10.6% | +5.7% | 0.25µs | 0.48µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.83µs | +15.4% | +14.6% ⚠︎ | 1.39µs | 2.52µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.64µs | +14.3% | +54.5% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.59µs | +15.6% | +96.5% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 46.02µs | +18.3% | +125.6% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 125.02µs | +8.6% | +8.8% | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 708.37µs | +6.0% | +7.7% | 438.77µs | 869.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 562.18µs | +20.7% |  | 274.76µs | 676.46µs | 13 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 218.11µs | +2.9% |  | 125.30µs | 319.73µs | 13 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.458ms | +5.6% | -26.5% ⚠︎ | 883.48µs | 2.709ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 123.23µs | +5.8% | +3.7% | 97.02µs | 207.23µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 1.970ms | +7.2% | -22.9% ⚠︎ | 1.250ms | 3.558ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 312.93µs | +5.8% |  | 148.73µs | 409.76µs | 13 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 293.53µs | +5.5% | -16.6% ⚠︎ | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 403.45µs | +8.5% | -22.4% ⚠︎ | 267.63µs | 694.60µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 3.187ms | +14.3% |  | 1.794ms | 4.282ms | 13 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.177ms | +11.3% |  | 677.99µs | 1.589ms | 13 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.446ms | +7.6% | -6.8% | 3.422ms | 7.938ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 501.48µs | +6.2% | +2.9% | 435.71µs | 981.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 16.310ms | +11.8% | +7.4% | 10.268ms | 24.376ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 908.02µs | +4.0% |  | 646.20µs | 1.431ms | 13 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.647ms | +10.4% | +10.5% ⚠︎ | 1.745ms | 3.890ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.836ms | +10.1% | +3.9% | 1.241ms | 2.715ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.236ms | +7.8% | +7.3% | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.394ms | +5.5% | +7.4% | 1.661ms | 3.320ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 14.506ms | +6.1% | +5.2% | 10.894ms | 21.373ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 15.565ms | +5.5% | +5.5% | 12.006ms | 22.595ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.397ms | +13.4% | +12.4% ⚠︎ | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.345ms | +14.7% | +14.2% ⚠︎ | 1.477ms | 3.217ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.701ms | +9.9% | +13.9% ⚠︎ | 5.465ms | 10.372ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.531ms | -2.4% | -7.0% | 1.421ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.202ms | +8.3% | +12.5% ⚠︎ | 1.468ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.640ms | +7.8% | +8.5% | 3.966ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 240.90µs | +19.4% | +10.1% ⚠︎ | 160.11µs | 324.51µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.160ms | +23.1% | +19.6% ⚠︎ | 1.377ms | 2.861ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 215.469ms | +11.0% | +15.3% ⚠︎ | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.386ms | +23.0% | +16.6% ⚠︎ | 7.175ms | 13.374ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.77µs | +37.1% | +38.4% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 7.21µs | +30.2% | +26.5% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 30.47µs | +15.9% | +13.4% ⚠︎ | 17.73µs | 45.82µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.89µs | +3.5% | +3.4% | 4.37µs | 7.34µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 17.11µs | +10.4% | +5.1% | 12.73µs | 24.27µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 48.45µs | +5.5% | +4.9% | 42.54µs | 72.62µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 193.98µs | +5.8% | -0.0% | 149.86µs | 329.73µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 57.38µs | +7.0% |  | 41.01µs | 151.08µs | 14 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 243.45µs | -3.5% |  | 182.91µs | 401.78µs | 14 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 5.289ms | +15.9% | +15.1% ⚠︎ | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 28.154ms | +6.5% | +0.9% | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 372.943ms | +11.3% | +7.7% | 281.437ms | 482.261ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 406.84µs | +12.1% | +8.3% | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 617.46µs | +6.1% | -6.5% | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.619ms | +13.6% | -18.4% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 402.17µs | +14.4% | +8.7% | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.351ms | +25.5% | +12.4% ⚠︎ | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.443ms | +13.6% | -0.5% | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 432.94µs | +37.1% | +10.9% ⚠︎ | 215.51µs | 658.29µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.008ms | +18.2% | +0.9% | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.236ms | +7.8% | -18.8% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 188.33µs | +39.2% | +22.7% ⚠︎ | 109.06µs | 352.94µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 294.01µs | +12.7% | -27.2% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.126ms | +43.3% | -24.6% ⚠︎ | 844.12µs | 3.430ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 16.67µs | +9.3% | +2.9% | 11.61µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 28.99µs | +11.6% | +6.0% | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 221.13µs | +12.5% | +4.9% | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 619.80µs | +16.8% | +22.6% ⚠︎ | 298.90µs | 871.44µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.015ms | +17.2% | +7.3% | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.943ms | +18.6% | -2.0% | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 100.59µs | +18.4% | -37.1% ⚠︎ | 80.56µs | 265.98µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 944.04µs | +19.5% | -35.9% ⚠︎ | 732.45µs | 2.327ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 462.97µs | +19.7% | -37.5% ⚠︎ | 366.32µs | 1.175ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 187.37µs | +16.2% | +3.2% | 150.21µs | 310.09µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.702ms | +15.0% | +5.4% | 1.345ms | 2.729ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 866.92µs | +18.5% | +6.6% | 681.29µs | 1.355ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 253.59µs | +8.0% | +1.8% | 174.62µs | 371.19µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.927ms | +12.4% | -4.6% | 10.581ms | 25.723ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 456.132ms | +39.1% | -31.7% ⚠︎ | 242.617ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 136.37µs | +18.8% | +1.5% | 110.49µs | 233.16µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.152ms | +19.7% | +3.8% | 927.37µs | 1.958ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 595.19µs | +23.4% | +6.3% | 472.83µs | 984.63µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 202.90µs | +36.3% | +25.3% ⚠︎ | 95.01µs | 210.93µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 1.029ms | +44.2% | +38.1% ⚠︎ | 437.70µs | 1.029ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 216.88µs | +31.1% | +24.9% ⚠︎ | 105.23µs | 239.14µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 1.020ms | +31.1% | +29.0% ⚠︎ | 470.30µs | 1.071ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.694ms | +19.5% | +14.0% ⚠︎ | 1.806ms | 3.772ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.745ms | +20.4% | +16.1% ⚠︎ | 1.832ms | 3.724ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.662ms | +18.5% | +15.2% ⚠︎ | 1.781ms | 3.645ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.421ms | +15.3% | +10.7% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.741ms | +23.4% | +15.2% ⚠︎ | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.517ms | +17.0% | +13.3% ⚠︎ | 1.768ms | 3.440ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.483ms | +18.3% | +11.4% ⚠︎ | 1.644ms | 3.453ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 272.22µs | +60.9% | +19.0% ⚠︎ | 138.21µs | 298.49µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 92.72µs | -1.0% | -3.2% | 77.60µs | 147.87µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.296ms | +14.8% | +12.1% ⚠︎ | 913.66µs | 1.775ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.903ms | +14.4% | +45.9% ⚠︎ | 1.124ms | 2.613ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.269ms | +17.1% | +65.2% ⚠︎ | 1.212ms | 3.336ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 34.22µs | -15.9% | +9.9% | 27.50µs | 72.37µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 36.98µs | -12.1% | +9.1% | 29.70µs | 70.31µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 71.34µs | -27.5% | +27.6% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.069ms | +1.1% | -0.1% | 793.40µs | 1.770ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
