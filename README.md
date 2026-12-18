## aui-perf nightly record

_106 points · 2026-09-03T05:27:14.273Z to 2026-12-18T04:31:02.030Z · latest runner: AMD EPYC 7763 64-Core Processor · Node v26.15.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 840.71µs | +58.4% | +50.0% ⚠︎ | 435.44µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.247ms | +54.5% | +56.5% ⚠︎ | 670.87µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 24.90µs | -22.4% | -31.4% ⚠︎ | 24.90µs | 58.76µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 259.44µs | -28.0% | -29.7% ⚠︎ | 259.44µs | 664.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 4.025ms | -28.0% | -30.2% ⚠︎ | 4.025ms | 10.490ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 116.14µs | -23.2% | -26.4% ⚠︎ | 116.14µs | 284.50µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.014ms | -26.3% | -30.2% ⚠︎ | 1.014ms | 2.612ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 4.014ms | -26.8% | -31.9% ⚠︎ | 4.014ms | 10.423ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 9.46µs | +53.3% | +47.4% ⚠︎ | 5.23µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 84.46µs | +62.7% | +55.7% ⚠︎ | 43.17µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 337.49µs | +65.6% | +58.3% ⚠︎ | 169.40µs | 344.63µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 138.94µs | +129.4% | +155.0% ⚠︎ | 49.12µs | 138.94µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 92.52µs | +189.7% | +207.8% ⚠︎ | 26.62µs | 92.52µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 90.49µs | +169.2% | +188.9% ⚠︎ | 28.86µs | 90.49µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 352.91µs | +81.6% | +84.3% ⚠︎ | 154.96µs | 352.91µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 70.53µs | +41.1% | +54.6% ⚠︎ | 40.44µs | 73.54µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 640.50µs | +43.9% | +29.3% ⚠︎ | 417.75µs | 775.36µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 10.21µs | +50.0% | +68.0% ⚠︎ | 5.47µs | 11.27µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 82.54µs | +56.1% | +57.0% ⚠︎ | 47.08µs | 85.81µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 732.59µs | +72.5% | +68.6% ⚠︎ | 361.05µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 5.780ms | +61.3% | +57.9% ⚠︎ | 3.204ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 23.174ms | +64.2% | +63.4% ⚠︎ | 12.622ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 3.185ms | +31.4% |  | 1.906ms | 4.387ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 92.887ms | +54.3% |  | 57.519ms | 110.796ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 14.118ms | +15.1% |  | 10.361ms | 20.271ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 301.26µs | +73.2% | +46.2% ⚠︎ | 157.46µs | 362.46µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.802ms | +73.6% | +39.6% ⚠︎ | 1.462ms | 3.524ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 11.209ms | +77.2% | +38.7% ⚠︎ | 5.840ms | 13.943ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 271.97µs | +23.3% | +30.3% ⚠︎ | 141.42µs | 285.35µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.899ms | +15.0% | +1.4% | 886.28µs | 2.502ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 76.29µs | +56.6% | +80.5% ⚠︎ | 36.10µs | 76.59µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 786.06µs | +63.4% | +84.6% ⚠︎ | 363.14µs | 786.06µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 4.114ms | +58.5% | +79.0% ⚠︎ | 2.006ms | 4.304ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 99.48µs | +57.6% | +85.5% ⚠︎ | 41.04µs | 99.48µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 1.000ms | +56.5% | +89.0% ⚠︎ | 417.58µs | 1.000ms | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 5.198ms | +52.1% | +82.1% ⚠︎ | 2.179ms | 5.430ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 46.79µs | +66.7% | +66.0% ⚠︎ | 21.56µs | 46.79µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 468.00µs | +74.8% | +74.1% ⚠︎ | 205.68µs | 468.00µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 2.417ms | +61.9% | +70.7% ⚠︎ | 1.107ms | 2.504ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.27µs | +53.7% | +55.5% ⚠︎ | 0.15µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.47µs | +53.7% | +53.2% ⚠︎ | 0.26µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.47µs | +56.5% | +56.7% ⚠︎ | 1.40µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.70µs | +83.7% | +85.2% ⚠︎ | 0.34µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 4.10µs | +78.5% | +80.5% ⚠︎ | 1.72µs | 4.10µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 37.69µs | +85.3% | +88.6% ⚠︎ | 15.33µs | 37.69µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 140.55µs | +21.1% | +24.4% ⚠︎ | 87.63µs | 151.11µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 842.30µs | +29.2% | +39.4% ⚠︎ | 464.85µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.071ms | +5.0% | +5.2% | 1.321ms | 2.835ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 206.32µs | +74.1% | +73.2% ⚠︎ | 97.35µs | 207.53µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.848ms | +12.4% | +11.3% ⚠︎ | 1.751ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 433.18µs | +25.0% | +26.9% ⚠︎ | 221.26µs | 513.94µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 525.03µs | +1.1% | +7.0% | 354.02µs | 730.35µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 7.596ms | +31.5% | +31.7% ⚠︎ | 3.553ms | 7.897ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 906.22µs | +88.2% | +87.8% ⚠︎ | 440.08µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 24.376ms | +69.4% | +71.2% ⚠︎ | 10.312ms | 24.388ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 3.761ms | +63.6% | +61.8% ⚠︎ | 1.745ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 2.552ms | +41.9% | +43.7% ⚠︎ | 1.344ms | 2.818ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 3.117ms | +52.2% | +56.7% ⚠︎ | 1.549ms | 3.129ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 3.320ms | +49.1% | +50.9% ⚠︎ | 1.652ms | 3.353ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 21.373ms | +58.0% | +59.4% ⚠︎ | 10.928ms | 22.210ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 22.595ms | +53.2% | +53.3% ⚠︎ | 12.006ms | 23.301ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.655ms | +38.5% | +44.2% ⚠︎ | 839.83µs | 1.655ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 3.168ms | +55.5% | +66.4% ⚠︎ | 1.477ms | 3.168ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 10.274ms | +48.6% | +62.3% ⚠︎ | 5.559ms | 10.274ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.850ms | +28.7% | +34.7% ⚠︎ | 1.168ms | 1.874ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.936ms | +47.6% | +110.0% ⚠︎ | 1.176ms | 2.936ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 8.569ms | +41.1% | +122.3% ⚠︎ | 2.839ms | 9.022ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 310.37µs | +57.3% | +66.8% ⚠︎ | 174.41µs | 339.09µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.683ms | +58.7% | +70.0% ⚠︎ | 1.495ms | 2.895ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 301.769ms | +62.7% | +64.2% ⚠︎ | 157.129ms | 318.852ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 12.347ms | +53.8% | +60.6% ⚠︎ | 7.390ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 2.21µs | +81.4% | +86.4% ⚠︎ | 1.12µs | 2.37µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.02µs | +67.6% | +62.6% ⚠︎ | 4.92µs | 10.96µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 38.79µs | +46.9% | +48.8% ⚠︎ | 17.73µs | 47.46µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 6.42µs | +36.3% | +36.2% ⚠︎ | 4.37µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.57µs | +32.6% | +32.7% ⚠︎ | 14.37µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 62.77µs | +37.2% | +36.8% ⚠︎ | 42.54µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 262.01µs | +40.3% | +33.6% ⚠︎ | 156.97µs | 347.79µs | 29 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 100 selectors | 151.08µs |  |  | 151.08µs | 151.08µs | 1 |
| store-selector-wake › store: one client write wakes N selectors that bail out › 1000 selectors | 401.78µs |  |  | 401.78µs | 401.78µs | 1 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 7.326ms | +54.8% | +66.3% ⚠︎ | 3.190ms | 7.326ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 46.423ms | +88.2% | +73.2% ⚠︎ | 21.922ms | 47.566ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 482.261ms | +50.4% | +46.8% ⚠︎ | 281.437ms | 489.768ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 689.90µs | +90.1% | +85.9% ⚠︎ | 229.90µs | 689.90µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 916.89µs | +41.8% | +33.9% ⚠︎ | 418.00µs | 1.009ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.761ms | -12.0% | -10.2% ⚠︎ | 1.919ms | 5.257ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 645.76µs | +51.0% | +65.9% ⚠︎ | 243.51µs | 645.76µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.423ms | +17.0% | +26.4% ⚠︎ | 734.77µs | 1.669ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 15.258ms | +80.4% | +73.1% ⚠︎ | 6.704ms | 17.579ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 602.57µs | +90.9% | +71.6% ⚠︎ | 221.16µs | 634.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 1.126ms | +24.5% | +27.7% ⚠︎ | 518.83µs | 1.310ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 9.065ms | +46.7% | +57.3% ⚠︎ | 4.189ms | 13.630ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 339.68µs | +116.9% | +117.6% ⚠︎ | 122.71µs | 346.32µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 480.15µs | +37.2% | +31.7% ⚠︎ | 245.17µs | 609.93µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.214ms | -20.3% | -4.8% | 1.617ms | 3.510ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 39.06µs | +152.3% | +253.3% ⚠︎ | 9.94µs | 39.06µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 52.95µs | +103.1% | +138.4% ⚠︎ | 20.39µs | 52.95µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 275.28µs | +32.4% | +36.1% ⚠︎ | 131.76µs | 298.77µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 797.64µs | +56.5% | +101.4% ⚠︎ | 321.52µs | 797.64µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.121ms | +13.8% | +33.1% ⚠︎ | 527.94µs | 1.400ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 9.283ms | +48.9% | +59.1% ⚠︎ | 4.030ms | 14.455ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 150.23µs | -4.8% | -6.8% | 133.24µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.291ms | -8.1% | -11.7% ⚠︎ | 1.207ms | 2.345ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 652.38µs | -9.1% | -10.4% ⚠︎ | 603.10µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 289.45µs | +59.3% | +62.4% ⚠︎ | 160.51µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.540ms | +61.6% | +61.7% ⚠︎ | 1.394ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.281ms | +60.0% | +61.6% ⚠︎ | 713.55µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 356.44µs | +50.7% | +45.3% ⚠︎ | 176.81µs | 356.44µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 24.165ms | +45.7% | +42.9% ⚠︎ | 13.269ms | 27.110ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 641.482ms | +0.1% | -2.7% | 366.972ms | 810.918ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 228.99µs | +72.6% | +71.9% ⚠︎ | 120.63µs | 242.90µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.808ms | +69.4% | +64.8% ⚠︎ | 958.52µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 922.59µs | +69.5% | +66.0% ⚠︎ | 501.96µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 193.92µs | +31.1% | +29.2% ⚠︎ | 95.01µs | 211.62µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 920.41µs | +35.1% | +26.8% ⚠︎ | 437.70µs | 971.92µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 224.68µs | +38.5% | +41.8% ⚠︎ | 105.23µs | 231.84µs | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 1.001ms | +37.9% | +36.3% ⚠︎ | 470.30µs | 1.022ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.633ms | +64.7% | +61.7% ⚠︎ | 1.828ms | 3.804ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.552ms | +63.4% | +52.4% ⚠︎ | 1.871ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.557ms | +63.8% | +59.4% ⚠︎ | 1.823ms | 3.783ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 3.830ms | +78.1% | +75.6% ⚠︎ | 1.728ms | 3.830ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.197ms | +60.1% | +51.7% ⚠︎ | 1.133ms | 2.489ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 3.331ms | +57.7% | +54.0% ⚠︎ | 1.769ms | 3.488ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 3.376ms | +57.3% | +56.3% ⚠︎ | 1.654ms | 3.473ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 253.91µs | +20.8% | +16.9% ⚠︎ | 139.80µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 145.84µs | +56.3% | +53.2% ⚠︎ | 77.65µs | 150.58µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.708ms | +56.7% | +52.6% ⚠︎ | 913.66µs | 1.854ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 2.488ms | +100.8% | +103.8% ⚠︎ | 981.57µs | 2.572ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 3.132ms | +137.9% | +137.6% ⚠︎ | 1.064ms | 3.132ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 67.75µs | +123.3% | +129.1% ⚠︎ | 27.50µs | 67.75µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 66.86µs | +100.1% | +109.2% ⚠︎ | 29.70µs | 66.86µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 136.44µs | +157.2% | +207.5% ⚠︎ | 40.31µs | 153.82µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.600ms | +66.4% | +65.3% ⚠︎ | 798.46µs | 1.645ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
