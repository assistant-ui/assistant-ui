## aui-perf nightly record

_117 points · 2026-09-03T05:27:14.273Z to 2026-12-29T04:40:21.671Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 600.17µs | +60.3% | +8.7% | 374.48µs | 848.39µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 945.86µs | +55.6% | +18.9% ⚠︎ | 607.76µs | 1.248ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 17.98µs | +41.8% | -45.2% ⚠︎ | 12.67µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 193.52µs | +38.3% | -45.7% ⚠︎ | 128.33µs | 663.22µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.979ms | +38.3% | -46.0% ⚠︎ | 1.988ms | 10.490ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 80.78µs | +33.8% | -46.7% ⚠︎ | 55.16µs | 284.50µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 741.36µs | +37.5% | -45.9% ⚠︎ | 497.60µs | 2.612ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.962ms | +37.8% | -46.7% ⚠︎ | 1.990ms | 10.307ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 7.23µs | +56.8% | +14.4% ⚠︎ | 4.61µs | 10.10µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 59.73µs | +59.2% | +12.5% ⚠︎ | 37.52µs | 84.46µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 237.50µs | +62.5% | +12.5% ⚠︎ | 146.14µs | 337.49µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 86.64µs | +83.0% | +59.1% ⚠︎ | 47.34µs | 139.90µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 51.66µs | +100.8% | +67.9% ⚠︎ | 25.72µs | 96.41µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 53.12µs | +78.6% | +65.3% ⚠︎ | 29.37µs | 90.49µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 250.58µs | +64.0% | +27.6% ⚠︎ | 152.76µs | 352.91µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 60.76µs | +59.0% | +30.8% ⚠︎ | 38.22µs | 72.49µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 509.77µs | +39.0% | +7.0% | 366.67µs | 800.11µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 7.83µs | +39.9% | +26.2% ⚠︎ | 5.60µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 63.46µs | +39.4% | +26.0% ⚠︎ | 45.52µs | 86.08µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 512.85µs | +55.1% | +18.3% ⚠︎ | 330.73µs | 740.33µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.359ms | +48.8% | +19.0% ⚠︎ | 2.929ms | 5.998ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 17.377ms | +50.1% | +21.5% ⚠︎ | 11.579ms | 23.471ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.207ms | +48.2% | -10.0% | 1.489ms | 3.771ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 75.762ms | +35.8% | +20.6% ⚠︎ | 51.670ms | 100.257ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 11.100ms | +33.5% | -6.8% | 8.314ms | 18.171ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 216.89µs | +53.4% | +5.7% | 141.42µs | 307.89µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.110ms | +57.0% | +6.8% | 1.319ms | 2.879ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 8.415ms | +58.4% | +5.1% | 5.205ms | 11.470ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 227.85µs | +50.4% | +12.0% ⚠︎ | 141.42µs | 295.01µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.017ms | +74.5% | +54.0% ⚠︎ | 1.030ms | 2.541ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 54.61µs | +53.8% | +29.7% ⚠︎ | 35.52µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 555.46µs | +51.0% | +32.1% ⚠︎ | 363.14µs | 786.06µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.946ms | +46.2% | +29.3% ⚠︎ | 2.015ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 87.54µs | +61.2% | +64.7% ⚠︎ | 46.23µs | 118.93µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 882.49µs | +58.5% | +66.8% ⚠︎ | 475.20µs | 1.223ms | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.600ms | +49.0% | +62.1% ⚠︎ | 2.615ms | 6.404ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 48.82µs | +54.5% | +77.1% ⚠︎ | 22.37µs | 69.09µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 472.21µs | +53.0% | +80.2% ⚠︎ | 217.08µs | 670.41µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.474ms | +53.4% | +74.5% ⚠︎ | 1.147ms | 3.495ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.22µs | +50.3% | +23.4% ⚠︎ | 0.15µs | 0.28µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.37µs | +48.5% | +20.8% ⚠︎ | 0.25µs | 0.48µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.19µs | +56.9% | +38.5% ⚠︎ | 1.39µs | 2.52µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.76µs | +36.6% | +96.2% ⚠︎ | 0.34µs | 0.98µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.51µs | +54.5% | +94.4% ⚠︎ | 1.97µs | 6.56µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 41.85µs | +53.5% | +111.2% ⚠︎ | 17.88µs | 62.81µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 113.17µs | +36.3% | -1.8% | 83.01µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 596.68µs | +36.0% | -6.6% | 438.77µs | 869.87µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 464.15µs | +68.9% |  | 274.76µs | 676.46µs | 11 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 208.74µs | +66.6% |  | 125.30µs | 319.73µs | 11 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.603ms | +81.5% | -18.1% ⚠︎ | 883.48µs | 2.709ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 160.71µs | +65.6% | +36.2% ⚠︎ | 97.02µs | 207.23µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.121ms | +69.7% | -16.4% ⚠︎ | 1.250ms | 3.558ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 369.03µs | +148.1% |  | 148.73µs | 409.76µs | 11 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 333.82µs | +58.5% | -2.0% | 210.57µs | 511.12µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 386.64µs | +44.5% | -25.0% ⚠︎ | 267.63µs | 694.60µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 2.842ms | +58.5% |  | 1.794ms | 4.282ms | 11 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.069ms | +57.7% |  | 677.99µs | 1.589ms | 11 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.633ms | +64.6% | -2.9% | 3.422ms | 7.938ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 758.63µs | +74.1% | +62.6% ⚠︎ | 435.71µs | 981.87µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 15.693ms | +52.8% | +7.3% | 10.268ms | 24.376ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.037ms | +60.5% |  | 646.20µs | 1.431ms | 11 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.716ms | +43.1% | +16.1% ⚠︎ | 1.745ms | 3.890ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.842ms | +48.5% | +2.6% | 1.241ms | 2.715ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.392ms | +57.5% | +17.7% ⚠︎ | 1.519ms | 3.195ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.516ms | +51.4% | +12.8% ⚠︎ | 1.661ms | 3.320ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 17.046ms | +56.5% | +24.5% ⚠︎ | 10.894ms | 21.373ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 17.914ms | +47.7% | +21.0% ⚠︎ | 12.006ms | 22.595ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.124ms | +32.3% | -4.9% | 849.84µs | 1.670ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.225ms | +49.9% | +14.3% ⚠︎ | 1.477ms | 3.217ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.760ms | +42.0% | +18.3% ⚠︎ | 5.465ms | 10.372ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.566ms | +9.6% | -5.3% | 1.421ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.164ms | +47.5% | +12.5% ⚠︎ | 1.468ms | 2.936ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.796ms | +53.5% | +12.6% ⚠︎ | 3.966ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 247.77µs | +54.8% | +25.0% ⚠︎ | 160.11µs | 324.51µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.248ms | +63.2% | +38.7% ⚠︎ | 1.377ms | 2.861ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 222.271ms | +42.9% | +23.0% ⚠︎ | 155.581ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.805ms | +50.6% | +37.6% ⚠︎ | 7.175ms | 13.374ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.86µs | +50.8% | +53.9% ⚠︎ | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.35µs | +73.6% | +73.4% ⚠︎ | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 35.98µs | +93.8% | +41.3% ⚠︎ | 17.73µs | 45.82µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.83µs | +50.4% | +44.6% ⚠︎ | 4.37µs | 7.34µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 19.86µs | +56.0% | +29.6% ⚠︎ | 12.73µs | 24.27µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 72.28µs | +63.0% | +58.0% ⚠︎ | 42.54µs | 72.62µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 229.59µs | +53.2% | +19.4% ⚠︎ | 149.86µs | 329.73µs | 29 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 73.12µs | +78.3% |  | 41.01µs | 151.08µs | 12 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 209.69µs | +14.6% |  | 182.91µs | 401.78µs | 12 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.786ms | +54.6% | +12.7% ⚠︎ | 3.095ms | 7.326ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 29.016ms | +36.8% | +21.2% ⚠︎ | 21.205ms | 46.423ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 386.379ms | +22.7% | +26.1% ⚠︎ | 281.437ms | 482.261ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 518.39µs | +114.4% | +41.8% ⚠︎ | 229.90µs | 689.90µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 564.25µs | +71.4% | -8.1% | 329.11µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 1.766ms | +42.6% | -42.9% ⚠︎ | 1.239ms | 5.141ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 486.70µs | +97.2% | +30.8% ⚠︎ | 243.51µs | 645.76µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.012ms | +55.1% | -9.7% | 652.80µs | 1.669ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 12.246ms | +108.8% | +49.3% ⚠︎ | 5.864ms | 17.579ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 465.47µs | +116.0% | +43.0% ⚠︎ | 215.51µs | 658.29µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 725.28µs | +88.2% | -14.0% ⚠︎ | 385.29µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.487ms | +84.3% | -2.7% | 2.977ms | 13.630ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 244.93µs | +124.6% | +64.5% ⚠︎ | 109.06µs | 352.94µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 313.91µs | +104.8% | -15.1% ⚠︎ | 153.31µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.400ms | +65.8% | -50.0% ⚠︎ | 844.12µs | 3.430ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 18.47µs | +59.1% | +21.1% ⚠︎ | 11.61µs | 39.06µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 32.10µs | +59.3% | +21.4% ⚠︎ | 20.15µs | 52.95µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 202.33µs | +59.6% | +1.1% | 126.79µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 539.75µs | +80.6% | +14.3% ⚠︎ | 298.90µs | 871.44µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 807.35µs | +65.7% | -8.2% | 487.23µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.903ms | +83.7% | -3.0% | 3.213ms | 14.455ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 119.31µs | +48.1% | -24.9% ⚠︎ | 80.56µs | 265.98µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.080ms | +47.4% | -23.3% ⚠︎ | 732.45µs | 2.327ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 549.11µs | +49.9% | -23.6% ⚠︎ | 366.32µs | 1.175ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 216.44µs | +44.1% | +23.5% ⚠︎ | 150.21µs | 310.09µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.968ms | +46.3% | +26.6% ⚠︎ | 1.345ms | 2.729ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 985.72µs | +44.7% | +26.1% ⚠︎ | 681.29µs | 1.355ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 255.88µs | +46.5% | +5.0% | 174.62µs | 371.19µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.614ms | +57.0% | +1.3% | 10.581ms | 25.723ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 242.617ms | -7.4% | -62.3% ⚠︎ | 242.617ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 165.35µs | +47.8% | +26.2% ⚠︎ | 110.49µs | 233.16µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.398ms | +50.0% | +30.4% ⚠︎ | 927.37µs | 1.958ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 713.68µs | +48.5% | +32.1% ⚠︎ | 472.83µs | 984.63µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 167.55µs | +62.4% | +8.0% | 95.01µs | 210.93µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 807.85µs | +67.7% | +16.7% ⚠︎ | 437.70µs | 999.85µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 187.62µs | +65.7% | +14.0% ⚠︎ | 105.23µs | 239.14µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 867.60µs | +65.4% | +17.4% ⚠︎ | 470.30µs | 1.071ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.652ms | +46.8% | +19.9% ⚠︎ | 1.806ms | 3.772ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.735ms | +49.3% | +21.3% ⚠︎ | 1.832ms | 3.724ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.648ms | +48.7% | +21.7% ⚠︎ | 1.781ms | 3.645ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.720ms | +57.4% | +28.1% ⚠︎ | 1.728ms | 3.839ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.612ms | +45.0% | +13.4% ⚠︎ | 1.111ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.507ms | +41.8% | +17.6% ⚠︎ | 1.768ms | 3.440ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.545ms | +54.7% | +16.1% ⚠︎ | 1.644ms | 3.453ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 224.03µs | +62.1% | +26.6% ⚠︎ | 138.21µs | 298.49µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 107.01µs | +37.9% | +12.4% ⚠︎ | 77.60µs | 147.87µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.300ms | +41.9% | +17.0% ⚠︎ | 913.66µs | 1.775ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.840ms | +49.7% | +51.0% ⚠︎ | 1.124ms | 2.613ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.315ms | +62.0% | +80.3% ⚠︎ | 1.212ms | 3.336ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 36.68µs | +5.3% | +22.0% ⚠︎ | 27.50µs | 72.37µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 39.46µs | +6.6% | +21.8% ⚠︎ | 29.70µs | 70.31µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 64.36µs | -19.6% | +37.7% ⚠︎ | 41.08µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.122ms | +41.4% | +12.1% ⚠︎ | 793.40µs | 1.770ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
