## aui-perf nightly record

_96 points · 2026-09-03T05:27:14.273Z to 2026-12-08T04:30:41.336Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 695.64µs | +20.3% | +87.3% ⚠︎ | 375.95µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.042ms | +21.2% | +91.6% ⚠︎ | 516.00µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 42.77µs | +15.4% | +71.4% ⚠︎ | 23.73µs | 58.39µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 500.07µs | +35.4% | +69.4% ⚠︎ | 287.24µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 7.805ms | +35.2% | +67.3% ⚠︎ | 4.498ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 210.85µs | +37.3% | +69.4% ⚠︎ | 119.90µs | 289.54µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.973ms | +41.2% | +72.6% ⚠︎ | 1.120ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 7.790ms | +37.1% | +66.6% ⚠︎ | 4.535ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.28µs | +24.1% | +86.9% ⚠︎ | 4.37µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 69.51µs | +22.7% | +82.1% ⚠︎ | 37.34µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 271.25µs | +20.1% | +89.5% ⚠︎ | 146.96µs | 348.01µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 87.18µs | +30.3% | +130.4% ⚠︎ | 35.87µs | 142.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 50.68µs | +53.5% | +177.5% ⚠︎ | 17.71µs | 85.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 53.11µs | +59.3% | +196.2% ⚠︎ | 16.08µs | 86.10µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 256.20µs | +23.0% | +98.8% ⚠︎ | 123.04µs | 348.12µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 61.91µs | +32.5% | +83.3% ⚠︎ | 30.82µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 504.80µs | +1.1% | +55.7% ⚠︎ | 302.91µs | 724.04µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 8.21µs | +26.1% | +90.3% ⚠︎ | 3.81µs | 10.47µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 65.48µs | +19.0% | +82.2% ⚠︎ | 32.90µs | 86.47µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 580.88µs | +31.3% | +103.3% ⚠︎ | 289.62µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.988ms | +33.2% | +94.4% ⚠︎ | 2.626ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 19.767ms | +32.6% | +98.0% ⚠︎ | 10.385ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.895ms | -0.7% |  | 2.086ms | 4.387ms | 19 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 88.700ms | +25.7% |  | 58.235ms | 110.796ms | 19 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 14.143ms | +4.3% |  | 11.318ms | 20.271ms | 19 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 249.66µs | +19.3% | +76.5% ⚠︎ | 153.48µs | 366.16µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.416ms | +16.7% | +75.6% ⚠︎ | 1.462ms | 3.549ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 9.758ms | +17.5% | +80.1% ⚠︎ | 5.840ms | 14.192ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 217.54µs | +1.2% | +104.9% ⚠︎ | 109.13µs | 292.71µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.689ms | -0.3% | +89.3% ⚠︎ | 786.03µs | 2.447ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 56.13µs | +27.7% | +77.1% ⚠︎ | 26.72µs | 71.30µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 574.36µs | +29.3% | +83.1% ⚠︎ | 278.76µs | 718.31µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 3.043ms | +24.6% | +87.6% ⚠︎ | 1.498ms | 3.860ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 68.54µs | +25.4% | +81.1% ⚠︎ | 30.49µs | 82.07µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 709.79µs | +28.4% | +85.2% ⚠︎ | 310.12µs | 833.08µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.724ms | +24.0% | +84.4% ⚠︎ | 1.644ms | 4.389ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 31.88µs | +12.2% | +67.5% ⚠︎ | 16.04µs | 42.88µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 298.26µs | +7.6% | +57.7% ⚠︎ | 158.01µs | 423.12µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.582ms | +6.8% | +54.0% ⚠︎ | 851.76µs | 2.231ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.21µs | +13.4% | +85.7% ⚠︎ | 0.11µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.36µs | +13.5% | +80.0% ⚠︎ | 0.20µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.13µs | +33.6% | +91.3% ⚠︎ | 1.12µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.48µs | +16.9% | +78.6% ⚠︎ | 0.30µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.55µs | +9.3% | +70.4% ⚠︎ | 1.38µs | 3.51µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 23.14µs | +13.4% | +70.8% ⚠︎ | 12.04µs | 31.89µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 113.16µs | -1.6% | +57.2% ⚠︎ | 59.12µs | 148.42µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 613.21µs | -6.8% | +48.5% ⚠︎ | 346.91µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.128ms | +7.3% | +54.4% ⚠︎ | 1.133ms | 2.839ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 161.05µs | +35.6% | +101.5% ⚠︎ | 80.92µs | 208.98µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.754ms | +7.7% | +54.0% ⚠︎ | 1.498ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 389.70µs | +10.8% | +69.8% ⚠︎ | 211.20µs | 516.21µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 506.99µs | -2.4% | +51.8% ⚠︎ | 288.59µs | 738.31µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 6.113ms | +4.6% | +50.6% ⚠︎ | 3.149ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 762.44µs | +56.4% | +137.8% ⚠︎ | 361.74µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 16.055ms | +5.7% | +55.6% ⚠︎ | 8.393ms | 25.457ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.758ms | +15.1% | +75.9% ⚠︎ | 1.456ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.945ms | +10.1% | +72.5% ⚠︎ | 1.041ms | 2.860ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.418ms | +16.0% | +84.2% ⚠︎ | 1.186ms | 3.532ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.513ms | +12.7% | +69.5% ⚠︎ | 1.335ms | 3.813ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 17.092ms | +23.9% | +75.9% ⚠︎ | 9.073ms | 22.986ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 18.187ms | +23.3% | +65.7% ⚠︎ | 10.256ms | 24.553ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.109ms | -10.8% | +106.9% ⚠︎ | 440.23µs | 1.659ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.279ms | +11.0% | +94.7% ⚠︎ | 1.050ms | 3.633ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.608ms | +12.6% | +70.2% ⚠︎ | 4.115ms | 11.468ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.455ms | -11.6% | +30.7% ⚠︎ | 1.132ms | 1.793ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.194ms | +12.1% | +98.7% ⚠︎ | 1.027ms | 2.774ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.712ms | +9.6% | +134.1% ⚠︎ | 2.787ms | 8.515ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 250.82µs | +14.6% | +110.4% ⚠︎ | 114.09µs | 364.98µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.124ms | +17.6% | +91.0% ⚠︎ | 1.069ms | 2.948ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 226.052ms | +20.9% | +74.6% ⚠︎ | 115.765ms | 315.896ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.663ms | +19.7% | +91.8% ⚠︎ | 5.344ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.83µs | +43.8% | +84.1% ⚠︎ | 1.01µs | 2.38µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 9.37µs | +64.5% | +69.4% ⚠︎ | 4.82µs | 10.92µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 37.71µs | +40.3% | +52.1% ⚠︎ | 16.92µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 5.58µs | +18.1% | +70.9% ⚠︎ | 3.71µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 20.26µs | +24.5% | +48.3% ⚠︎ | 12.03µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 54.44µs | +17.9% | +73.1% ⚠︎ | 36.48µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 227.98µs | +17.5% | +55.6% ⚠︎ | 138.29µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 5.449ms | +18.6% | +165.8% ⚠︎ | 1.854ms | 8.611ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 31.791ms | +13.9% | +127.9% ⚠︎ | 13.959ms | 56.308ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 409.822ms | +18.4% | +121.2% ⚠︎ | 207.959ms | 561.414ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 462.35µs | +23.1% | +126.0% ⚠︎ | 186.07µs | 673.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 769.96µs | +16.5% | +110.7% ⚠︎ | 315.10µs | 1.039ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.598ms | +12.2% | +100.7% ⚠︎ | 1.423ms | 5.904ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 485.67µs | +31.2% | +139.5% ⚠︎ | 180.48µs | 675.28µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.314ms | +9.3% | +107.9% ⚠︎ | 534.65µs | 1.857ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 12.634ms | +33.1% | +129.5% ⚠︎ | 4.782ms | 20.626ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 425.90µs | +9.1% | +117.6% ⚠︎ | 165.84µs | 710.78µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 880.60µs | -11.9% | +86.4% ⚠︎ | 365.89µs | 1.290ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 9.823ms | +52.4% | +204.3% ⚠︎ | 2.541ms | 15.089ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 276.96µs | +80.4% | +224.1% ⚠︎ | 84.15µs | 344.03µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 417.58µs | +3.4% | +109.7% ⚠︎ | 176.94µs | 582.62µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.574ms | -8.7% | +70.4% ⚠︎ | 1.158ms | 5.662ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 19.58µs | +20.9% | +191.8% ⚠︎ | 6.31µs | 25.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 32.79µs | +19.9% | +112.7% ⚠︎ | 14.38µs | 42.70µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 210.94µs | +0.1% | +61.5% ⚠︎ | 101.89µs | 288.07µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 572.14µs | +13.2% | +186.2% ⚠︎ | 179.29µs | 760.55µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 995.78µs | +5.3% | +126.4% ⚠︎ | 369.62µs | 1.271ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 7.524ms | +24.1% | +121.5% ⚠︎ | 2.728ms | 13.244ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 196.78µs | +23.1% | +67.3% ⚠︎ | 108.91µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.735ms | +17.8% | +63.7% ⚠︎ | 1.002ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 877.40µs | +18.5% | +62.8% ⚠︎ | 506.55µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 242.49µs | +33.5% | +88.0% ⚠︎ | 128.47µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.150ms | +33.1% | +85.3% ⚠︎ | 1.160ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.069ms | +31.4% | +82.9% ⚠︎ | 585.67µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 264.76µs | +6.3% | +51.2% ⚠︎ | 146.98µs | 356.77µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 20.690ms | +16.7% | +67.4% ⚠︎ | 10.972ms | 28.310ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 489.253ms | -26.8% | +9.8% | 294.483ms | 810.218ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 188.55µs | +40.4% | +96.9% ⚠︎ | 98.43µs | 243.98µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.545ms | +39.2% | +91.2% ⚠︎ | 845.25µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 790.78µs | +41.2% | +90.3% ⚠︎ | 431.23µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 165.30µs | +2.1% |  | 98.43µs | 215.84µs | 28 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 751.22µs | +0.8% |  | 457.68µs | 1.006ms | 28 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 185.94µs | +7.1% |  | 108.43µs | 237.00µs | 28 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 806.62µs | +1.9% |  | 481.00µs | 1.038ms | 28 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 3.391ms | +43.5% | +93.9% ⚠︎ | 1.509ms | 4.032ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 3.417ms | +44.5% | +95.4% ⚠︎ | 1.517ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 3.348ms | +44.9% | +98.5% ⚠︎ | 1.464ms | 3.908ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.718ms | +24.3% | +87.6% ⚠︎ | 1.368ms | 4.087ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 2.489ms | +64.7% | +159.0% ⚠︎ | 866.42µs | 2.503ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.481ms | +11.7% | +66.0% ⚠︎ | 1.394ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.458ms | +10.3% | +63.6% ⚠︎ | 1.382ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 257.62µs | +12.6% | +117.9% ⚠︎ | 113.51µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 114.52µs | +19.6% | +77.8% ⚠︎ | 64.18µs | 153.96µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.269ms | +9.9% | +58.7% ⚠︎ | 736.21µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.439ms | +10.3% | +68.1% ⚠︎ | 756.24µs | 2.155ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.503ms | +9.5% | +68.7% ⚠︎ | 763.62µs | 2.307ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 38.51µs | +23.7% | +81.3% ⚠︎ | 21.71µs | 55.97µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 40.19µs | +18.6% | +82.7% ⚠︎ | 22.31µs | 56.01µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 53.51µs | -4.3% | +55.3% ⚠︎ | 32.78µs | 75.53µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.136ms | +6.3% | +70.9% ⚠︎ | 635.40µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
