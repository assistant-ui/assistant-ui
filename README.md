## aui-perf nightly record

_109 points · 2026-09-03T05:27:14.273Z to 2026-12-21T04:31:33.756Z · latest runner: INTEL(R) XEON(R) PLATINUM 8573C · Node v26.15.1_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 591.11µs | -30.3% | +24.3% ⚠︎ | 435.44µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 958.94µs | -23.2% | +32.7% ⚠︎ | 670.87µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 19.52µs | -66.8% | -44.7% ⚠︎ | 17.92µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 193.14µs | -70.9% | -47.8% ⚠︎ | 193.14µs | 664.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 2.996ms | -71.4% | -48.5% ⚠︎ | 2.977ms | 10.490ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 80.90µs | -71.6% | -47.4% ⚠︎ | 80.90µs | 284.50µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 730.25µs | -72.0% | -49.1% ⚠︎ | 730.25µs | 2.612ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 2.848ms | -72.4% | -48.8% ⚠︎ | 2.848ms | 10.423ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 7.11µs | -29.6% | +24.3% ⚠︎ | 5.23µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 58.35µs | -29.1% | +23.2% ⚠︎ | 43.17µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 228.48µs | -29.2% | +24.2% ⚠︎ | 169.40µs | 344.63µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 85.21µs | -28.3% | +73.5% ⚠︎ | 50.09µs | 139.13µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 48.15µs | -27.1% | +80.9% ⚠︎ | 27.16µs | 96.41µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 49.12µs | -28.9% | +70.2% ⚠︎ | 29.37µs | 90.49µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 288.73µs | -11.3% | +81.3% ⚠︎ | 154.96µs | 352.91µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 62.90µs | -11.8% | +55.5% ⚠︎ | 41.36µs | 73.54µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 581.97µs | -24.9% | +39.3% ⚠︎ | 429.06µs | 775.36µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 9.60µs | -14.8% | +75.5% ⚠︎ | 5.73µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 71.56µs | -16.6% | +49.9% ⚠︎ | 47.08µs | 85.85µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 531.30µs | -28.2% | +39.4% ⚠︎ | 361.05µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.346ms | -27.5% | +29.6% ⚠︎ | 3.204ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 16.885ms | -28.1% | +22.3% ⚠︎ | 12.622ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.590ms | -31.3% | +24.2% ⚠︎ | 1.906ms | 4.387ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 70.545ms | -27.8% | -2.6% | 57.519ms | 110.796ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 12.359ms | -32.0% | -3.7% | 10.361ms | 20.271ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 211.46µs | -31.3% | +8.5% | 157.46µs | 362.46µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.105ms | -26.9% | +10.7% ⚠︎ | 1.462ms | 3.524ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 8.176ms | -28.7% | +7.9% | 5.840ms | 13.943ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 261.33µs | -8.4% | +77.5% ⚠︎ | 141.42µs | 285.35µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 2.541ms | +1.5% | +186.7% ⚠︎ | 1.030ms | 2.541ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 65.87µs | -14.0% | +82.4% ⚠︎ | 36.11µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 641.49µs | -18.0% | +74.5% ⚠︎ | 363.14µs | 786.06µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.356ms | -22.0% | +67.3% ⚠︎ | 2.021ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 103.80µs | +6.1% | +152.9% ⚠︎ | 46.23µs | 117.67µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 1.059ms | +6.6% | +153.7% ⚠︎ | 475.20µs | 1.207ms | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 5.486ms | +1.0% | +151.7% ⚠︎ | 2.615ms | 6.404ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 58.04µs | +24.5% | +169.2% ⚠︎ | 22.37µs | 68.08µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 556.63µs | +19.7% | +170.6% ⚠︎ | 217.08µs | 670.00µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.916ms | +16.5% | +163.4% ⚠︎ | 1.147ms | 3.495ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.22µs | -14.6% | +44.3% ⚠︎ | 0.15µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.39µs | -18.3% | +44.2% ⚠︎ | 0.26µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.14µs | -15.1% | +36.3% ⚠︎ | 1.40µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.90µs | +31.2% | +135.2% ⚠︎ | 0.34µs | 0.98µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 5.33µs | +30.9% | +209.6% ⚠︎ | 1.97µs | 6.56µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 49.67µs | +33.6% | +224.0% ⚠︎ | 17.88µs | 62.81µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 142.55µs | -5.7% | +49.8% ⚠︎ | 87.63µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 869.87µs | +1.2% | +81.6% ⚠︎ | 464.85µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 quoted display openers closed after the quote | 589.50µs |  |  | 456.49µs | 653.15µs | 3 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 2,000 unclosed display opener lines | 269.79µs |  |  | 206.31µs | 281.25µs | 3 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.970ms | -27.3% | +38.8% ⚠︎ | 1.321ms | 2.835ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 207.23µs | +11.1% | +101.4% ⚠︎ | 97.35µs | 207.53µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.621ms | -26.3% | +39.4% ⚠︎ | 1.751ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 unclosed inline openers on one line | 409.76µs |  |  | 368.85µs | 409.76µs | 3 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 386.27µs | -24.4% | +47.7% ⚠︎ | 221.26µs | 513.94µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 483.42µs | -30.4% | +27.1% ⚠︎ | 354.02µs | 730.35µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 quoted display openers closed after the quote | 3.724ms |  |  | 2.928ms | 4.282ms | 3 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 2,000 unclosed display opener lines | 1.403ms |  |  | 1.065ms | 1.465ms | 3 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 7.547ms | +2.1% | +89.6% ⚠︎ | 3.553ms | 7.897ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 981.87µs | +22.8% | +111.4% ⚠︎ | 440.08µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 19.531ms | -16.8% | +74.9% ⚠︎ | 10.312ms | 24.388ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 unclosed inline openers on one line | 1.296ms |  |  | 1.083ms | 1.383ms | 3 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.199ms | -17.8% | +70.5% ⚠︎ | 1.745ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.345ms | -13.6% | +60.3% ⚠︎ | 1.344ms | 2.818ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.876ms | -6.5% | +82.7% ⚠︎ | 1.549ms | 3.195ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.008ms | -8.4% | +82.1% ⚠︎ | 1.694ms | 3.353ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 19.117ms | -9.3% | +68.2% ⚠︎ | 10.928ms | 22.210ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 20.558ms | -7.8% | +64.0% ⚠︎ | 12.006ms | 23.301ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.670ms | +6.5% | +98.8% ⚠︎ | 869.20µs | 1.670ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 3.004ms | -5.1% | +94.7% ⚠︎ | 1.477ms | 3.205ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 9.204ms | -10.2% | +56.9% ⚠︎ | 5.559ms | 10.274ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.825ms | -2.6% | +55.1% ⚠︎ | 1.168ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.718ms | -7.4% | +131.1% ⚠︎ | 1.443ms | 2.936ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 8.121ms | -10.0% | +186.0% ⚠︎ | 3.711ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 275.35µs | -15.1% | +38.2% ⚠︎ | 174.41µs | 339.09µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.389ms | -16.5% | +39.2% ⚠︎ | 1.495ms | 2.895ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 263.400ms | -17.4% | +64.2% ⚠︎ | 157.129ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 11.745ms | -12.2% | +35.6% ⚠︎ | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.90µs | -19.8% | +50.6% ⚠︎ | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 7.49µs | -31.7% | +20.3% ⚠︎ | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 34.24µs | -25.3% | +70.9% ⚠︎ | 17.73µs | 47.46µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.69µs | +11.4% | +39.5% ⚠︎ | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 23.00µs | -5.2% | +56.1% ⚠︎ | 14.37µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 64.51µs | +11.3% | +36.9% ⚠︎ | 42.54µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 210.39µs | -36.2% | +4.3% | 156.97µs | 347.79µs | 29 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 85.02µs |  |  | 85.02µs | 151.08µs | 4 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 316.11µs |  |  | 297.98µs | 401.78µs | 4 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 6.112ms | -8.7% | +39.9% ⚠︎ | 3.190ms | 7.326ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 31.056ms | -22.0% | +0.6% | 21.922ms | 47.566ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 382.467ms | -14.2% | +4.0% | 281.437ms | 489.768ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 557.87µs | -13.9% | +119.7% ⚠︎ | 229.90µs | 689.90µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 801.43µs | -20.6% | +80.5% ⚠︎ | 418.00µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.933ms | -42.0% | +10.0% | 1.919ms | 5.257ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 588.30µs | -4.4% | +118.0% ⚠︎ | 243.51µs | 645.76µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.432ms | -14.2% | +76.1% ⚠︎ | 734.77µs | 1.669ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 10.029ms | -42.5% | -25.5% ⚠︎ | 6.704ms | 17.579ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 486.32µs | -23.3% | +94.0% ⚠︎ | 221.16µs | 634.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.071ms | -18.2% | +95.2% ⚠︎ | 518.83µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 7.127ms | -38.9% | -3.4% | 4.189ms | 13.630ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 231.86µs | -33.0% | +87.3% ⚠︎ | 122.71µs | 346.32µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 394.61µs | -35.3% | +52.5% ⚠︎ | 245.17µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.139ms | -37.6% | +25.0% ⚠︎ | 1.426ms | 3.510ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 19.83µs | -37.1% | +99.5% ⚠︎ | 10.79µs | 39.06µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 35.28µs | -21.8% | +73.0% ⚠︎ | 20.94µs | 52.95µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 256.96µs | -14.0% | +80.1% ⚠︎ | 131.76µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 649.03µs | -11.8% | +101.9% ⚠︎ | 358.36µs | 797.64µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.103ms | -21.3% | +108.8% ⚠︎ | 543.52µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.424ms | -48.0% | -32.2% ⚠︎ | 4.030ms | 14.455ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 133.92µs | -49.6% | -8.4% | 115.36µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.201ms | -48.4% | -9.2% | 1.037ms | 2.345ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 601.99µs | -48.8% | -9.5% | 525.98µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 221.00µs | -28.7% | +22.4% ⚠︎ | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.033ms | -25.5% | +28.3% ⚠︎ | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.032ms | -23.8% | +29.8% ⚠︎ | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 290.64µs | -14.1% | +53.2% ⚠︎ | 176.81µs | 359.71µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 17.014ms | -33.9% | +10.7% ⚠︎ | 13.269ms | 27.110ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 512.673ms | -36.8% | +28.9% ⚠︎ | 366.972ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 161.50µs | -30.7% | +19.5% ⚠︎ | 120.63µs | 242.90µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.356ms | -30.7% | +19.4% ⚠︎ | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 686.09µs | -30.3% | +21.3% ⚠︎ | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 190.32µs | -4.4% | +82.3% ⚠︎ | 95.01µs | 211.62µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 924.22µs | -0.5% | +97.4% ⚠︎ | 437.70µs | 989.61µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 217.83µs | +0.1% | +85.2% ⚠︎ | 105.23µs | 235.86µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 995.81µs | -0.2% | +90.0% ⚠︎ | 470.30µs | 1.067ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.122ms | -17.2% | +58.2% ⚠︎ | 1.828ms | 3.804ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.989ms | -19.4% | +48.4% ⚠︎ | 1.871ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.997ms | -17.8% | +53.5% ⚠︎ | 1.823ms | 3.783ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.233ms | -15.3% | +63.0% ⚠︎ | 1.728ms | 3.839ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.012ms | -14.6% | +64.3% ⚠︎ | 1.133ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.891ms | -16.0% | +59.6% ⚠︎ | 1.769ms | 3.488ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.925ms | -15.3% | +66.3% ⚠︎ | 1.654ms | 3.473ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 229.57µs | -23.1% | +48.5% ⚠︎ | 139.80µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 116.83µs | -0.5% | +39.7% ⚠︎ | 77.65µs | 150.58µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.491ms | -16.0% | +56.6% ⚠︎ | 913.66µs | 1.854ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.323ms | -9.7% | +136.7% ⚠︎ | 1.124ms | 2.572ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 2.785ms | -10.9% | +161.7% ⚠︎ | 1.212ms | 3.214ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 57.46µs | -12.3% | +97.1% ⚠︎ | 27.50µs | 68.12µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 58.33µs | -11.0% | +88.2% ⚠︎ | 29.70µs | 68.00µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 126.28µs | -17.9% | +213.2% ⚠︎ | 41.08µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.399ms | -15.0% | +75.2% ⚠︎ | 813.41µs | 1.645ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
