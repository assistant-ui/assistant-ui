## aui-perf nightly record

_107 points · 2026-09-03T05:27:14.273Z to 2026-12-19T04:30:01.004Z · latest runner: AMD EPYC 7763 64-Core Processor · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 716.13µs | +1.9% | +27.8% ⚠︎ | 435.44µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.122ms | +5.8% | +40.9% ⚠︎ | 670.87µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 23.19µs | -47.1% | -36.1% ⚠︎ | 23.19µs | 58.76µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 244.96µs | -50.6% | -33.6% ⚠︎ | 244.96µs | 664.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 3.784ms | -50.9% | -34.4% ⚠︎ | 3.784ms | 10.490ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 107.40µs | -49.0% | -31.9% ⚠︎ | 107.40µs | 284.50µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 950.13µs | -50.9% | -34.6% ⚠︎ | 950.13µs | 2.612ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 3.765ms | -50.8% | -36.1% ⚠︎ | 3.765ms | 10.423ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.12µs | -1.0% | +26.6% ⚠︎ | 5.23µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 72.43µs | +5.6% | +33.5% ⚠︎ | 43.17µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 288.96µs | +6.0% | +35.5% ⚠︎ | 169.40µs | 344.63µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 139.13µs | +60.1% | +155.3% ⚠︎ | 49.12µs | 139.13µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 96.41µs | +88.5% | +220.8% ⚠︎ | 26.62µs | 96.41µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 90.30µs | +75.0% | +188.3% ⚠︎ | 28.86µs | 90.49µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 346.90µs | +38.1% | +81.2% ⚠︎ | 154.96µs | 352.91µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 71.81µs | +22.7% | +57.4% ⚠︎ | 40.44µs | 73.54µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 774.21µs | +51.5% | +56.4% ⚠︎ | 417.75µs | 775.36µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 10.64µs | +31.7% | +74.9% ⚠︎ | 5.47µs | 11.27µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 85.85µs | +35.6% | +63.3% ⚠︎ | 47.08µs | 85.85µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 679.07µs | +18.1% | +56.3% ⚠︎ | 361.05µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 5.299ms | +6.1% | +44.7% ⚠︎ | 3.204ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 21.096ms | +6.2% | +48.7% ⚠︎ | 12.622ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 3.041ms | +5.7% |  | 1.906ms | 4.387ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 87.056ms | -8.0% |  | 57.519ms | 110.796ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 13.061ms | -10.0% |  | 10.361ms | 20.271ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 254.01µs | +2.9% | +23.3% ⚠︎ | 157.46µs | 362.46µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.414ms | +1.4% | +20.3% ⚠︎ | 1.462ms | 3.524ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.644ms | -0.0% | +19.4% ⚠︎ | 5.840ms | 13.943ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 281.62µs | +31.7% | +34.9% ⚠︎ | 141.42µs | 285.35µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.298ms | +25.9% | +22.8% ⚠︎ | 886.28µs | 2.502ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 73.38µs | +32.6% | +73.6% ⚠︎ | 36.10µs | 76.59µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 752.12µs | +33.8% | +76.6% ⚠︎ | 363.14µs | 786.06µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.921ms | +30.0% | +70.6% ⚠︎ | 2.006ms | 4.304ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 117.67µs | +60.7% | +119.5% ⚠︎ | 41.04µs | 117.67µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 1.207ms | +58.8% | +128.2% ⚠︎ | 417.58µs | 1.207ms | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 6.404ms | +62.2% | +124.4% ⚠︎ | 2.179ms | 6.404ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 68.08µs | +91.9% | +141.5% ⚠︎ | 21.56µs | 68.08µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 670.00µs | +90.2% | +149.3% ⚠︎ | 205.68µs | 670.00µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 3.495ms | +87.7% | +146.9% ⚠︎ | 1.107ms | 3.495ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.27µs | +30.8% | +57.2% ⚠︎ | 0.15µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.46µs | +28.1% | +52.7% ⚠︎ | 0.26µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.46µs | +14.3% | +56.2% ⚠︎ | 1.40µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.98µs | +72.4% | +159.6% ⚠︎ | 0.34µs | 0.98µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 6.56µs | +118.4% | +188.8% ⚠︎ | 1.72µs | 6.56µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 62.81µs | +130.1% | +214.4% ⚠︎ | 15.33µs | 62.81µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 143.12µs | +27.0% | +26.7% ⚠︎ | 87.63µs | 151.11µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 804.01µs | +26.4% | +33.1% ⚠︎ | 464.85µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 653.15µs |  |  | 653.15µs | 653.15µs | 1 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 281.25µs |  |  | 281.25µs | 281.25µs | 1 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.853ms | -12.7% | -5.9% | 1.321ms | 2.835ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 206.29µs | +28.5% | +73.2% ⚠︎ | 97.35µs | 207.53µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.750ms | -0.0% | +7.4% | 1.751ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 405.86µs |  |  | 405.86µs | 405.86µs | 1 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 432.71µs | +10.7% | +26.8% ⚠︎ | 221.26µs | 513.94µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 542.95µs | +6.5% | +10.6% ⚠︎ | 354.02µs | 730.35µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 4.282ms |  |  | 4.282ms | 4.282ms | 1 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.465ms |  |  | 1.465ms | 1.465ms | 1 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 7.300ms | +19.5% | +26.6% ⚠︎ | 3.553ms | 7.897ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 907.97µs | +18.9% | +88.1% ⚠︎ | 440.08µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 24.259ms | +51.1% | +70.4% ⚠︎ | 10.312ms | 24.388ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.383ms |  |  | 1.383ms | 1.383ms | 1 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.724ms | +35.5% | +60.2% ⚠︎ | 1.745ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.590ms | +34.0% | +45.9% ⚠︎ | 1.344ms | 2.818ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 3.195ms | +30.4% | +60.6% ⚠︎ | 1.549ms | 3.195ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.272ms | +27.9% | +48.7% ⚠︎ | 1.652ms | 3.353ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 21.318ms | +22.2% | +59.0% ⚠︎ | 10.928ms | 22.210ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 22.491ms | +22.5% | +52.6% ⚠︎ | 12.006ms | 23.301ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.639ms | +41.5% | +42.8% ⚠︎ | 839.83µs | 1.655ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 3.205ms | +40.1% | +68.4% ⚠︎ | 1.477ms | 3.205ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 10.063ms | +22.8% | +58.9% ⚠︎ | 5.559ms | 10.274ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.827ms | +25.3% | +33.0% ⚠︎ | 1.168ms | 1.874ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.874ms | +32.4% | +105.6% ⚠︎ | 1.176ms | 2.936ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 8.784ms | +27.3% | +127.9% ⚠︎ | 2.839ms | 9.022ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 305.91µs | +20.4% | +64.4% ⚠︎ | 174.41µs | 339.09µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.554ms | +17.7% | +61.9% ⚠︎ | 1.495ms | 2.895ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 303.436ms | +32.7% | +65.1% ⚠︎ | 157.129ms | 318.852ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 12.075ms | +16.2% | +57.1% ⚠︎ | 7.390ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 2.31µs | +23.9% | +94.5% ⚠︎ | 1.12µs | 2.37µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 8.92µs | -6.3% | +60.8% ⚠︎ | 4.92µs | 10.96µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 37.38µs | -0.0% | +43.3% ⚠︎ | 17.73µs | 47.46µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.42µs | -12.4% | +36.1% ⚠︎ | 4.37µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.09µs | -0.4% | +29.5% ⚠︎ | 14.37µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 62.49µs | -13.8% | +36.2% ⚠︎ | 42.54µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 250.59µs | +6.2% | +27.7% ⚠︎ | 156.97µs | 347.79µs | 30 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 148.59µs |  |  | 148.59µs | 151.08µs | 2 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 393.46µs |  |  | 393.46µs | 401.78µs | 2 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 6.770ms | +29.1% | +53.7% ⚠︎ | 3.190ms | 7.326ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 43.981ms | +37.8% | +64.1% ⚠︎ | 21.922ms | 47.566ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 473.093ms | +14.7% | +44.0% ⚠︎ | 281.437ms | 489.768ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 678.22µs | +45.1% | +82.8% ⚠︎ | 229.90µs | 689.90µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 871.68µs | +15.7% | +27.3% ⚠︎ | 418.00µs | 1.009ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.479ms | -23.4% | -19.4% ⚠︎ | 1.919ms | 5.257ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 621.00µs | +28.1% | +59.5% ⚠︎ | 243.51µs | 645.76µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.423ms | +13.6% | +26.5% ⚠︎ | 734.77µs | 1.669ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 12.368ms | -25.3% | +40.3% ⚠︎ | 6.704ms | 17.579ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 591.41µs | +44.6% | +68.4% ⚠︎ | 221.16µs | 634.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.116ms | +29.1% | +26.6% ⚠︎ | 518.83µs | 1.310ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 7.288ms | -13.5% | +26.5% ⚠︎ | 4.189ms | 13.630ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 337.29µs | +45.1% | +116.1% ⚠︎ | 122.71µs | 346.32µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 477.30µs | +17.9% | +30.9% ⚠︎ | 245.17µs | 609.93µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 1.580ms | -39.1% | -32.0% ⚠︎ | 1.580ms | 3.510ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 38.37µs | +92.8% | +247.1% ⚠︎ | 9.94µs | 39.06µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 51.81µs | +56.3% | +133.2% ⚠︎ | 20.39µs | 52.95µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 285.79µs | +31.2% | +41.3% ⚠︎ | 131.76µs | 298.77µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 789.68µs | +40.5% | +99.4% ⚠︎ | 321.52µs | 797.64µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.146ms | +27.8% | +36.1% ⚠︎ | 527.94µs | 1.400ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.868ms | -33.5% | +17.7% ⚠︎ | 4.030ms | 14.455ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 144.23µs | -27.4% | -10.5% ⚠︎ | 133.24µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.233ms | -30.1% | -15.7% ⚠︎ | 1.207ms | 2.345ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 620.01µs | -30.1% | -14.8% ⚠︎ | 603.10µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 259.39µs | +9.8% | +45.6% ⚠︎ | 160.51µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.310ms | +7.1% | +47.0% ⚠︎ | 1.394ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.144ms | +6.8% | +44.3% ⚠︎ | 713.55µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 359.71µs | +35.6% | +46.7% ⚠︎ | 176.81µs | 359.71µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 19.555ms | -6.3% | +15.7% ⚠︎ | 13.269ms | 27.110ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 441.339ms | -8.9% | -33.1% ⚠︎ | 366.972ms | 810.918ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 200.72µs | +9.0% | +50.7% ⚠︎ | 120.63µs | 242.90µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.571ms | +1.1% | +43.3% ⚠︎ | 958.52µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 805.49µs | +2.2% | +45.0% ⚠︎ | 501.96µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 209.72µs | +25.5% | +39.7% ⚠︎ | 95.01µs | 211.62µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 989.61µs | +33.2% | +36.3% ⚠︎ | 437.70µs | 989.61µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 235.86µs | +32.7% | +48.9% ⚠︎ | 105.23µs | 235.86µs | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 1.067ms | +32.7% | +45.3% ⚠︎ | 470.30µs | 1.067ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.581ms | +33.4% | +59.5% ⚠︎ | 1.828ms | 3.804ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.724ms | +35.5% | +59.8% ⚠︎ | 1.871ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.498ms | +30.0% | +56.8% ⚠︎ | 1.823ms | 3.783ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.839ms | +41.0% | +76.0% ⚠︎ | 1.728ms | 3.839ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.213ms | +35.9% | +52.8% ⚠︎ | 1.133ms | 2.489ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 3.308ms | +29.9% | +53.0% ⚠︎ | 1.769ms | 3.488ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 3.404ms | +35.1% | +57.5% ⚠︎ | 1.654ms | 3.473ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 250.87µs | +24.3% | +15.5% ⚠︎ | 139.80µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 146.86µs | +36.3% | +54.2% ⚠︎ | 77.65µs | 150.58µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.709ms | +29.0% | +52.7% ⚠︎ | 913.66µs | 1.854ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.456ms | +33.0% | +101.1% ⚠︎ | 981.57µs | 2.572ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 3.214ms | +40.5% | +143.7% ⚠︎ | 1.064ms | 3.214ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 68.12µs | +37.3% | +130.3% ⚠︎ | 27.50µs | 68.12µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 68.00µs | +36.6% | +112.8% ⚠︎ | 29.70µs | 68.00µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 138.89µs | +20.1% | +213.0% ⚠︎ | 40.31µs | 153.82µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.615ms | +35.9% | +67.0% ⚠︎ | 798.46µs | 1.645ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
