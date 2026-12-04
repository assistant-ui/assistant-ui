## aui-perf nightly record

_93 points · 2026-09-03T05:27:14.273Z to 2026-12-04T04:29:22.609Z · latest runner: Intel(R) Xeon(R) 6973P-C · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 487.84µs | -16.0% | +21.2% ⚠︎ | 371.34µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 760.33µs | -14.9% | +38.6% ⚠︎ | 516.00µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 29.29µs | -19.7% | +17.7% ⚠︎ | 23.60µs | 58.39µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 325.80µs | -12.8% | +4.6% | 283.89µs | 684.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.060ms | -15.2% | +6.4% | 4.419ms | 10.600ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 139.61µs | -12.4% | +12.2% ⚠︎ | 118.58µs | 289.54µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.261ms | -12.6% | +9.0% | 1.102ms | 2.673ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.067ms | -14.6% | +8.9% | 4.374ms | 10.547ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 5.71µs | -14.3% | +21.7% ⚠︎ | 4.36µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 47.53µs | -15.1% | +18.6% ⚠︎ | 36.02µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 189.22µs | -14.8% | +20.7% ⚠︎ | 141.91µs | 348.01µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 53.55µs | -11.7% |  | 35.87µs | 142.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 30.17µs | -3.3% |  | 17.71µs | 85.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 32.44µs | -0.7% |  | 16.08µs | 86.10µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 174.01µs | -25.8% |  | 123.04µs | 348.12µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 44.65µs | -3.4% | +36.8% ⚠︎ | 30.82µs | 76.80µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 519.39µs | +9.8% | +61.3% ⚠︎ | 302.91µs | 724.04µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.19µs | -5.2% | +53.6% ⚠︎ | 3.81µs | 10.47µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 47.99µs | -15.6% | +34.0% ⚠︎ | 32.90µs | 86.47µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 391.50µs | -16.4% | +25.5% ⚠︎ | 285.79µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.290ms | -15.4% | +16.4% ⚠︎ | 2.554ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 12.831ms | -15.6% | +15.5% ⚠︎ | 9.985ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.226ms | -26.7% |  | 2.086ms | 4.387ms | 16 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 58.235ms | -23.2% |  | 58.235ms | 110.796ms | 16 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 11.318ms | -24.0% |  | 11.318ms | 20.271ms | 16 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 157.46µs | -25.7% | -4.0% | 141.46µs | 366.16µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.462ms | -32.7% | -9.6% | 1.346ms | 3.549ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 5.840ms | -33.0% | -9.3% | 5.326ms | 14.192ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 197.58µs | -15.6% | +71.3% ⚠︎ | 106.15µs | 292.71µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.785ms | -9.1% | +105.8% ⚠︎ | 786.03µs | 2.447ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 43.73µs | +4.3% | +51.8% ⚠︎ | 26.72µs | 71.30µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 435.37µs | +2.6% | +45.7% ⚠︎ | 278.76µs | 718.31µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.354ms | +1.6% | +46.7% ⚠︎ | 1.498ms | 3.860ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 56.05µs | +6.6% | +75.5% ⚠︎ | 30.49µs | 82.07µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 566.77µs | +6.1% | +75.7% ⚠︎ | 310.12µs | 833.08µs | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.149ms | +9.6% | +84.2% ⚠︎ | 1.644ms | 4.389ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 24.98µs | -9.9% | +43.2% ⚠︎ | 16.04µs | 42.88µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 238.84µs | -12.6% | +39.5% ⚠︎ | 158.01µs | 423.12µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.279ms | -11.6% | +39.1% ⚠︎ | 851.76µs | 2.231ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.15µs | -9.8% | +26.2% ⚠︎ | 0.11µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.27µs | -5.2% | +27.2% ⚠︎ | 0.20µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.47µs | -15.5% | +22.7% ⚠︎ | 1.09µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.34µs | -4.9% | +15.4% ⚠︎ | 0.27µs | 0.70µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.11µs | -3.4% | +47.9% ⚠︎ | 1.38µs | 3.51µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 18.82µs | -5.9% | +46.4% ⚠︎ | 12.04µs | 31.89µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 107.69µs | -5.4% | +65.8% ⚠︎ | 59.12µs | 148.42µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 585.98µs | -6.1% | +60.0% ⚠︎ | 346.91µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.787ms | -4.4% | +45.9% ⚠︎ | 1.133ms | 2.839ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 110.01µs | -1.6% | +28.8% ⚠︎ | 79.58µs | 208.98µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.318ms | -4.3% | +44.0% ⚠︎ | 1.498ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 310.92µs | -8.2% | +35.7% ⚠︎ | 211.20µs | 516.21µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 454.29µs | -8.8% | +44.0% ⚠︎ | 288.59µs | 738.31µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 4.792ms | -11.8% | +42.3% ⚠︎ | 3.149ms | 8.120ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 444.59µs | -2.4% | +17.3% ⚠︎ | 319.48µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 13.298ms | -10.5% | +47.2% ⚠︎ | 8.393ms | 25.457ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.140ms | -11.4% | +36.8% ⚠︎ | 1.456ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.605ms | -9.8% | +44.2% ⚠︎ | 1.041ms | 2.860ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 1.920ms | +1.1% | +51.9% ⚠︎ | 1.186ms | 3.532ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.097ms | -0.8% | +48.1% ⚠︎ | 1.335ms | 3.813ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 12.563ms | -1.8% | +28.8% ⚠︎ | 9.073ms | 22.986ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 13.694ms | -2.0% | +25.1% ⚠︎ | 10.256ms | 24.553ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.177ms | +2.4% | +152.7% ⚠︎ | 440.23µs | 1.659ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 1.873ms | -4.4% | +72.7% ⚠︎ | 1.050ms | 3.633ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.350ms | -6.0% | +44.3% ⚠︎ | 4.115ms | 11.468ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.606ms | +20.6% | +44.2% ⚠︎ | 1.109ms | 1.793ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.825ms | +25.6% | +76.7% ⚠︎ | 1.027ms | 2.774ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 3.966ms | +2.7% | +33.4% ⚠︎ | 2.593ms | 8.515ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 174.41µs | -21.4% | +48.0% ⚠︎ | 114.09µs | 364.98µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.514ms | -20.1% | +31.5% ⚠︎ | 1.069ms | 2.948ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 169.477ms | -8.2% | +37.9% ⚠︎ | 115.765ms | 315.896ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 7.390ms | -20.9% | +28.5% ⚠︎ | 5.344ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.12µs | -28.8% | +7.0% | 1.00µs | 2.38µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 4.92µs | -20.6% | -5.5% | 4.82µs | 10.92µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 24.77µs | -12.8% | +34.3% ⚠︎ | 16.92µs | 48.41µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.37µs | -3.2% | +13.4% ⚠︎ | 3.08µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 14.37µs | -23.2% | +10.8% ⚠︎ | 12.03µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 42.54µs | -2.2% | +12.1% ⚠︎ | 30.35µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 169.24µs | -19.2% | +9.8% | 138.29µs | 347.79µs | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.157ms | -11.4% | +110.0% ⚠︎ | 1.854ms | 8.611ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 22.179ms | -22.5% | +52.6% ⚠︎ | 13.949ms | 56.308ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 281.437ms | -19.8% | +27.8% ⚠︎ | 182.087ms | 561.414ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 372.03µs | -9.8% | +95.1% ⚠︎ | 185.96µs | 673.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 660.17µs | -9.9% | +102.8% ⚠︎ | 315.10µs | 1.039ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 2.809ms | -10.6% | +85.0% ⚠︎ | 1.423ms | 5.904ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 341.95µs | -13.7% | +83.3% ⚠︎ | 180.48µs | 675.28µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.092ms | -3.7% | +102.3% ⚠︎ | 534.65µs | 1.857ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 7.637ms | -11.9% | +62.7% ⚠︎ | 4.782ms | 20.626ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 388.76µs | -1.5% | +125.1% ⚠︎ | 165.84µs | 710.78µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 818.50µs | -8.6% | +112.0% ⚠︎ | 365.89µs | 1.290ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.352ms | -13.5% | +96.2% ⚠︎ | 2.541ms | 15.089ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 152.32µs | -4.9% | +80.6% ⚠︎ | 84.15µs | 344.03µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 325.96µs | -14.2% | +74.2% ⚠︎ | 176.94µs | 582.62µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.464ms | -17.5% | +85.8% ⚠︎ | 1.158ms | 5.662ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 13.94µs | +24.6% | +110.2% ⚠︎ | 6.31µs | 25.51µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 24.11µs | +2.4% | +58.9% ⚠︎ | 14.38µs | 42.70µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 180.90µs | -10.8% | +60.8% ⚠︎ | 101.89µs | 288.07µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 496.45µs | +16.4% | +177.7% ⚠︎ | 172.05µs | 760.55µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 894.49µs | -1.1% | +135.2% ⚠︎ | 369.62µs | 1.271ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 5.800ms | -6.1% | +104.1% ⚠︎ | 2.728ms | 15.054ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 140.66µs | -12.8% | +22.2% ⚠︎ | 108.91µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.280ms | -14.3% | +22.4% ⚠︎ | 999.64µs | 2.346ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 646.98µs | -12.7% | +20.9% ⚠︎ | 503.83µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 160.51µs | -13.7% | +17.2% ⚠︎ | 125.86µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.394ms | -17.7% | +12.4% ⚠︎ | 1.148ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 713.55µs | -16.9% | +14.1% ⚠︎ | 583.09µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 216.83µs | -8.6% | +38.9% ⚠︎ | 146.98µs | 356.77µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 15.162ms | -15.8% | +29.0% ⚠︎ | 10.932ms | 28.310ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 583.269ms | -13.0% | +89.6% ⚠︎ | 294.483ms | 810.218ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 120.63µs | -10.3% | +14.8% ⚠︎ | 93.28µs | 243.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 958.52µs | -16.8% | +7.7% | 786.61µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 501.96µs | -14.9% | +11.3% ⚠︎ | 391.90µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 130.21µs | -18.4% |  | 98.43µs | 215.84µs | 25 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 618.74µs | -16.0% |  | 457.68µs | 1.006ms | 25 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 144.76µs | -14.0% |  | 108.43µs | 237.00µs | 25 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 660.78µs | -17.6% |  | 481.00µs | 1.038ms | 25 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.036ms | -12.1% | +24.5% ⚠︎ | 1.509ms | 4.032ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.056ms | -13.3% | +26.8% ⚠︎ | 1.517ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.018ms | -9.4% | +27.5% ⚠︎ | 1.464ms | 3.908ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.002ms | -5.8% | +38.4% ⚠︎ | 1.368ms | 4.087ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.278ms | -18.5% | +36.6% ⚠︎ | 866.42µs | 2.503ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 1.932ms | -17.0% | +31.4% ⚠︎ | 1.394ms | 3.535ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 1.934ms | -14.1% | +30.7% ⚠︎ | 1.382ms | 3.549ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 159.24µs | -37.3% | +31.9% ⚠︎ | 113.51µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 80.09µs | -4.7% | +21.5% ⚠︎ | 64.09µs | 153.96µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.022ms | -15.2% | +29.1% ⚠︎ | 736.21µs | 1.901ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.124ms | -16.7% | +39.9% ⚠︎ | 756.24µs | 2.155ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.212ms | -12.0% | +50.2% ⚠︎ | 763.62µs | 2.307ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 27.50µs | -14.8% | +19.8% ⚠︎ | 21.24µs | 55.97µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 29.70µs | -15.9% | +26.0% ⚠︎ | 21.99µs | 56.01µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 41.08µs | -29.2% | +21.7% ⚠︎ | 32.23µs | 75.53µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 874.83µs | -14.7% | +33.6% ⚠︎ | 635.40µs | 1.717ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
