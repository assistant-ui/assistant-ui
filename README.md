## aui-perf nightly record

_113 points · 2026-09-03T05:27:14.273Z to 2026-12-25T04:30:57.543Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 495.74µs | -8.2% | -42.1% ⚠︎ | 374.48µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 759.06µs | -6.5% | -39.7% ⚠︎ | 607.76µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 12.98µs | -62.6% | -77.3% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 130.35µs | -63.6% | -80.4% ⚠︎ | 129.18µs | 663.22µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.034ms | -63.1% | -80.1% ⚠︎ | 2.005ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 56.42µs | -62.6% | -80.0% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 508.85µs | -63.7% | -80.5% ⚠︎ | 501.42µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.032ms | -63.2% | -80.5% ⚠︎ | 2.002ms | 10.307ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 5.66µs | -9.8% | -44.8% ⚠︎ | 4.61µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 47.15µs | -10.3% | -43.4% ⚠︎ | 37.52µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 190.91µs | -7.0% | -41.5% ⚠︎ | 146.14µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 65.33µs | +5.6% | -39.3% ⚠︎ | 47.34µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 33.79µs | -1.4% | -47.7% ⚠︎ | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 36.41µs | +1.4% | -43.2% ⚠︎ | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 205.97µs | -1.5% | -35.7% ⚠︎ | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 51.66µs | +5.6% | -29.7% ⚠︎ | 38.22µs | 71.81µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 459.55µs | +0.1% | -33.2% ⚠︎ | 366.67µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.83µs | -0.2% | -33.4% ⚠︎ | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 52.78µs | +0.2% | -36.4% ⚠︎ | 45.52µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 370.62µs | -13.1% | -50.9% ⚠︎ | 330.73µs | 767.57µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.182ms | -12.4% | -47.7% ⚠︎ | 2.929ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 12.577ms | -10.8% | -47.8% ⚠︎ | 11.579ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 1.917ms | -28.2% | -53.2% ⚠︎ | 1.489ms | 3.771ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 55.838ms | -17.4% | -45.0% ⚠︎ | 51.670ms | 106.087ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 9.544ms | -20.3% | -49.1% ⚠︎ | 8.314ms | 18.171ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 146.54µs | -14.7% | -59.4% ⚠︎ | 141.42µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.343ms | -16.7% | -61.3% ⚠︎ | 1.343ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 5.330ms | -16.1% | -61.7% ⚠︎ | 5.285ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 220.79µs | +8.8% | -22.4% ⚠︎ | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.211ms | +12.1% | -4.7% | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 47.83µs | -0.7% | -32.3% ⚠︎ | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 463.69µs | -2.6% | -35.4% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.555ms | -1.3% | -33.6% ⚠︎ | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 79.88µs | +21.3% | +4.0% | 46.23µs | 117.67µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 789.07µs | +16.4% | +1.1% | 475.20µs | 1.207ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.266ms | +18.5% | -0.2% | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 44.66µs | +42.7% | +10.6% ⚠︎ | 22.37µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 425.18µs | +40.4% | +6.9% | 217.08µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.281ms | +38.0% | +4.0% | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.18µs | +1.2% | -38.8% ⚠︎ | 0.15µs | 0.27µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | +0.7% | -38.2% ⚠︎ | 0.25µs | 0.48µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.60µs | +1.7% | -36.5% ⚠︎ | 1.39µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.56µs | +33.3% | -20.1% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.01µs | +58.0% | +14.3% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 38.68µs | +64.6% | +26.2% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 112.65µs | -3.8% | -22.9% ⚠︎ | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 636.60µs | -8.3% | -30.5% ⚠︎ | 438.77µs | 869.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 455.14µs |  |  | 274.76µs | 653.15µs | 7 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 213.79µs |  |  | 125.30µs | 281.25µs | 7 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.317ms | -32.9% | -51.7% ⚠︎ | 883.48µs | 2.723ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 116.79µs | -1.9% | -37.3% ⚠︎ | 97.02µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 1.847ms | -27.5% | -49.8% ⚠︎ | 1.250ms | 3.558ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 227.87µs |  |  | 148.73µs | 409.76µs | 7 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 278.34µs | -20.7% | -43.5% ⚠︎ | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 373.01µs | -27.0% | -46.7% ⚠︎ | 267.63µs | 694.60µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 2.822ms |  |  | 1.794ms | 4.282ms | 7 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.082ms |  |  | 677.99µs | 1.465ms | 7 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.039ms | -13.2% | -31.8% ⚠︎ | 3.422ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 470.78µs | +0.9% | -41.2% ⚠︎ | 435.71µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 15.179ms | +1.9% | -37.0% ⚠︎ | 10.268ms | 24.376ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 863.17µs |  |  | 646.20µs | 1.383ms | 7 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.383ms | -1.9% | -39.0% ⚠︎ | 1.745ms | 3.890ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.704ms | -6.0% | -38.6% ⚠︎ | 1.241ms | 2.715ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.066ms | -3.3% | -31.5% ⚠︎ | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.315ms | -1.0% | -29.1% ⚠︎ | 1.661ms | 3.320ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.847ms | -1.8% | -33.6% ⚠︎ | 10.894ms | 21.643ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 15.012ms | -2.7% | -33.1% ⚠︎ | 12.006ms | 22.763ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.216ms | -1.3% | -19.6% ⚠︎ | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.999ms | -3.5% | -34.2% ⚠︎ | 1.477ms | 3.205ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.151ms | +3.0% | -28.3% ⚠︎ | 5.465ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.568ms | +2.2% | +32.3% ⚠︎ | 1.276ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.014ms | +0.3% | +9.4% | 1.444ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.190ms | -1.8% | +45.9% ⚠︎ | 3.823ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 203.76µs | -0.9% | -39.9% ⚠︎ | 160.11µs | 324.51µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.770ms | -0.2% | -38.9% ⚠︎ | 1.377ms | 2.861ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 196.694ms | +4.9% | -37.7% ⚠︎ | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.936ms | +8.0% | -35.6% ⚠︎ | 7.175ms | 13.374ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.26µs | +2.8% | -46.5% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.41µs | -1.2% | -49.3% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.98µs | +2.7% | -43.2% ⚠︎ | 17.73µs | 45.82µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.72µs | -0.0% | -21.3% ⚠︎ | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.55µs | -2.1% | -36.1% ⚠︎ | 12.73µs | 24.27µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.88µs | -0.1% | -20.4% ⚠︎ | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 185.41µs | -1.3% | -46.7% ⚠︎ | 149.86µs | 329.73µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 54.76µs |  |  | 41.01µs | 151.08µs | 8 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 262.10µs |  |  | 182.91µs | 401.78µs | 8 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.260ms | -8.0% | -34.7% ⚠︎ | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 24.915ms | -4.0% | -40.4% ⚠︎ | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 319.145ms | -3.1% | -26.7% ⚠︎ | 281.437ms | 482.261ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 361.72µs | -8.1% | -43.7% ⚠︎ | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 593.42µs | -13.7% | -38.9% ⚠︎ | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.326ms | -31.2% | -51.4% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 374.87µs | -3.8% | -36.8% ⚠︎ | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.096ms | -14.0% | -28.5% ⚠︎ | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 8.121ms | -11.6% | -46.7% ⚠︎ | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 364.56µs | -4.9% | -38.6% ⚠︎ | 215.51µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 887.87µs | -18.3% | -30.5% ⚠︎ | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.085ms | -14.0% | -53.7% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 159.96µs | -5.6% | -47.0% ⚠︎ | 109.06µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 275.57µs | -36.5% | -50.9% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.709ms | -38.2% | -48.0% ⚠︎ | 844.12µs | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.46µs | +2.4% | -22.0% ⚠︎ | 11.19µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 26.59µs | -0.8% | -27.1% ⚠︎ | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 199.79µs | +2.5% | -30.6% ⚠︎ | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 527.99µs | -7.9% | -19.5% ⚠︎ | 298.90µs | 797.64µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 923.37µs | -14.4% | -27.3% ⚠︎ | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.155ms | -15.9% | -43.3% ⚠︎ | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 83.98µs | -45.6% | -69.5% ⚠︎ | 80.56µs | 265.98µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 761.30µs | -46.3% | -67.5% ⚠︎ | 732.45µs | 2.327ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 385.77µs | -46.0% | -67.6% ⚠︎ | 366.32µs | 1.175ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 157.15µs | -10.3% | -52.4% ⚠︎ | 150.21µs | 317.60µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.394ms | -10.6% | -49.2% ⚠︎ | 1.345ms | 2.729ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 714.77µs | -9.2% | -49.0% ⚠︎ | 681.29µs | 1.365ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 233.80µs | -2.2% | -32.1% ⚠︎ | 174.62µs | 359.71µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 14.070ms | -15.1% | -45.9% ⚠︎ | 10.581ms | 25.723ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 382.521ms | -44.9% | -52.6% ⚠︎ | 256.575ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 114.79µs | -8.0% | -52.5% ⚠︎ | 111.89µs | 240.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 942.84µs | -8.9% | -50.5% ⚠︎ | 932.02µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 485.50µs | -7.7% | -50.5% ⚠︎ | 480.47µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 149.02µs | -7.7% | -26.8% ⚠︎ | 95.01µs | 210.09µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 714.00µs | -4.2% | -23.2% ⚠︎ | 437.70µs | 989.61µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 165.19µs | -3.6% | -27.1% ⚠︎ | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 775.99µs | -1.7% | -22.4% ⚠︎ | 470.30µs | 1.067ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.322ms | -5.9% | -39.0% ⚠︎ | 1.806ms | 3.772ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.372ms | -5.2% | -38.9% ⚠︎ | 1.832ms | 3.724ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.321ms | -6.8% | -38.6% ⚠︎ | 1.781ms | 3.645ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.165ms | -0.5% | -42.4% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.458ms | -7.9% | -40.4% ⚠︎ | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.177ms | +1.6% | -37.6% ⚠︎ | 1.768ms | 3.440ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.103ms | -1.0% | -39.4% ⚠︎ | 1.644ms | 3.453ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 188.35µs | -20.2% | -39.0% ⚠︎ | 138.21µs | 298.49µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 92.56µs | -0.7% | -23.8% ⚠︎ | 77.60µs | 146.86µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.154ms | +2.4% | -37.7% ⚠︎ | 913.66µs | 1.775ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.703ms | +2.4% | -18.7% ⚠︎ | 1.124ms | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.019ms | +4.3% | -7.4% | 1.212ms | 3.214ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 42.00µs | -0.6% | -12.7% ⚠︎ | 27.50µs | 68.12µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 44.62µs | +3.0% | -11.9% ⚠︎ | 29.70µs | 68.00µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 103.00µs | -1.7% | +36.4% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.069ms | +4.2% | -31.3% ⚠︎ | 793.40µs | 1.645ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
