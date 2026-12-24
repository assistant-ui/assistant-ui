## aui-perf nightly record

_112 points · 2026-09-03T05:27:14.273Z to 2026-12-24T04:30:22.344Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 487.28µs | -9.8% | -42.5% ⚠︎ | 374.48µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 763.37µs | -5.9% | -39.1% ⚠︎ | 607.76µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 12.75µs | -63.3% | -76.6% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 129.18µs | -64.0% | -79.1% ⚠︎ | 129.18µs | 664.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.005ms | -63.6% | -79.1% ⚠︎ | 2.005ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 55.16µs | -63.5% | -79.6% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 501.42µs | -64.2% | -79.3% ⚠︎ | 501.42µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.002ms | -63.8% | -78.8% ⚠︎ | 2.002ms | 10.423ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 5.50µs | -12.4% | -43.2% ⚠︎ | 4.61µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 46.21µs | -12.1% | -46.4% ⚠︎ | 37.52µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 185.03µs | -9.9% | -45.9% ⚠︎ | 146.14µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 64.75µs | +4.7% | -53.2% ⚠︎ | 47.34µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 34.50µs | +0.6% | -58.3% ⚠︎ | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 36.40µs | +1.3% | -56.4% ⚠︎ | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 220.15µs | +5.3% | -31.5% ⚠︎ | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 48.45µs | -1.0% | -32.4% ⚠︎ | 38.22µs | 73.54µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 543.83µs | +18.4% | -16.5% ⚠︎ | 366.67µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.82µs | -0.4% | -31.2% ⚠︎ | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 51.92µs | -1.4% | -37.4% ⚠︎ | 45.52µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 371.76µs | -12.8% | -52.3% ⚠︎ | 330.73µs | 767.57µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.176ms | -12.6% | -48.4% ⚠︎ | 2.929ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 12.374ms | -12.3% | -49.1% ⚠︎ | 11.579ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 1.929ms | -27.7% | -56.0% ⚠︎ | 1.489ms | 4.099ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 51.670ms | -23.6% | -53.4% ⚠︎ | 51.670ms | 106.087ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 10.012ms | -16.4% | -50.6% ⚠︎ | 8.314ms | 18.744ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 144.03µs | -16.2% | -59.1% ⚠︎ | 141.42µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.347ms | -16.5% | -59.7% ⚠︎ | 1.344ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 5.285ms | -16.8% | -60.4% ⚠︎ | 5.285ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 223.16µs | +10.0% | -21.4% ⚠︎ | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.196ms | +11.3% | -7.6% | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 47.72µs | -0.9% | -31.6% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 470.43µs | -1.2% | -32.8% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.583ms | -0.3% | -30.5% ⚠︎ | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 79.60µs | +20.9% | -1.4% | 46.23µs | 117.67µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 795.66µs | +17.3% | -2.0% | 475.20µs | 1.207ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.301ms | +19.5% | +0.2% | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 44.82µs | +43.2% | +6.0% | 22.37µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 427.81µs | +41.2% | +1.7% | 217.08µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.295ms | +38.8% | +3.1% | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.18µs | +2.6% | -36.3% ⚠︎ | 0.15µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | +0.4% | -35.5% ⚠︎ | 0.25µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.58µs | +1.0% | -35.1% ⚠︎ | 1.39µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.56µs | +34.1% | -17.0% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 3.97µs | +56.1% | +13.8% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 38.89µs | +65.5% | +22.8% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 115.14µs | -1.6% | -20.0% ⚠︎ | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 668.06µs | -3.7% | -15.4% ⚠︎ | 438.77µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 465.81µs |  |  | 274.76µs | 653.15µs | 6 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 212.04µs |  |  | 125.30µs | 281.25µs | 6 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.380ms | -29.7% | -51.3% ⚠︎ | 883.48µs | 2.726ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 116.45µs | -2.2% | -43.9% ⚠︎ | 97.02µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 1.838ms | -27.8% | -52.9% ⚠︎ | 1.250ms | 3.682ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 295.64µs |  |  | 148.73µs | 409.76µs | 6 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 278.16µs | -20.7% | -45.9% ⚠︎ | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 371.98µs | -27.2% | -49.1% ⚠︎ | 267.63µs | 700.11µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 2.788ms |  |  | 1.794ms | 4.282ms | 6 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.057ms |  |  | 677.99µs | 1.465ms | 6 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.061ms | -12.8% | -32.0% ⚠︎ | 3.422ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 472.26µs | +1.3% | -49.3% ⚠︎ | 435.71µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.593ms | -2.0% | -40.2% ⚠︎ | 10.268ms | 24.376ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 873.20µs |  |  | 646.20µs | 1.383ms | 6 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.398ms | -1.3% | -36.0% ⚠︎ | 1.745ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.668ms | -8.0% | -40.8% ⚠︎ | 1.241ms | 2.774ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.073ms | -2.9% | -33.7% ⚠︎ | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.269ms | -3.0% | -32.3% ⚠︎ | 1.661ms | 3.320ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.668ms | -3.0% | -38.5% ⚠︎ | 10.894ms | 21.643ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.750ms | -4.4% | -36.7% ⚠︎ | 12.006ms | 22.763ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.232ms | -0.0% | -17.4% ⚠︎ | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.045ms | -1.3% | -33.6% ⚠︎ | 1.477ms | 3.205ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.004ms | +0.8% | -30.6% ⚠︎ | 5.465ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.568ms | +2.1% | +34.3% ⚠︎ | 1.186ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.034ms | +1.3% | +9.9% | 1.444ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.159ms | -2.3% | +28.7% ⚠︎ | 3.823ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 201.78µs | -1.9% | -40.0% ⚠︎ | 160.11µs | 339.09µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.755ms | -1.0% | -36.2% ⚠︎ | 1.377ms | 2.895ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 194.154ms | +3.5% | -35.4% ⚠︎ | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.446ms | +2.1% | -34.2% ⚠︎ | 7.175ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.29µs | +5.3% | -44.4% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.54µs | +1.1% | -40.2% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.29µs | +0.1% | -34.6% ⚠︎ | 17.73µs | 47.46µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.73µs | +0.1% | -26.4% ⚠︎ | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.49µs | -2.4% | -24.3% ⚠︎ | 12.73µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.95µs | +0.0% | -26.7% ⚠︎ | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 183.26µs | -2.5% | -35.3% ⚠︎ | 149.86µs | 347.79µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 53.61µs |  |  | 41.01µs | 151.08µs | 7 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 252.27µs |  |  | 182.91µs | 401.78µs | 7 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.562ms | -1.5% | -35.7% ⚠︎ | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 26.425ms | +1.8% | -44.4% ⚠︎ | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 334.998ms | +1.7% | -31.6% ⚠︎ | 281.437ms | 482.261ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 362.80µs | -7.8% | -42.8% ⚠︎ | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 582.17µs | -15.4% | -37.0% ⚠︎ | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.306ms | -31.8% | -56.1% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 351.57µs | -9.8% | -44.4% ⚠︎ | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.077ms | -15.5% | -26.6% ⚠︎ | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 8.310ms | -9.5% | -51.3% ⚠︎ | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 315.89µs | -17.6% | -46.4% ⚠︎ | 215.51µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 853.10µs | -21.5% | -21.5% ⚠︎ | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 4.857ms | -17.9% | -47.8% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 135.32µs | -20.1% | -58.0% ⚠︎ | 109.06µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 260.99µs | -39.8% | -51.1% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.484ms | -46.4% | -52.0% ⚠︎ | 844.12µs | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.25µs | +1.0% | -39.6% ⚠︎ | 11.19µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 25.98µs | -3.1% | -37.5% ⚠︎ | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 196.58µs | +0.9% | -26.5% ⚠︎ | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 530.83µs | -7.4% | -27.6% ⚠︎ | 298.90µs | 797.64µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 865.65µs | -19.8% | -24.1% ⚠︎ | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.011ms | -18.3% | -34.3% ⚠︎ | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 84.94µs | -45.0% | -67.8% ⚠︎ | 80.56µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 790.29µs | -44.2% | -64.8% ⚠︎ | 732.45µs | 2.345ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 386.75µs | -45.8% | -65.8% ⚠︎ | 366.32µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 161.31µs | -7.9% | -50.3% ⚠︎ | 150.21µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.480ms | -5.2% | -44.2% ⚠︎ | 1.345ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 731.66µs | -7.0% | -45.7% ⚠︎ | 681.29µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 234.77µs | -1.8% | -33.5% ⚠︎ | 174.62µs | 359.71µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 15.054ms | -9.2% | -44.5% ⚠︎ | 10.581ms | 26.008ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 327.839ms | -52.8% | -51.6% ⚠︎ | 256.575ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 114.83µs | -8.0% | -52.7% ⚠︎ | 111.89µs | 241.51µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 962.23µs | -7.0% | -49.6% ⚠︎ | 932.02µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 482.52µs | -8.3% | -50.4% ⚠︎ | 480.47µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 148.85µs | -7.8% | -29.7% ⚠︎ | 95.01µs | 210.09µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 713.51µs | -4.3% | -26.6% ⚠︎ | 437.70µs | 989.61µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 165.39µs | -3.5% | -28.7% ⚠︎ | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 778.57µs | -1.3% | -23.8% ⚠︎ | 470.30µs | 1.067ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.254ms | -8.6% | -37.3% ⚠︎ | 1.806ms | 3.804ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.280ms | -8.9% | -35.2% ⚠︎ | 1.832ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.247ms | -9.8% | -35.6% ⚠︎ | 1.781ms | 3.783ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.099ms | -3.5% | -43.8% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.411ms | -10.9% | -36.2% ⚠︎ | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.151ms | +0.4% | -35.4% ⚠︎ | 1.768ms | 3.488ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.099ms | -1.2% | -37.4% ⚠︎ | 1.644ms | 3.473ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 169.22µs | -28.3% | -34.7% ⚠︎ | 138.21µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 93.67µs | +0.5% | -37.8% ⚠︎ | 77.60µs | 146.86µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.129ms | +0.1% | -34.9% ⚠︎ | 913.66µs | 1.854ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.663ms | -0.0% | -16.4% ⚠︎ | 1.124ms | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.938ms | +0.1% | -8.8% | 1.212ms | 3.214ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 40.71µs | -3.7% | -23.4% ⚠︎ | 27.50µs | 68.12µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 42.08µs | -2.9% | -23.1% ⚠︎ | 29.70µs | 68.00µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 98.45µs | -6.1% | +37.2% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.057ms | +3.0% | -31.0% ⚠︎ | 793.40µs | 1.645ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
