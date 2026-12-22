## aui-perf nightly record

_110 points · 2026-09-03T05:27:14.273Z to 2026-12-22T04:29:10.740Z · latest runner: AMD EPYC 9V45 96-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 374.48µs | -28.3% | -21.3% ⚠︎ | 374.48µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 607.76µs | -24.8% | -15.9% ⚠︎ | 607.76µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 12.67µs | -64.6% | -64.1% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 139.90µs | -60.5% | -62.2% ⚠︎ | 139.90µs | 664.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.154ms | -60.5% | -63.0% ⚠︎ | 2.154ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 60.39µs | -60.7% | -60.7% ⚠︎ | 60.39µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 539.12µs | -61.2% | -62.4% ⚠︎ | 539.12µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.150ms | -61.1% | -61.3% ⚠︎ | 2.150ms | 10.423ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 4.61µs | -25.5% | -19.3% ⚠︎ | 4.61µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 37.52µs | -26.5% | -20.8% ⚠︎ | 37.52µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 146.14µs | -27.4% | -20.6% ⚠︎ | 146.14µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 47.34µs | -23.8% | -3.6% | 47.34µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 25.72µs | -22.2% | -3.4% | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 29.74µs | -13.7% | +3.0% | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 152.76µs | -22.7% | -4.1% | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 38.22µs | -21.9% | -5.5% | 38.22µs | 73.54µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 366.67µs | -33.3% | -12.2% ⚠︎ | 366.67µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 5.60µs | -17.9% | +2.2% | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 45.52µs | -12.2% | -4.6% | 45.52µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 330.73µs | -21.0% | -13.3% ⚠︎ | 330.73µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 2.929ms | -17.7% | -12.7% ⚠︎ | 2.929ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 11.579ms | -16.2% | -16.1% ⚠︎ | 11.579ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 1.489ms | -39.6% | -28.6% ⚠︎ | 1.489ms | 4.387ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 55.778ms | -10.1% | -23.0% ⚠︎ | 55.778ms | 110.796ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 8.314ms | -31.4% | -35.2% ⚠︎ | 8.314ms | 20.271ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 141.42µs | -16.9% | -27.5% ⚠︎ | 141.42µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.344ms | -15.5% | -29.4% ⚠︎ | 1.344ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 5.311ms | -14.8% | -29.9% ⚠︎ | 5.311ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 151.45µs | -17.7% | +2.9% | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.156ms | -44.5% | +30.4% ⚠︎ | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 35.52µs | -26.1% | -1.6% | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 367.95µs | -22.7% | +0.1% | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.015ms | -20.9% | +0.5% | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 54.32µs | -16.4% | +32.4% ⚠︎ | 46.23µs | 117.67µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 556.91µs | -14.9% | +33.4% ⚠︎ | 475.20µs | 1.207ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.087ms | -12.6% | +41.6% ⚠︎ | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 31.60µs | +3.4% | +46.5% ⚠︎ | 22.37µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 308.54µs | +5.2% | +50.0% ⚠︎ | 217.08µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.613ms | +1.4% | +45.7% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.15µs | -14.2% | -4.1% | 0.15µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.25µs | -18.5% | -7.0% | 0.25µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.39µs | -11.4% | -11.0% ⚠︎ | 1.39µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.56µs | +33.7% | +45.9% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.92µs | +14.0% | +69.7% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 27.27µs | +17.2% | +77.9% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 83.01µs | -26.8% | -12.8% ⚠︎ | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 438.77µs | -31.4% | -8.4% | 438.77µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 274.76µs |  |  | 274.76µs | 653.15µs | 4 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 125.30µs |  |  | 125.30µs | 281.25µs | 4 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 883.48µs | -55.1% | -37.7% ⚠︎ | 883.48µs | 2.835ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 97.02µs | -18.3% | -5.7% | 97.02µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 1.250ms | -50.9% | -33.5% ⚠︎ | 1.250ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 148.73µs |  |  | 148.73µs | 409.76µs | 4 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 210.57µs | -39.0% | -19.5% ⚠︎ | 210.57µs | 513.94µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 267.63µs | -46.1% | -29.6% ⚠︎ | 267.63µs | 730.35µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 1.794ms |  |  | 1.794ms | 4.282ms | 4 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 677.99µs |  |  | 677.99µs | 1.465ms | 4 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 3.422ms | -40.9% | -14.0% ⚠︎ | 3.422ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 435.71µs | -6.7% | -6.2% | 435.71µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 10.268ms | -29.6% | -8.0% | 10.268ms | 24.388ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 646.20µs |  |  | 646.20µs | 1.383ms | 4 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 1.898ms | -20.2% | +1.2% | 1.745ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.241ms | -30.2% | -15.2% ⚠︎ | 1.241ms | 2.818ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 1.519ms | -26.1% | -3.5% | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 1.661ms | -27.5% | +0.6% | 1.661ms | 3.353ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 10.894ms | -19.5% | -4.2% | 10.894ms | 22.210ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 12.129ms | -16.9% | -3.2% | 12.006ms | 23.301ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 849.84µs | -31.2% | +1.2% | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.484ms | -25.5% | -3.8% | 1.477ms | 3.205ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 5.465ms | -19.8% | -6.8% | 5.465ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.429ms | -6.5% | +21.5% ⚠︎ | 1.168ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.468ms | -24.9% | +24.8% ⚠︎ | 1.443ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 4.428ms | -27.4% | +56.0% ⚠︎ | 3.711ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 160.11µs | -22.8% | -19.6% ⚠︎ | 160.11µs | 339.09µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.377ms | -21.0% | -19.8% ⚠︎ | 1.377ms | 2.895ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 155.581ms | -17.4% | -3.0% | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 7.175ms | -10.7% | -17.2% ⚠︎ | 7.175ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.23µs | +2.5% | -2.2% | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.38µs | +0.1% | -13.5% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 18.57µs | -30.6% | -7.3% | 17.73µs | 47.46µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.54µs | -3.8% | -5.4% | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 12.73µs | -18.7% | -13.6% ⚠︎ | 12.73µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 44.35µs | -3.5% | -5.8% | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 149.86µs | -17.3% | -25.7% ⚠︎ | 149.86µs | 347.79µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 41.01µs |  |  | 41.01µs | 151.08µs | 5 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 182.91µs |  |  | 182.91µs | 401.78µs | 5 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 3.095ms | -31.3% | -29.2% ⚠︎ | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 21.205ms | -16.0% | -31.3% ⚠︎ | 21.205ms | 47.566ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 314.967ms | -1.2% | -14.3% ⚠︎ | 281.437ms | 489.768ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 241.82µs | -34.4% | -4.7% | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 329.11µs | -50.8% | -25.9% ⚠︎ | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 1.239ms | -61.9% | -53.6% ⚠︎ | 1.239ms | 5.257ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 246.77µs | -34.6% | -8.6% | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 652.80µs | -50.0% | -19.7% ⚠︎ | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 5.864ms | -34.2% | -56.4% ⚠︎ | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 215.51µs | -37.9% | -14.0% ⚠︎ | 215.51µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 385.29µs | -60.4% | -29.8% ⚠︎ | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 2.977ms | -52.6% | -59.7% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 109.06µs | -36.3% | -11.9% ⚠︎ | 109.06µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 153.31µs | -60.7% | -40.8% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 844.12µs | -66.5% | -50.7% ⚠︎ | 844.12µs | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 11.61µs | -24.4% | +16.8% ⚠︎ | 10.79µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 20.15µs | -23.3% | -1.2% | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 126.79µs | -38.4% | -11.1% ⚠︎ | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 298.90µs | -37.2% | -7.0% | 298.90µs | 797.64µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 487.23µs | -52.0% | -7.7% | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 3.213ms | -49.5% | -66.1% ⚠︎ | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 80.56µs | -49.0% | -44.9% ⚠︎ | 80.56µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 732.45µs | -48.6% | -44.6% ⚠︎ | 732.45µs | 2.345ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 366.32µs | -48.6% | -44.9% ⚠︎ | 366.32µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 150.21µs | -14.2% | -16.8% ⚠︎ | 150.21µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.345ms | -14.0% | -15.2% ⚠︎ | 1.345ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 681.29µs | -14.0% | -14.4% ⚠︎ | 681.29µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 174.62µs | -26.4% | -8.0% | 174.62µs | 359.71µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 10.581ms | -36.3% | -31.1% ⚠︎ | 10.581ms | 27.110ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 262.082ms | -59.4% | -34.1% ⚠︎ | 262.082ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 111.89µs | -11.8% | -17.2% ⚠︎ | 111.89µs | 242.90µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 932.02µs | -11.6% | -18.0% ⚠︎ | 932.02µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 480.47µs | -10.1% | -15.1% ⚠︎ | 480.47µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 103.19µs | -35.2% | -1.2% | 95.01µs | 211.62µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 481.76µs | -34.6% | +2.9% | 437.70µs | 989.61µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 113.24µs | -30.8% | -3.7% | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 524.57µs | -29.1% | +0.1% | 470.30µs | 1.067ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 1.806ms | -18.5% | -8.5% | 1.806ms | 3.804ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 1.832ms | -18.1% | -9.1% | 1.832ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 1.781ms | -17.2% | -8.8% | 1.781ms | 3.783ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 1.728ms | -18.8% | -12.9% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.111ms | -20.9% | -9.2% | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 1.768ms | -15.4% | -2.4% | 1.768ms | 3.488ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 1.644ms | -19.8% | -6.5% | 1.644ms | 3.473ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 138.21µs | -26.2% | -10.6% ⚠︎ | 138.21µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 77.60µs | -16.4% | -7.2% | 77.60µs | 150.58µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 916.33µs | -18.1% | -3.7% | 913.66µs | 1.854ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.229ms | -27.1% | +25.2% ⚠︎ | 1.124ms | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.430ms | -25.1% | +34.3% ⚠︎ | 1.212ms | 3.214ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 34.83µs | -16.2% | +19.5% ⚠︎ | 27.50µs | 68.12µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 37.02µs | -12.0% | +19.5% ⚠︎ | 29.70µs | 68.00µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 80.01µs | -20.7% | +98.5% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 793.40µs | -21.4% | -0.6% | 793.40µs | 1.645ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
