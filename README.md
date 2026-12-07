## aui-perf nightly record

_95 points · 2026-09-03T05:27:14.273Z to 2026-12-07T04:33:03.883Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 524.45µs | -5.0% | +40.5% ⚠︎ | 371.34µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 798.88µs | +0.4% | +51.7% ⚠︎ | 516.00µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 32.39µs | -1.3% | +27.9% ⚠︎ | 23.73µs | 58.39µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 350.64µs | -1.7% | +16.8% ⚠︎ | 287.24µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.446ms | -1.3% | +14.9% ⚠︎ | 4.498ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 147.68µs | -2.5% | +15.7% ⚠︎ | 119.90µs | 289.54µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.336ms | -2.5% | +13.4% ⚠︎ | 1.120ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.391ms | -3.0% | +14.6% ⚠︎ | 4.535ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.18µs | -2.2% | +41.6% ⚠︎ | 4.37µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 51.19µs | -3.6% | +42.1% ⚠︎ | 37.34µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 200.96µs | -4.8% | +41.6% ⚠︎ | 143.17µs | 348.01µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 57.98µs | +6.5% | +53.0% ⚠︎ | 35.87µs | 142.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 31.55µs | +2.6% | +69.2% ⚠︎ | 17.71µs | 85.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 34.03µs | +5.9% | +87.3% ⚠︎ | 16.08µs | 86.10µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 187.83µs | -4.3% | +34.5% ⚠︎ | 123.04µs | 348.12µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 47.28µs | +1.8% | +45.3% ⚠︎ | 30.82µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 447.02µs | -6.1% | +41.8% ⚠︎ | 302.91µs | 724.04µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.60µs | +6.3% | +50.2% ⚠︎ | 3.81µs | 10.47µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 50.73µs | +0.7% | +43.4% ⚠︎ | 32.90µs | 86.47µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 421.20µs | -2.8% | +47.4% ⚠︎ | 285.79µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.540ms | -3.4% | +38.6% ⚠︎ | 2.566ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 13.714ms | -4.1% | +36.3% ⚠︎ | 9.985ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.432ms | -0.8% |  | 2.086ms | 4.387ms | 18 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 59.473ms | -5.4% |  | 58.235ms | 110.796ms | 18 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 11.698ms | -1.8% |  | 11.318ms | 20.271ms | 18 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 170.91µs | -16.7% | +19.2% ⚠︎ | 141.46µs | 366.16µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.601ms | -19.0% | +18.9% ⚠︎ | 1.375ms | 3.549ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.272ms | -21.6% | +17.8% ⚠︎ | 5.418ms | 14.192ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 189.61µs | -6.8% | +68.0% ⚠︎ | 106.15µs | 292.71µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.377ms | +5.2% | +58.3% ⚠︎ | 786.03µs | 2.447ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 48.12µs | +14.3% | +60.3% ⚠︎ | 26.72µs | 71.30µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 472.45µs | +12.3% | +55.8% ⚠︎ | 278.76µs | 718.31µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.520ms | +10.6% | +60.8% ⚠︎ | 1.498ms | 3.860ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 60.72µs | +14.2% | +67.4% ⚠︎ | 30.49µs | 82.07µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 611.44µs | +15.6% | +65.4% ⚠︎ | 310.12µs | 833.08µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.334ms | +17.5% | +71.4% ⚠︎ | 1.644ms | 4.389ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 27.38µs | -0.7% | +44.7% ⚠︎ | 16.04µs | 42.88µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 261.41µs | -0.2% | +42.8% ⚠︎ | 158.01µs | 423.12µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.403ms | -1.0% | +40.3% ⚠︎ | 851.76µs | 2.231ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.17µs | -4.3% | +45.7% ⚠︎ | 0.11µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.30µs | -1.5% | +47.8% ⚠︎ | 0.20µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.56µs | -1.1% | +43.4% ⚠︎ | 1.11µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.38µs | -1.6% | +40.8% ⚠︎ | 0.27µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.27µs | -2.3% | +53.3% ⚠︎ | 1.38µs | 3.51µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 20.04µs | +1.1% | +49.7% ⚠︎ | 12.04µs | 31.89µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 112.82µs | -2.1% | +54.3% ⚠︎ | 59.12µs | 148.42µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 658.34µs | +3.1% | +58.3% ⚠︎ | 346.91µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.946ms | -0.6% | +42.8% ⚠︎ | 1.133ms | 2.839ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.16µs | +0.2% | +48.5% ⚠︎ | 79.93µs | 208.98µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.522ms | -0.7% | +42.0% ⚠︎ | 1.498ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 338.58µs | -0.6% | +45.0% ⚠︎ | 211.20µs | 516.21µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 503.27µs | -2.3% | +47.2% ⚠︎ | 288.59µs | 738.31µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.732ms | -1.2% | +40.2% ⚠︎ | 3.149ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 481.83µs | +3.3% | +50.8% ⚠︎ | 320.59µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 14.489ms | -1.0% | +40.3% ⚠︎ | 8.393ms | 25.457ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.266ms | -3.1% | +38.8% ⚠︎ | 1.456ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.823ms | +1.6% | +61.2% ⚠︎ | 1.041ms | 2.860ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.087ms | +2.6% | +57.6% ⚠︎ | 1.186ms | 3.532ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.239ms | +0.4% | +48.9% ⚠︎ | 1.335ms | 3.813ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.579ms | -0.8% | +41.2% ⚠︎ | 9.073ms | 22.986ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.737ms | -0.5% | +32.3% ⚠︎ | 10.256ms | 24.553ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.185ms | +0.2% | +122.0% ⚠︎ | 440.23µs | 1.659ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.959ms | +0.6% | +67.2% ⚠︎ | 1.050ms | 3.633ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.729ms | +2.6% | +50.0% ⚠︎ | 4.115ms | 11.468ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.563ms | -5.5% | +40.9% ⚠︎ | 1.113ms | 1.793ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.937ms | +0.6% | +72.7% ⚠︎ | 1.027ms | 2.774ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 5.907ms | -2.1% | +94.5% ⚠︎ | 2.787ms | 8.515ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 187.56µs | -5.3% | +55.3% ⚠︎ | 114.09µs | 364.98µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.634ms | +0.9% | +46.2% ⚠︎ | 1.069ms | 2.948ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 185.378ms | +2.6% | +46.9% ⚠︎ | 115.765ms | 315.896ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 7.856ms | +0.1% | +40.1% ⚠︎ | 5.344ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.22µs | +0.5% | +19.9% ⚠︎ | 1.00µs | 2.38µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.30µs | -1.7% | -2.6% | 4.82µs | 10.92µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 25.33µs | -0.6% | +3.2% | 16.92µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.69µs | -0.6% | +52.0% ⚠︎ | 3.27µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.41µs | +0.6% | +11.3% ⚠︎ | 12.03µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 45.74µs | +0.0% | +50.7% ⚠︎ | 31.45µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 177.12µs | -7.9% | +27.4% ⚠︎ | 138.29µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.637ms | +9.2% | +124.8% ⚠︎ | 1.854ms | 8.611ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 24.042ms | +0.4% | +72.2% ⚠︎ | 13.949ms | 56.308ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 329.307ms | +7.5% | +80.9% ⚠︎ | 185.247ms | 561.414ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 384.26µs | +5.1% | +86.9% ⚠︎ | 186.07µs | 673.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 705.43µs | +14.9% | +92.6% ⚠︎ | 315.10µs | 1.039ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.070ms | -0.7% | +83.1% ⚠︎ | 1.423ms | 5.904ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 377.96µs | +1.6% | +81.1% ⚠︎ | 180.48µs | 675.28µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.328ms | +18.4% | +105.6% ⚠︎ | 534.65µs | 1.857ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.007ms | +9.8% | +67.2% ⚠︎ | 4.782ms | 20.626ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 375.50µs | +15.4% | +90.0% ⚠︎ | 165.84µs | 710.78µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 979.96µs | +16.2% | +111.9% ⚠︎ | 365.89µs | 1.290ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.842ms | +3.6% | +83.9% ⚠︎ | 2.541ms | 15.089ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 155.68µs | +4.5% | +83.5% ⚠︎ | 84.15µs | 344.03µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 389.23µs | +5.2% | +90.0% ⚠︎ | 176.94µs | 582.62µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.682ms | -4.1% | +86.0% ⚠︎ | 1.158ms | 5.662ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 15.27µs | +0.1% | +120.0% ⚠︎ | 6.31µs | 25.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 25.92µs | -2.0% | +64.1% ⚠︎ | 14.38µs | 42.70µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 199.19µs | -0.4% | +51.2% ⚠︎ | 101.89µs | 288.07µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 493.29µs | +4.4% | +150.5% ⚠︎ | 179.29µs | 760.55µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 1.012ms | +15.2% | +121.0% ⚠︎ | 369.62µs | 1.271ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.957ms | -2.1% | +73.9% ⚠︎ | 2.728ms | 13.244ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 151.15µs | -4.9% | +30.2% ⚠︎ | 108.91µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.394ms | -1.0% | +31.5% ⚠︎ | 1.002ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 695.64µs | -3.2% | +29.9% ⚠︎ | 506.55µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 174.98µs | -0.2% | +39.0% ⚠︎ | 128.47µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.510ms | -2.8% | +30.5% ⚠︎ | 1.160ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 764.44µs | -2.2% | +31.1% ⚠︎ | 584.45µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 233.37µs | -4.2% | +37.2% ⚠︎ | 146.98µs | 356.77µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 16.365ms | -0.2% | +34.8% ⚠︎ | 10.972ms | 28.310ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 642.113ms | -0.3% | +46.6% ⚠︎ | 294.483ms | 810.218ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 129.17µs | -1.4% | +38.5% ⚠︎ | 95.75µs | 243.98µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.030ms | -4.0% | +30.9% ⚠︎ | 807.81µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 529.40µs | -2.0% | +35.1% ⚠︎ | 415.46µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 147.22µs | -5.1% |  | 98.43µs | 215.84µs | 27 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 707.40µs | +2.2% |  | 457.68µs | 1.006ms | 27 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 161.34µs | -2.0% |  | 108.43µs | 237.00µs | 27 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 751.61µs | +1.7% |  | 481.00µs | 1.038ms | 27 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.197ms | -0.7% | +30.7% ⚠︎ | 1.509ms | 4.032ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.192ms | -2.8% | +29.4% ⚠︎ | 1.517ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.166ms | -0.5% | +30.2% ⚠︎ | 1.464ms | 3.908ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.135ms | +0.5% | +52.8% ⚠︎ | 1.368ms | 4.087ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.360ms | -4.3% | +36.1% ⚠︎ | 866.42µs | 2.503ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.087ms | -2.1% | +43.6% ⚠︎ | 1.394ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.145ms | -2.1% | +45.7% ⚠︎ | 1.382ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 156.73µs | -11.4% | +37.5% ⚠︎ | 113.51µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 92.32µs | -3.0% | +44.0% ⚠︎ | 64.18µs | 153.96µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.108ms | -0.3% | +46.5% ⚠︎ | 736.21µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.212ms | -0.5% | +42.5% ⚠︎ | 756.24µs | 2.155ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.292ms | +0.6% | +44.5% ⚠︎ | 763.62µs | 2.307ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 29.50µs | -1.9% | +34.9% ⚠︎ | 21.24µs | 55.97µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 32.18µs | -0.6% | +46.2% ⚠︎ | 21.99µs | 56.01µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 44.94µs | -3.8% | +29.5% ⚠︎ | 32.78µs | 75.53µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 951.87µs | -5.0% | +39.1% ⚠︎ | 635.40µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
