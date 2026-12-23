## aui-perf nightly record

_111 points · 2026-09-03T05:27:14.273Z to 2026-12-23T04:30:55.477Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 614.60µs | +19.7% | +12.2% ⚠︎ | 374.48µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 951.12µs | +20.9% | +17.2% ⚠︎ | 607.76µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 18.19µs | -43.3% | -46.8% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 194.05µs | -43.9% | -46.7% ⚠︎ | 139.90µs | 664.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 3.019ms | -43.0% | -47.1% ⚠︎ | 2.154ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 82.13µs | -43.7% | -47.7% ⚠︎ | 60.39µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 748.73µs | -44.6% | -48.8% ⚠︎ | 539.12µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 3.006ms | -43.4% | -47.1% ⚠︎ | 2.150ms | 10.423ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 7.17µs | +18.3% | +14.4% ⚠︎ | 4.61µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 60.26µs | +19.4% | +14.4% ⚠︎ | 37.52µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 241.48µs | +21.9% | +15.8% ⚠︎ | 146.14µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 87.91µs | +54.0% | +49.6% ⚠︎ | 47.34µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 51.02µs | +59.4% | +66.2% ⚠︎ | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 52.22µs | +59.8% | +64.8% ⚠︎ | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 251.61µs | +35.1% | +25.6% ⚠︎ | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 61.43µs | +33.5% | +30.2% ⚠︎ | 38.22µs | 73.54µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 507.27µs | +17.6% | +6.1% | 366.67µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 7.78µs | +21.2% | +19.6% ⚠︎ | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 63.76µs | +26.5% | +22.9% ⚠︎ | 45.52µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 527.23µs | +28.1% | +18.0% ⚠︎ | 330.73µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.525ms | +29.3% | +21.0% ⚠︎ | 2.929ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 18.024ms | +33.3% | +24.6% ⚠︎ | 11.579ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.286ms | +2.6% | -11.6% ⚠︎ | 1.489ms | 4.387ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 77.363ms | +34.5% | +22.1% ⚠︎ | 55.778ms | 110.796ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 11.475ms | +0.6% | -5.0% | 8.314ms | 20.271ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 215.55µs | +27.7% | +3.1% | 141.42µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.105ms | +33.6% | +5.2% | 1.344ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 8.350ms | +34.5% | +3.5% | 5.311ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 229.66µs | +23.6% | +30.3% ⚠︎ | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.070ms | +3.5% | +8.4% | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 54.94µs | +18.3% | +28.3% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 553.85µs | +20.9% | +29.8% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.960ms | +19.6% | +27.1% ⚠︎ | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 88.09µs | +36.1% | +65.1% ⚠︎ | 46.23µs | 117.67µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 885.48µs | +37.8% | +63.3% ⚠︎ | 475.20µs | 1.207ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.582ms | +33.6% | +59.6% ⚠︎ | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 48.98µs | +61.9% | +76.1% ⚠︎ | 22.37µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 476.65µs | +62.8% | +81.6% ⚠︎ | 217.08µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.498ms | +61.6% | +74.7% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.21µs | +25.6% | +20.4% ⚠︎ | 0.15µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.37µs | +22.9% | +16.3% ⚠︎ | 0.25µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.21µs | +42.0% | +39.1% ⚠︎ | 1.39µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.75µs | +87.4% | +96.6% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.69µs | +83.7% | +99.6% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 44.07µs | +89.5% | +121.8% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 113.85µs | +2.8% | +0.5% | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 606.09µs | -4.1% | -7.7% | 438.77µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 467.18µs |  |  | 274.76µs | 653.15µs | 5 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 213.34µs |  |  | 125.30µs | 281.25µs | 5 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.606ms | -18.1% | -18.8% ⚠︎ | 883.48µs | 2.835ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 160.62µs | +35.6% | +35.0% ⚠︎ | 97.02µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.124ms | -15.8% | -17.3% ⚠︎ | 1.250ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 369.33µs |  |  | 148.73µs | 409.76µs | 5 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 334.33µs | +1.4% | -4.6% | 210.57µs | 513.94µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 377.40µs | -21.9% | -27.2% ⚠︎ | 267.63µs | 730.35µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 2.944ms |  |  | 1.794ms | 4.282ms | 5 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.099ms |  |  | 677.99µs | 1.465ms | 5 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.639ms | -2.2% | -2.8% | 3.422ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 761.95µs | +58.6% | +57.2% ⚠︎ | 435.71µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 15.770ms | +12.1% | +7.7% | 10.268ms | 24.388ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.069ms |  |  | 646.20µs | 1.383ms | 5 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.712ms | +17.6% | +15.0% ⚠︎ | 1.745ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.849ms | +5.5% | +2.0% | 1.241ms | 2.818ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.403ms | +19.1% | +20.7% ⚠︎ | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.532ms | +15.3% | +14.9% ⚠︎ | 1.661ms | 3.353ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 17.139ms | +25.9% | +28.7% ⚠︎ | 10.894ms | 22.210ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 18.221ms | +24.1% | +23.8% ⚠︎ | 12.006ms | 23.301ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.122ms | -3.3% | -2.4% | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.216ms | +15.4% | +14.6% ⚠︎ | 1.477ms | 3.205ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.762ms | +18.5% | +18.8% ⚠︎ | 5.465ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.548ms | -4.1% | +14.8% ⚠︎ | 1.168ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.118ms | +9.3% | +46.7% ⚠︎ | 1.444ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.838ms | +15.5% | +84.3% ⚠︎ | 3.823ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 245.06µs | +38.4% | +19.6% ⚠︎ | 160.11µs | 339.09µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.189ms | +45.5% | +28.7% ⚠︎ | 1.377ms | 2.895ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 224.543ms | +20.8% | +22.2% ⚠︎ | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.360ms | +31.8% | +24.2% ⚠︎ | 7.175ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.85µs | +58.0% | +50.4% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.41µs | +74.8% | +68.7% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 35.88µs | +42.3% | +36.6% ⚠︎ | 17.73µs | 47.46µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.43µs | +36.7% | +36.5% ⚠︎ | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.30µs | +33.9% | +29.9% ⚠︎ | 12.73µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 72.50µs | +58.6% | +57.9% ⚠︎ | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 232.19µs | +31.4% | +26.7% ⚠︎ | 149.86µs | 347.79µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 85.31µs |  |  | 41.01µs | 151.08µs | 6 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 304.40µs |  |  | 182.91µs | 401.78µs | 6 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.829ms | +20.7% | +9.5% | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 29.268ms | +26.1% | +18.0% ⚠︎ | 21.205ms | 47.566ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 389.560ms | +37.8% | +24.2% ⚠︎ | 281.437ms | 489.768ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 461.31µs | +22.3% | +22.3% ⚠︎ | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 624.25µs | +1.5% | -11.6% ⚠︎ | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.185ms | -25.0% | -36.0% ⚠︎ | 1.239ms | 5.257ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 487.94µs | +41.9% | +21.0% ⚠︎ | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.096ms | -4.0% | -3.6% | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 10.962ms | +38.0% | +42.2% ⚠︎ | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 415.64µs | +27.7% | +25.2% ⚠︎ | 215.51µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 753.92µs | -15.3% | -14.8% ⚠︎ | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 6.184ms | +7.5% | +10.3% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 229.62µs | +53.1% | +40.1% ⚠︎ | 109.06µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 303.28µs | -14.4% | -19.2% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.316ms | -45.3% | -45.1% ⚠︎ | 844.12µs | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 19.19µs | +30.4% | +77.8% ⚠︎ | 11.19µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 33.01µs | +27.8% | +45.8% ⚠︎ | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 197.85µs | +7.7% | -1.9% | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 541.19µs | +4.3% | +31.9% ⚠︎ | 298.90µs | 797.64µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 817.36µs | -13.5% | -10.0% | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 7.276ms | +22.2% | +21.3% ⚠︎ | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 118.59µs | -19.6% | -23.1% ⚠︎ | 80.56µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.072ms | -19.9% | -24.4% ⚠︎ | 732.45µs | 2.345ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 541.31µs | -19.6% | -23.7% ⚠︎ | 366.32µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 218.62µs | +31.8% | +25.0% ⚠︎ | 150.21µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.984ms | +34.1% | +30.0% ⚠︎ | 1.345ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 995.80µs | +32.1% | +27.8% ⚠︎ | 681.29µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 256.24µs | +11.3% | +3.9% | 174.62µs | 359.71µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.686ms | +3.9% | +0.4% | 10.581ms | 27.110ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 256.575ms | -59.5% | -61.0% ⚠︎ | 256.575ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 167.62µs | +37.2% | +30.5% ⚠︎ | 111.89µs | 242.90µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.406ms | +37.6% | +34.2% ⚠︎ | 932.02µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 712.07µs | +35.4% | +32.3% ⚠︎ | 480.47µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 168.91µs | +20.9% | +12.6% ⚠︎ | 95.01µs | 211.62µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 813.65µs | +22.9% | +17.9% ⚠︎ | 437.70µs | 989.61µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 189.39µs | +26.5% | +19.7% ⚠︎ | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 873.33µs | +24.7% | +20.6% ⚠︎ | 470.30µs | 1.067ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.683ms | +23.1% | +4.9% | 1.806ms | 3.804ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.723ms | +23.0% | +3.7% | 1.832ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.635ms | +22.0% | +3.5% | 1.781ms | 3.783ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.735ms | +31.5% | +26.2% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.627ms | +20.2% | -3.1% | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.560ms | +22.2% | +13.9% ⚠︎ | 1.768ms | 3.488ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.505ms | +24.0% | +11.5% ⚠︎ | 1.644ms | 3.473ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 222.05µs | +43.8% | -0.1% | 138.21µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 108.14µs | +16.8% | +13.0% ⚠︎ | 77.60µs | 150.58µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.319ms | +18.9% | +14.9% ⚠︎ | 913.66µs | 1.854ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.854ms | +15.1% | +49.2% ⚠︎ | 1.124ms | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.283ms | +23.9% | +74.0% ⚠︎ | 1.212ms | 3.214ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 49.41µs | +24.7% | +63.8% ⚠︎ | 27.50µs | 68.12µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 49.53µs | +24.7% | +48.8% ⚠︎ | 29.70µs | 68.00µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 113.58µs | +25.6% | +124.7% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.217ms | +20.2% | +26.8% ⚠︎ | 793.40µs | 1.645ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
