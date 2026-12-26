## aui-perf nightly record

_114 points · 2026-09-03T05:27:14.273Z to 2026-12-26T04:29:32.408Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 465.14µs | -44.7% | -20.6% ⚠︎ | 374.48µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 734.07µs | -41.1% | -13.6% ⚠︎ | 607.76µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 12.69µs | -49.0% | -66.1% ⚠︎ | 12.67µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 128.33µs | -50.5% | -65.3% ⚠︎ | 128.33µs | 663.22µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 1.988ms | -50.6% | -65.5% ⚠︎ | 1.988ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 55.43µs | -52.3% | -64.4% ⚠︎ | 55.16µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 497.60µs | -50.9% | -64.7% ⚠︎ | 497.60µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 1.990ms | -50.4% | -65.4% ⚠︎ | 1.990ms | 10.307ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 5.35µs | -43.4% | -20.9% ⚠︎ | 4.61µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 45.58µs | -46.0% | -20.1% ⚠︎ | 37.52µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 180.22µs | -46.6% | -20.4% ⚠︎ | 146.14µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 61.57µs | -55.7% | -7.9% | 47.34µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 32.23µs | -65.2% | -2.2% | 25.72µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 33.66µs | -62.8% | +3.3% | 29.37µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 201.66µs | -42.9% | -3.9% | 152.76µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 46.83µs | -33.6% | +2.5% | 38.22µs | 71.81µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 522.63µs | -18.4% | +10.4% ⚠︎ | 366.67µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.57µs | -35.6% | +1.6% | 5.60µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 51.20µs | -38.0% | -5.2% | 45.52µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 369.52µs | -49.6% | -16.9% ⚠︎ | 330.73µs | 767.57µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.137ms | -45.7% | -15.6% ⚠︎ | 2.929ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 12.242ms | -47.2% | -16.7% ⚠︎ | 11.579ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 1.823ms | -42.8% | -32.6% ⚠︎ | 1.489ms | 3.771ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 52.958ms | -43.0% | -17.8% ⚠︎ | 51.670ms | 106.087ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 9.497ms | -32.7% | -32.1% ⚠︎ | 8.314ms | 18.171ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 142.38µs | -52.7% | -31.3% ⚠︎ | 141.42µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.319ms | -52.9% | -35.6% ⚠︎ | 1.319ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 5.205ms | -53.6% | -36.4% ⚠︎ | 5.205ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 204.14µs | -24.9% | -5.9% | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.165ms | +14.1% | +15.1% ⚠︎ | 1.030ms | 2.541ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 46.42µs | -39.2% | +5.4% | 35.52µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 463.60µs | -41.0% | +4.3% | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.488ms | -39.5% | +3.4% | 2.015ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 80.15µs | -19.4% | +48.7% ⚠︎ | 46.23µs | 117.67µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 780.89µs | -21.9% | +41.2% ⚠︎ | 475.20µs | 1.207ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 4.207ms | -19.1% | +39.7% ⚠︎ | 2.615ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 43.69µs | -6.6% | +52.4% ⚠︎ | 22.37µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 421.85µs | -9.9% | +53.3% ⚠︎ | 217.08µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.253ms | -6.8% | +53.0% ⚠︎ | 1.147ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.17µs | -34.9% | -2.4% | 0.15µs | 0.27µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | -34.9% | -0.8% | 0.25µs | 0.48µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.57µs | -36.4% | -1.6% | 1.39µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.56µs | -19.8% | +45.5% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 3.93µs | -4.0% | +65.0% ⚠︎ | 1.97µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 37.49µs | -0.5% | +82.0% ⚠︎ | 17.88µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 114.90µs | -18.2% | -1.4% | 83.01µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 632.32µs | -24.9% | -3.4% | 438.77µs | 869.87µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 447.28µs |  |  | 274.76µs | 653.15µs | 8 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 202.64µs |  |  | 125.30µs | 281.25µs | 8 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.386ms | -33.1% | -29.4% ⚠︎ | 883.48µs | 2.723ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 116.38µs | -43.6% | -1.6% | 97.02µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 1.842ms | -35.3% | -28.1% ⚠︎ | 1.250ms | 3.558ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 294.97µs |  |  | 148.73µs | 409.76µs | 8 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 277.73µs | -35.9% | -20.2% ⚠︎ | 210.57µs | 511.12µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 365.74µs | -30.3% | -29.2% ⚠︎ | 267.63µs | 694.60µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 2.689ms |  |  | 1.794ms | 4.282ms | 8 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.028ms |  |  | 677.99µs | 1.465ms | 8 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.033ms | -33.7% | -13.3% ⚠︎ | 3.422ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 472.51µs | -47.9% | -1.7% | 435.71µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.458ms | -40.7% | -4.8% | 10.268ms | 24.376ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 859.83µs |  |  | 646.20µs | 1.383ms | 8 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.303ms | -38.8% | -5.0% | 1.745ms | 3.890ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.647ms | -35.5% | -6.7% | 1.241ms | 2.715ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.048ms | -34.3% | +3.8% | 1.519ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.259ms | -32.0% | +2.1% | 1.661ms | 3.320ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.615ms | -36.3% | +0.8% | 10.894ms | 21.643ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.875ms | -34.2% | +0.8% | 12.006ms | 22.763ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.224ms | -26.0% | +9.9% | 849.84µs | 1.670ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.019ms | -36.3% | +4.0% | 1.477ms | 3.205ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.905ms | -32.8% | +4.8% | 5.465ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.594ms | -13.8% | +12.2% ⚠︎ | 1.276ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.009ms | -31.6% | +39.2% ⚠︎ | 1.453ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.005ms | -29.9% | +57.1% ⚠︎ | 3.862ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 197.12µs | -36.5% | -2.8% | 160.11µs | 324.51µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.647ms | -38.6% | -2.1% | 1.377ms | 2.861ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 194.097ms | -35.7% | +4.4% | 155.581ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.032ms | -34.9% | -3.3% | 7.175ms | 13.374ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.25µs | -43.4% | -8.0% | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.41µs | -40.1% | -2.3% | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 25.95µs | -33.1% | -3.5% | 17.73µs | 45.82µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.72µs | -26.5% | +0.5% | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.39µs | -25.2% | -6.2% | 12.73µs | 24.27µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.79µs | -27.1% | -0.0% | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 169.11µs | -35.5% | -15.1% ⚠︎ | 149.86µs | 329.73µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 52.07µs | -65.5% |  | 41.01µs | 151.08µs | 9 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 251.07µs | -37.5% |  | 182.91µs | 401.78µs | 9 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.273ms | -41.7% | -6.2% | 3.095ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 24.410ms | -47.4% | -11.3% ⚠︎ | 21.205ms | 46.423ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 304.292ms | -36.9% | -14.8% ⚠︎ | 281.437ms | 482.261ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 338.38µs | -51.0% | -5.6% | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 569.21µs | -37.9% | -12.6% ⚠︎ | 329.11µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 1.991ms | -27.9% | -37.5% ⚠︎ | 1.239ms | 5.141ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 344.86µs | -46.6% | -6.2% | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.186ms | -16.6% | +0.7% | 652.80µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 8.626ms | -43.5% | -4.4% | 5.864ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 357.12µs | -40.7% | -3.9% | 215.51µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 851.38µs | -24.4% | -6.3% | 385.29µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.010ms | -44.7% | -13.4% ⚠︎ | 2.977ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 163.55µs | -51.9% | +11.2% ⚠︎ | 109.06µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 243.92µs | -49.2% | -34.6% ⚠︎ | 153.31µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.602ms | -27.6% | -32.4% ⚠︎ | 844.12µs | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 14.83µs | -62.0% | +29.3% ⚠︎ | 11.19µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 25.20µs | -52.4% | +8.0% | 20.15µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 197.83µs | -28.1% | -6.2% | 126.79µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 464.72µs | -41.7% | +7.5% | 298.90µs | 797.64µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 916.81µs | -18.2% | -1.6% | 487.23µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.225ms | -43.7% | -10.6% ⚠︎ | 3.213ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 80.98µs | -46.1% | -49.3% ⚠︎ | 80.56µs | 265.98µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 750.14µs | -41.9% | -48.4% ⚠︎ | 732.45µs | 2.327ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 368.70µs | -43.5% | -49.8% ⚠︎ | 366.32µs | 1.175ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 155.72µs | -46.2% | -14.5% ⚠︎ | 150.21µs | 317.60µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.407ms | -44.6% | -10.9% ⚠︎ | 1.345ms | 2.729ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 713.11µs | -44.3% | -12.2% ⚠︎ | 681.29µs | 1.365ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 231.36µs | -35.1% | -6.8% | 174.62µs | 359.71µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 13.455ms | -44.3% | -23.0% ⚠︎ | 10.581ms | 25.723ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 374.397ms | -41.6% | -44.4% ⚠︎ | 256.575ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 110.49µs | -51.8% | -16.1% ⚠︎ | 110.49µs | 240.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 927.37µs | -48.7% | -15.4% ⚠︎ | 927.37µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 472.83µs | -48.7% | -14.2% ⚠︎ | 472.83µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 146.15µs | -24.6% | -7.3% | 95.01µs | 210.09µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 710.91µs | -22.8% | -2.1% | 437.70µs | 989.61µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 160.20µs | -28.7% | -7.1% | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 763.98µs | -23.7% | -2.1% | 470.30µs | 1.067ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.194ms | -39.6% | -2.7% | 1.806ms | 3.772ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.237ms | -37.0% | -5.3% | 1.832ms | 3.724ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.184ms | -38.6% | -4.9% | 1.781ms | 3.645ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.138ms | -44.2% | -1.1% | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.386ms | -36.9% | -8.2% | 1.111ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.100ms | -37.0% | -1.3% | 1.768ms | 3.440ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.050ms | -39.3% | -4.2% | 1.644ms | 3.453ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 171.71µs | -32.4% | -21.9% ⚠︎ | 138.21µs | 298.49µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 92.64µs | -36.5% | -2.8% | 77.60µs | 146.86µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.114ms | -34.8% | +0.7% | 913.66µs | 1.775ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.626ms | -34.6% | +23.4% ⚠︎ | 1.124ms | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.920ms | -38.7% | +41.5% ⚠︎ | 1.212ms | 3.214ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 41.62µs | -38.6% | +35.5% ⚠︎ | 27.50µs | 68.12µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 43.74µs | -34.6% | +29.2% ⚠︎ | 29.70µs | 68.00µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 102.26µs | -25.0% | +77.5% ⚠︎ | 41.08µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.038ms | -35.1% | +7.5% | 793.40µs | 1.645ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
