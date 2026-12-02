## aui-perf nightly record

_91 points · 2026-09-03T05:27:14.273Z to 2026-12-02T04:38:46.258Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.13.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 575.66µs | -1.7% | +52.2% ⚠︎ | 367.63µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 847.17µs | -0.3% | +63.0% ⚠︎ | 516.00µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 36.56µs | -2.3% | +53.0% ⚠︎ | 23.60µs | 58.39µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 370.39µs | +0.3% | +29.3% ⚠︎ | 283.89µs | 684.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.765ms | -0.0% | +26.7% ⚠︎ | 4.419ms | 10.600ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 155.50µs | -0.2% | +28.6% ⚠︎ | 118.58µs | 289.54µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.407ms | -0.3% | +25.1% ⚠︎ | 1.102ms | 2.673ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.738ms | -0.2% | +27.2% ⚠︎ | 4.374ms | 10.547ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.64µs | -1.8% | +50.8% ⚠︎ | 4.36µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 55.67µs | -2.4% | +48.2% ⚠︎ | 36.02µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 220.51µs | -2.5% | +49.6% ⚠︎ | 141.91µs | 348.01µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 62.20µs | -6.9% |  | 35.87µs | 142.03µs | 27 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 32.81µs | -0.5% |  | 17.71µs | 85.03µs | 27 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 32.88µs | +0.8% |  | 16.08µs | 86.10µs | 27 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 194.33µs | -7.3% |  | 123.04µs | 348.12µs | 27 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 45.77µs | +0.2% | +48.6% ⚠︎ | 30.82µs | 76.80µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 484.17µs | +2.3% | +60.2% ⚠︎ | 302.91µs | 724.04µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.38µs | -1.4% | +66.6% ⚠︎ | 3.81µs | 10.47µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 53.98µs | -0.0% | +64.2% ⚠︎ | 32.90µs | 86.47µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 448.23µs | +0.8% | +53.6% ⚠︎ | 285.01µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.754ms | +1.0% | +42.6% ⚠︎ | 2.538ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 14.476ms | -1.5% | +39.1% ⚠︎ | 9.923ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.632ms | -2.7% |  | 2.086ms | 4.387ms | 14 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 64.721ms | +0.5% |  | 62.415ms | 110.796ms | 14 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 12.688ms | -9.3% |  | 11.911ms | 20.271ms | 14 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 214.45µs | +3.4% | +34.5% ⚠︎ | 141.46µs | 366.16µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.061ms | +0.7% | +33.5% ⚠︎ | 1.346ms | 3.549ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 8.326ms | +1.7% | +35.0% ⚠︎ | 5.326ms | 14.192ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 212.05µs | -2.3% | +91.9% ⚠︎ | 102.57µs | 292.71µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.633ms | -13.1% | +152.0% ⚠︎ | 786.03µs | 2.447ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 43.22µs | -1.9% | +60.0% ⚠︎ | 26.72µs | 71.30µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 434.33µs | -2.3% | +55.9% ⚠︎ | 278.76µs | 718.31µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.327ms | -3.3% | +55.4% ⚠︎ | 1.498ms | 3.860ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 54.31µs | +0.8% | +82.7% ⚠︎ | 30.49µs | 82.07µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 545.57µs | -1.3% | +80.1% ⚠︎ | 310.12µs | 833.08µs | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 2.910ms | -3.3% | +81.6% ⚠︎ | 1.644ms | 4.389ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 28.50µs | -0.6% | +76.2% ⚠︎ | 16.04µs | 42.88µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 266.23µs | -3.2% | +67.2% ⚠︎ | 158.01µs | 423.12µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.480ms | +0.5% | +72.3% ⚠︎ | 851.76µs | 2.231ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.18µs | -0.0% | +54.9% ⚠︎ | 0.11µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.31µs | +1.4% | +50.4% ⚠︎ | 0.20µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.59µs | -0.2% | +39.9% ⚠︎ | 1.09µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.38µs | -0.6% | +29.9% ⚠︎ | 0.27µs | 0.70µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.29µs | -3.8% | +68.8% ⚠︎ | 1.38µs | 3.51µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 19.99µs | -2.9% | +65.9% ⚠︎ | 12.04µs | 31.89µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 115.59µs | -0.8% | +91.5% ⚠︎ | 59.12µs | 148.42µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 630.78µs | -3.7% | +79.2% ⚠︎ | 346.91µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.954ms | -0.5% | +70.5% ⚠︎ | 1.133ms | 2.839ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.37µs | +0.1% | +45.0% ⚠︎ | 79.43µs | 208.98µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.547ms | -0.6% | +68.9% ⚠︎ | 1.498ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 348.76µs | +0.2% | +63.5% ⚠︎ | 211.20µs | 516.21µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 498.44µs | -3.5% | +69.2% ⚠︎ | 288.59µs | 738.31µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.782ms | -0.4% | +81.2% ⚠︎ | 3.149ms | 8.120ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 483.70µs | +0.6% | +32.2% ⚠︎ | 319.30µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.783ms | -2.6% | +71.5% ⚠︎ | 8.393ms | 25.457ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.357ms | -2.8% | +60.7% ⚠︎ | 1.456ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.784ms | +1.0% | +70.4% ⚠︎ | 1.041ms | 2.860ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.058ms | +4.3% | +72.7% ⚠︎ | 1.186ms | 3.532ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.212ms | -0.1% | +65.1% ⚠︎ | 1.335ms | 3.813ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.689ms | +1.3% | +49.2% ⚠︎ | 9.073ms | 22.986ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.852ms | +0.6% | +44.2% ⚠︎ | 10.256ms | 24.553ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.263ms | +13.4% | +182.2% ⚠︎ | 440.23µs | 1.659ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.024ms | +4.2% | +94.0% ⚠︎ | 1.050ms | 3.633ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.727ms | +2.1% | +62.5% ⚠︎ | 4.115ms | 11.468ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.652ms | +16.2% | +41.1% ⚠︎ | 1.109ms | 1.793ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.952ms | +35.2% | +87.8% ⚠︎ | 1.027ms | 2.774ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.058ms | +58.4% | +120.2% ⚠︎ | 2.593ms | 8.515ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 214.07µs | +5.6% | +89.8% ⚠︎ | 114.09µs | 364.98µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.772ms | +5.3% | +67.1% ⚠︎ | 1.069ms | 2.948ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 187.316ms | +0.7% | +62.0% ⚠︎ | 115.765ms | 315.896ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.525ms | +2.6% | +59.4% ⚠︎ | 5.344ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.28µs | -6.0% | +28.1% ⚠︎ | 1.00µs | 2.38µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.61µs | +1.3% | +15.9% ⚠︎ | 4.82µs | 10.92µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.95µs | +0.2% | +57.9% ⚠︎ | 16.92µs | 48.41µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.71µs | +0.2% | +25.2% ⚠︎ | 3.07µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.86µs | -3.4% | +30.6% ⚠︎ | 12.03µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.81µs | +0.0% | +24.0% ⚠︎ | 30.24µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 191.60µs | -3.8% | +37.7% ⚠︎ | 138.29µs | 347.79µs | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.363ms | -4.2% | +127.6% ⚠︎ | 1.854ms | 8.611ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 25.801ms | -6.3% | +89.3% ⚠︎ | 13.934ms | 56.308ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 328.657ms | -7.9% | +56.6% ⚠︎ | 181.587ms | 561.414ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 370.47µs | +3.3% | +96.2% ⚠︎ | 185.96µs | 673.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 751.75µs | +15.4% | +134.1% ⚠︎ | 315.10µs | 1.039ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.113ms | -2.3% | +115.4% ⚠︎ | 1.423ms | 5.904ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 368.85µs | +0.3% | +103.7% ⚠︎ | 180.48µs | 675.28µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.138ms | -3.4% | +116.6% ⚠︎ | 534.65µs | 1.857ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.204ms | +2.1% | +99.0% ⚠︎ | 4.693ms | 20.626ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 350.09µs | -5.8% | +106.7% ⚠︎ | 165.84µs | 710.78µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 864.96µs | -4.8% | +121.5% ⚠︎ | 365.89µs | 1.290ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.830ms | +0.8% | +128.2% ⚠︎ | 2.541ms | 15.089ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 153.26µs | +4.2% | +71.8% ⚠︎ | 84.15µs | 344.03µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 397.42µs | +6.5% | +129.4% ⚠︎ | 176.94µs | 582.62µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.677ms | +13.0% | +123.5% ⚠︎ | 1.158ms | 5.662ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.77µs | +37.6% | +149.6% ⚠︎ | 6.31µs | 25.51µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 27.17µs | +16.4% | +84.8% ⚠︎ | 14.38µs | 42.70µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 205.77µs | -2.4% | +93.9% ⚠︎ | 101.89µs | 288.07µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 439.94µs | +1.8% | +151.3% ⚠︎ | 172.05µs | 760.55µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 920.83µs | -1.2% | +145.1% ⚠︎ | 369.62µs | 1.271ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.038ms | +3.3% | +114.5% ⚠︎ | 2.728ms | 15.054ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 161.17µs | +1.0% | +44.5% ⚠︎ | 108.91µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.446ms | -0.6% | +43.1% ⚠︎ | 999.64µs | 2.346ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 744.74µs | +1.4% | +46.1% ⚠︎ | 503.83µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 183.19µs | +0.5% | +42.4% ⚠︎ | 125.86µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.642ms | +4.0% | +40.1% ⚠︎ | 1.144ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 827.65µs | +1.9% | +38.8% ⚠︎ | 581.91µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 246.98µs | -0.6% | +66.8% ⚠︎ | 146.98µs | 356.77µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 17.471ms | -0.0% | +59.6% ⚠︎ | 10.932ms | 28.310ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 663.732ms | -1.5% | +128.7% ⚠︎ | 294.483ms | 810.218ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 134.38µs | +2.0% | +36.4% ⚠︎ | 93.28µs | 243.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.118ms | +1.9% | +33.8% ⚠︎ | 786.61µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 562.96µs | +2.1% | +31.5% ⚠︎ | 391.90µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 157.05µs | -0.4% |  | 98.43µs | 215.84µs | 23 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 737.88µs | +1.6% |  | 457.68µs | 1.006ms | 23 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 170.67µs | -1.0% |  | 108.43µs | 237.00µs | 23 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 793.74µs | +1.7% |  | 481.00µs | 1.038ms | 23 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.282ms | +1.2% | +50.6% ⚠︎ | 1.509ms | 4.032ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.318ms | -1.8% | +53.2% ⚠︎ | 1.517ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.230ms | -2.9% | +51.0% ⚠︎ | 1.464ms | 3.908ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.162ms | +0.1% | +57.1% ⚠︎ | 1.368ms | 4.087ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.443ms | -4.4% | +64.9% ⚠︎ | 866.42µs | 2.503ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.170ms | +2.0% | +54.4% ⚠︎ | 1.394ms | 3.535ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.178ms | +1.8% | +56.8% ⚠︎ | 1.382ms | 3.549ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 225.21µs | +2.4% | +104.4% ⚠︎ | 112.34µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 95.96µs | +0.7% | +47.9% ⚠︎ | 63.40µs | 153.96µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.125ms | +1.6% | +51.7% ⚠︎ | 736.21µs | 1.901ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.261ms | -4.3% | +68.7% ⚠︎ | 756.24µs | 2.155ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.339ms | -1.3% | +76.5% ⚠︎ | 763.62µs | 2.307ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 30.84µs | +0.4% | +40.0% ⚠︎ | 21.24µs | 55.97µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 32.86µs | -2.9% | +46.6% ⚠︎ | 21.99µs | 56.01µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 54.85µs | -4.8% | +71.1% ⚠︎ | 32.23µs | 75.53µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.039ms | +7.6% | +63.3% ⚠︎ | 635.40µs | 1.717ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
