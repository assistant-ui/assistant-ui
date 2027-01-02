## aui-perf nightly record

_121 points · 2026-09-03T05:27:14.273Z to 2027-01-02T04:30:20.929Z · latest runner: INTEL(R) XEON(R) PLATINUM 8573C · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 627.98µs | +35.0% | +9.1% | 374.48µs | 848.39µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 976.64µs | +33.0% | +15.3% ⚠︎ | 607.76µs | 1.248ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 19.79µs | +56.0% | -45.9% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 194.39µs | +51.5% | -47.5% ⚠︎ | 128.33µs | 663.22µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.991ms | +50.5% | -48.1% ⚠︎ | 1.988ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 82.60µs | +49.0% | -46.9% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 749.27µs | +50.6% | -46.8% ⚠︎ | 497.60µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.984ms | +49.9% | -48.0% ⚠︎ | 1.990ms | 10.307ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 7.48µs | +39.9% | +12.7% ⚠︎ | 4.61µs | 10.10µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 60.54µs | +32.8% | +8.7% | 37.52µs | 84.46µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 233.78µs | +29.7% | +6.0% | 146.14µs | 337.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 91.23µs | +48.2% | +46.7% ⚠︎ | 47.34µs | 144.24µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 49.16µs | +52.5% | +49.8% ⚠︎ | 25.72µs | 99.66µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 50.43µs | +49.8% | +53.4% ⚠︎ | 29.37µs | 92.48µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 309.65µs | +53.6% | +59.3% ⚠︎ | 152.76µs | 363.69µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 65.32µs | +39.5% | +42.7% ⚠︎ | 38.22µs | 73.44µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 607.73µs | +16.3% | +25.5% ⚠︎ | 366.67µs | 821.40µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 9.65µs | +46.8% | +51.4% ⚠︎ | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 74.79µs | +46.1% | +38.6% ⚠︎ | 45.52µs | 87.32µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 547.52µs | +48.2% | +22.2% ⚠︎ | 330.73µs | 740.33µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.413ms | +40.7% | +17.6% ⚠︎ | 2.929ms | 5.998ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 17.481ms | +42.8% | +20.8% ⚠︎ | 11.579ms | 23.471ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.656ms | +45.7% | +0.9% | 1.489ms | 3.771ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 70.387ms | +32.9% | +8.8% | 51.670ms | 100.257ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 13.160ms | +38.6% | +3.7% | 8.314ms | 18.171ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 220.40µs | +54.8% | +2.8% | 141.42µs | 307.89µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.187ms | +65.8% | +6.1% | 1.319ms | 2.879ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 8.630ms | +65.8% | +3.6% | 5.205ms | 11.470ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 280.70µs | +37.5% | +32.4% ⚠︎ | 141.42µs | 295.01µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.397ms | +10.7% | +46.7% ⚠︎ | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 67.32µs | +45.0% | +55.8% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 662.38µs | +42.9% | +52.5% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.460ms | +39.1% | +48.7% ⚠︎ | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 106.14µs | +32.4% | +95.4% ⚠︎ | 46.23µs | 122.13µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 1.087ms | +39.3% | +99.3% ⚠︎ | 475.20µs | 1.249ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 5.955ms | +41.6% | +104.6% ⚠︎ | 2.615ms | 6.591ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 59.06µs | +35.2% | +107.3% ⚠︎ | 22.37µs | 69.09µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 568.42µs | +34.7% | +113.5% ⚠︎ | 217.08µs | 670.41µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 3.001ms | +33.2% | +102.8% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.24µs | +39.9% | +36.6% ⚠︎ | 0.15µs | 0.28µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.41µs | +36.5% | +33.5% ⚠︎ | 0.25µs | 0.48µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.19µs | +39.5% | +37.6% ⚠︎ | 1.39µs | 2.52µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.92µs | +64.8% | +141.2% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 5.31µs | +35.0% | +131.6% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 49.62µs | +32.4% | +148.2% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 142.25µs | +23.8% | +23.1% ⚠︎ | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 863.78µs | +36.6% | +36.9% ⚠︎ | 438.77µs | 869.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 606.90µs | +35.7% |  | 274.76µs | 711.72µs | 15 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 269.18µs | +32.8% |  | 125.30µs | 319.73µs | 15 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.896ms | +36.8% | -3.0% | 883.48µs | 2.709ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 205.17µs | +76.3% | +73.3% ⚠︎ | 97.02µs | 207.23µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.568ms | +39.4% | +0.8% | 1.250ms | 3.558ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 410.37µs | +39.1% |  | 148.73µs | 468.12µs | 15 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 375.79µs | +35.3% | +7.7% | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 490.85µs | +34.2% | -1.5% | 267.63µs | 694.60µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 3.927ms | +46.0% |  | 1.794ms | 4.282ms | 15 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.453ms | +41.3% |  | 677.99µs | 1.589ms | 15 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 8.021ms | +59.4% | +38.7% ⚠︎ | 3.422ms | 8.021ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 954.81µs | +102.1% | +97.4% ⚠︎ | 435.71µs | 981.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 19.985ms | +38.2% | +35.2% ⚠︎ | 10.268ms | 24.634ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.332ms | +55.0% |  | 646.20µs | 1.444ms | 15 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.264ms | +41.8% | +38.5% ⚠︎ | 1.745ms | 3.890ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.355ms | +43.0% | +32.0% ⚠︎ | 1.241ms | 2.715ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.866ms | +39.9% | +39.2% ⚠︎ | 1.519ms | 3.231ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.032ms | +34.2% | +37.1% ⚠︎ | 1.661ms | 3.388ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 19.322ms | +41.9% | +41.2% ⚠︎ | 10.894ms | 21.983ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 20.562ms | +38.2% | +38.4% ⚠︎ | 12.006ms | 22.934ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.684ms | +37.5% | +33.3% ⚠︎ | 849.84µs | 1.697ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.938ms | +45.5% | +45.2% ⚠︎ | 1.477ms | 3.238ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 9.333ms | +35.2% | +38.7% ⚠︎ | 5.465ms | 10.800ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.826ms | +14.5% | +10.6% ⚠︎ | 1.421ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.724ms | +35.6% | +39.6% ⚠︎ | 1.468ms | 2.956ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 8.423ms | +40.3% | +39.0% ⚠︎ | 3.966ms | 9.125ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 308.45µs | +56.5% | +44.1% ⚠︎ | 160.11µs | 331.83µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.726ms | +65.5% | +53.8% ⚠︎ | 1.377ms | 2.910ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 277.543ms | +43.0% | +48.2% ⚠︎ | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 12.838ms | +59.8% | +50.6% ⚠︎ | 7.175ms | 13.374ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 2.11µs | +68.2% | +64.5% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 8.61µs | +59.2% | +53.4% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 39.37µs | +51.7% | +46.1% ⚠︎ | 17.73µs | 45.82µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.69µs | +41.8% | +42.2% ⚠︎ | 4.37µs | 7.34µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 28.19µs | +83.1% | +77.8% ⚠︎ | 12.73µs | 28.19µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 64.57µs | +41.0% | +41.0% ⚠︎ | 42.54µs | 72.62µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 239.42µs | +41.6% | +25.0% ⚠︎ | 149.86µs | 329.73µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 79.99µs | +53.6% |  | 41.01µs | 151.08µs | 16 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 268.86µs | +7.1% |  | 182.91µs | 401.78µs | 16 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 6.214ms | +45.4% | +42.4% ⚠︎ | 3.095ms | 7.413ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 34.159ms | +39.9% | +32.4% ⚠︎ | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 404.023ms | +32.8% | +22.9% ⚠︎ | 281.437ms | 493.196ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 499.10µs | +47.5% | +34.7% ⚠︎ | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 678.16µs | +19.1% | -9.8% | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.650ms | +33.1% | -14.9% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 454.43µs | +31.8% | +23.2% ⚠︎ | 243.51µs | 677.05µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.486ms | +25.3% | +30.6% ⚠︎ | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 10.010ms | +16.0% | +8.8% | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 464.52µs | +30.1% | +32.7% ⚠︎ | 215.51µs | 658.29µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.051ms | +23.4% | +21.5% ⚠︎ | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.697ms | +13.7% | -2.3% | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 189.44µs | +15.8% | +23.6% ⚠︎ | 109.06µs | 352.94µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 328.84µs | +34.8% | -17.3% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.896ms | +18.4% | -29.2% ⚠︎ | 844.12µs | 3.430ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 22.32µs | +50.6% | +41.5% ⚠︎ | 11.61µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 35.46µs | +40.7% | +30.5% ⚠︎ | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 265.63µs | +34.3% | +29.1% ⚠︎ | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 747.53µs | +60.9% | +69.9% ⚠︎ | 298.90µs | 871.44µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.071ms | +16.8% | +16.3% ⚠︎ | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.005ms | +14.9% | -0.6% | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 142.96µs | +76.5% | -11.3% ⚠︎ | 80.56µs | 265.98µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.314ms | +75.2% | -9.2% | 732.45µs | 2.327ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 660.80µs | +79.2% | -11.3% ⚠︎ | 366.32µs | 1.175ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 238.35µs | +53.1% | +30.1% ⚠︎ | 150.21µs | 310.09µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.183ms | +55.2% | +33.0% ⚠︎ | 1.345ms | 2.729ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.126ms | +57.8% | +36.0% ⚠︎ | 681.29µs | 1.355ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 298.55µs | +29.0% | +20.9% ⚠︎ | 174.62µs | 371.19µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 18.149ms | +34.9% | +3.9% | 10.581ms | 25.723ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 477.912ms | +27.6% | -28.0% ⚠︎ | 242.617ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 173.42µs | +57.0% | +29.0% ⚠︎ | 110.49µs | 233.16µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.520ms | +64.0% | +36.0% ⚠︎ | 927.37µs | 1.958ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 749.39µs | +58.5% | +33.1% ⚠︎ | 472.83µs | 984.63µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 201.43µs | +37.8% | +28.3% ⚠︎ | 95.01µs | 212.76µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 935.06µs | +31.5% | +26.7% ⚠︎ | 437.70µs | 1.029ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 220.22µs | +37.5% | +29.0% ⚠︎ | 105.23µs | 240.00µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 1.010ms | +32.2% | +27.3% ⚠︎ | 470.30µs | 1.084ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.464ms | +57.9% | +51.8% ⚠︎ | 1.806ms | 3.772ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.409ms | +52.4% | +47.1% ⚠︎ | 1.832ms | 3.828ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.377ms | +54.6% | +51.5% ⚠︎ | 1.781ms | 3.645ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.294ms | +54.1% | +52.3% ⚠︎ | 1.728ms | 3.922ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.175ms | +56.9% | +50.7% ⚠︎ | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.924ms | +39.3% | +34.8% ⚠︎ | 1.768ms | 3.440ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.914ms | +42.2% | +33.8% ⚠︎ | 1.644ms | 3.453ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 243.59µs | +41.9% | +8.2% | 138.21µs | 298.49µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 115.37µs | +24.5% | +20.2% ⚠︎ | 77.60µs | 153.71µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.512ms | +35.7% | +34.5% ⚠︎ | 913.66µs | 1.775ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.420ms | +48.8% | +91.9% ⚠︎ | 1.124ms | 2.613ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.930ms | +52.6% | +118.8% ⚠︎ | 1.212ms | 3.344ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 42.52µs | +2.2% | +37.9% ⚠︎ | 27.50µs | 72.37µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 43.60µs | -0.3% | +32.7% ⚠︎ | 29.70µs | 70.31µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 79.42µs | -22.3% | +44.8% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.370ms | +31.9% | +31.8% ⚠︎ | 793.40µs | 1.770ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
