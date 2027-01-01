## aui-perf nightly record

_120 points · 2026-09-03T05:27:14.273Z to 2027-01-01T04:31:31.449Z · latest runner: AMD EPYC 7763 64-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 723.09µs | +45.9% | +3.6% | 374.48µs | 848.39µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.120ms | +47.5% | +8.1% | 607.76µs | 1.248ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 23.55µs | +81.4% | -46.0% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 248.89µs | +90.9% | -50.3% ⚠︎ | 128.33µs | 663.22µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 3.840ms | +88.8% | -50.7% ⚠︎ | 1.988ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 108.68µs | +92.6% | -48.2% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 970.88µs | +90.8% | -51.8% ⚠︎ | 497.60µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 3.858ms | +89.9% | -50.1% ⚠︎ | 1.990ms | 10.307ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.11µs | +43.3% | -1.8% | 4.61µs | 10.10µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 73.18µs | +55.2% | +4.6% | 37.52µs | 84.46µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 290.74µs | +52.3% | +6.8% | 146.14µs | 337.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 144.24µs | +120.8% | +75.4% ⚠︎ | 47.34µs | 144.24µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 99.66µs | +194.9% | +120.0% ⚠︎ | 25.72µs | 99.66µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 92.48µs | +154.0% | +109.7% ⚠︎ | 29.37µs | 92.48µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 363.69µs | +76.6% | +43.3% ⚠︎ | 152.76µs | 363.69µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 73.44µs | +42.1% | +38.8% ⚠︎ | 38.22µs | 73.44µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 821.40µs | +78.7% | +62.7% ⚠︎ | 366.67µs | 821.40µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 10.86µs | +59.0% | +44.8% ⚠︎ | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 87.32µs | +65.5% | +42.6% ⚠︎ | 45.52µs | 87.32µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 684.80µs | +84.8% | +17.2% ⚠︎ | 330.73µs | 740.33µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 5.290ms | +66.2% | +6.1% | 2.929ms | 5.998ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 21.098ms | +67.8% | +7.5% | 11.579ms | 23.471ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 3.079ms | +60.6% | +7.3% | 1.489ms | 3.771ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 87.088ms | +56.0% | +2.1% | 51.670ms | 100.257ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 13.490ms | +41.3% | -6.0% | 8.314ms | 18.171ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 265.52µs | +81.2% | -6.6% | 141.42µs | 307.89µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.489ms | +85.3% | -9.9% | 1.319ms | 2.879ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.837ms | +84.6% | -10.5% ⚠︎ | 5.205ms | 11.470ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 288.23µs | +30.5% | +29.1% ⚠︎ | 141.42µs | 295.01µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.498ms | +13.0% | +60.6% ⚠︎ | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 76.23µs | +59.4% | +52.2% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 764.08µs | +64.8% | +50.6% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 4.050ms | +58.5% | +51.1% ⚠︎ | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 122.13µs | +52.9% | +108.3% ⚠︎ | 46.23µs | 122.13µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 1.249ms | +58.3% | +109.8% ⚠︎ | 475.20µs | 1.249ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 6.591ms | +54.5% | +112.1% ⚠︎ | 2.615ms | 6.591ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 66.40µs | +48.7% | +116.0% ⚠︎ | 22.37µs | 69.09µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 661.18µs | +55.5% | +125.2% ⚠︎ | 217.08µs | 670.41µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 3.457ms | +51.5% | +117.1% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.28µs | +56.9% | +30.1% ⚠︎ | 0.15µs | 0.28µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.47µs | +54.7% | +23.5% ⚠︎ | 0.25µs | 0.48µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.50µs | +56.9% | +18.5% ⚠︎ | 1.39µs | 2.52µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.98µs | +76.1% | +104.3% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 6.41µs | +59.6% | +156.4% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 61.12µs | +58.0% | +167.6% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 147.03µs | +30.5% | +30.7% ⚠︎ | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 852.66µs | +33.9% | +47.4% ⚠︎ | 438.77µs | 869.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 711.72µs | +56.4% |  | 274.76µs | 711.72µs | 14 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 314.48µs | +47.1% |  | 125.30µs | 319.73µs | 14 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.072ms | +57.3% | -2.0% | 883.48µs | 2.709ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 206.83µs | +77.1% | +28.4% ⚠︎ | 97.02µs | 207.23µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.763ms | +49.6% | +0.5% | 1.250ms | 3.558ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 468.12µs | +105.4% |  | 148.73µs | 468.12µs | 14 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 432.21µs | +55.3% | +10.7% ⚠︎ | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 556.61µs | +49.2% | +10.8% ⚠︎ | 267.63µs | 694.60µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 4.259ms | +50.9% |  | 1.794ms | 4.282ms | 14 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.581ms | +46.1% |  | 677.99µs | 1.589ms | 14 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 7.935ms | +57.5% | +40.3% ⚠︎ | 3.422ms | 7.938ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 931.58µs | +97.9% | +22.1% ⚠︎ | 435.71µs | 981.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 24.634ms | +62.3% | +51.1% ⚠︎ | 10.268ms | 24.634ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.444ms | +67.3% |  | 646.20µs | 1.444ms | 14 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.668ms | +53.9% | +34.0% ⚠︎ | 1.745ms | 3.890ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.606ms | +52.9% | +34.6% ⚠︎ | 1.241ms | 2.715ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 3.231ms | +56.4% | +36.2% ⚠︎ | 1.519ms | 3.231ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.388ms | +46.3% | +38.0% ⚠︎ | 1.661ms | 3.388ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 21.983ms | +58.8% | +30.7% ⚠︎ | 10.894ms | 21.983ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 22.934ms | +52.8% | +28.2% ⚠︎ | 12.006ms | 22.934ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.697ms | +39.6% | +53.0% ⚠︎ | 849.84µs | 1.697ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 3.238ms | +61.9% | +46.1% ⚠︎ | 1.477ms | 3.238ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 10.800ms | +51.0% | +45.8% ⚠︎ | 5.465ms | 10.800ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.828ms | +16.6% | +14.6% ⚠︎ | 1.421ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.956ms | +46.8% | +39.5% ⚠︎ | 1.468ms | 2.956ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 9.125ms | +47.4% | +38.5% ⚠︎ | 3.966ms | 9.125ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 331.83µs | +62.9% | +35.2% ⚠︎ | 160.11µs | 331.83µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.910ms | +64.4% | +39.3% ⚠︎ | 1.377ms | 2.910ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 309.584ms | +57.4% | +46.1% ⚠︎ | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 12.847ms | +43.8% | +24.4% ⚠︎ | 7.175ms | 13.374ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 2.35µs | +87.2% | +30.3% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.64µs | +78.2% | +8.3% | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 38.89µs | +44.1% | +10.1% ⚠︎ | 17.73µs | 45.82µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.43µs | +36.2% | -12.1% ⚠︎ | 4.37µs | 7.34µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.89µs | +34.3% | +7.6% | 12.73µs | 24.27µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 62.62µs | +36.5% | -13.5% ⚠︎ | 42.54µs | 72.62µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 274.32µs | +47.9% | +17.5% ⚠︎ | 149.86µs | 329.73µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 138.06µs | +152.1% |  | 41.01µs | 151.08µs | 15 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 281.02µs | +7.2% |  | 182.91µs | 401.78µs | 15 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 7.413ms | +74.0% | +62.8% ⚠︎ | 3.095ms | 7.413ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 46.060ms | +84.9% | +54.5% ⚠︎ | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 493.196ms | +54.5% | +31.3% ⚠︎ | 281.437ms | 493.196ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 667.87µs | +84.6% | +38.2% ⚠︎ | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 869.63µs | +46.5% | +12.7% ⚠︎ | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.586ms | +11.2% | -21.0% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 677.05µs | +80.6% | +41.7% ⚠︎ | 243.51µs | 677.05µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.452ms | +32.4% | +28.1% ⚠︎ | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 16.545ms | +103.7% | +61.4% ⚠︎ | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 606.20µs | +66.3% | +26.8% ⚠︎ | 215.51µs | 658.29µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.032ms | +16.2% | +15.6% ⚠︎ | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 10.166ms | +99.9% | +54.1% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 349.23µs | +118.3% | +31.3% ⚠︎ | 109.06µs | 352.94µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 434.59µs | +57.7% | -1.8% | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.800ms | +5.3% | -37.6% ⚠︎ | 844.12µs | 3.430ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 39.03µs | +152.5% | +101.8% ⚠︎ | 11.61µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 52.77µs | +98.4% | +62.9% ⚠︎ | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 279.11µs | +39.7% | +30.1% ⚠︎ | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 806.88µs | +52.8% | +57.7% ⚠︎ | 298.90µs | 871.44µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.124ms | +21.8% | +25.2% ⚠︎ | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 7.617ms | +47.7% | +23.6% ⚠︎ | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 150.57µs | +79.3% | -23.4% ⚠︎ | 80.56µs | 265.98µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.314ms | +72.6% | -24.1% ⚠︎ | 732.45µs | 2.327ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 654.19µs | +69.6% | -25.2% ⚠︎ | 366.32µs | 1.175ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 271.33µs | +72.7% | +12.4% ⚠︎ | 150.21µs | 310.09µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.366ms | +69.6% | +11.8% ⚠︎ | 1.345ms | 2.729ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.190ms | +66.5% | +11.6% ⚠︎ | 681.29µs | 1.355ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 356.03µs | +52.3% | +33.7% ⚠︎ | 174.62µs | 371.19µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 20.315ms | +44.4% | -0.4% | 10.581ms | 25.723ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 465.504ms | +21.7% | +0.4% | 242.617ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 211.84µs | +84.5% | +13.2% ⚠︎ | 110.49µs | 233.16µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.639ms | +73.8% | +6.0% | 927.37µs | 1.958ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 845.94µs | +74.2% | +7.0% | 472.83µs | 984.63µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 212.76µs | +42.8% | +33.0% ⚠︎ | 95.01µs | 212.76µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 1.008ms | +41.2% | +37.2% ⚠︎ | 437.70µs | 1.029ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 240.00µs | +45.3% | +34.7% ⚠︎ | 105.23µs | 240.00µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 1.084ms | +39.6% | +36.2% ⚠︎ | 470.30µs | 1.084ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.760ms | +61.9% | +43.1% ⚠︎ | 1.806ms | 3.772ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.828ms | +61.4% | +43.4% ⚠︎ | 1.832ms | 3.828ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.603ms | +55.2% | +39.2% ⚠︎ | 1.781ms | 3.645ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.922ms | +81.1% | +47.7% ⚠︎ | 1.728ms | 3.922ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.186ms | +50.0% | +29.5% ⚠︎ | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 3.274ms | +50.3% | +30.8% ⚠︎ | 1.768ms | 3.440ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 3.335ms | +58.6% | +31.8% ⚠︎ | 1.644ms | 3.453ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 269.27µs | +43.0% | +37.5% ⚠︎ | 138.21µs | 298.49µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 153.71µs | +66.1% | +42.8% ⚠︎ | 77.60µs | 153.71µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.747ms | +51.3% | +33.3% ⚠︎ | 913.66µs | 1.775ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.557ms | +50.1% | +82.0% ⚠︎ | 1.124ms | 2.613ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 3.344ms | +65.7% | +125.3% ⚠︎ | 1.212ms | 3.344ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 53.93µs | +28.4% | +43.0% ⚠︎ | 27.50µs | 72.37µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 54.42µs | +21.9% | +36.9% ⚠︎ | 29.70µs | 70.31µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 70.54µs | -31.5% | +33.8% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.590ms | +48.7% | +39.4% ⚠︎ | 793.40µs | 1.770ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
