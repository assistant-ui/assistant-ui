## aui-perf nightly record

_94 points · 2026-09-03T05:27:14.273Z to 2026-12-06T04:30:17.135Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.14.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 560.67µs | -36.7% | +45.6% ⚠︎ | 371.34µs | 885.55µs | 29 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 842.21µs | -34.7% | +61.9% ⚠︎ | 516.00µs | 1.290ms | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 35.83µs | -33.8% | +51.8% ⚠︎ | 23.73µs | 58.39µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 366.90µs | -42.4% | +29.2% ⚠︎ | 287.24µs | 684.93µs | 29 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.647ms | -43.1% | +27.8% ⚠︎ | 4.498ms | 10.600ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 153.70µs | -43.7% | +29.6% ⚠︎ | 119.90µs | 289.54µs | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.399ms | -44.1% | +26.9% ⚠︎ | 1.120ms | 2.673ms | 29 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.577ms | -43.4% | +27.5% ⚠︎ | 4.535ms | 10.547ms | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.44µs | -38.5% | +45.4% ⚠︎ | 4.36µs | 10.48µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 54.81µs | -37.7% | +45.0% ⚠︎ | 36.02µs | 88.01µs | 29 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 213.97µs | -37.9% | +44.1% ⚠︎ | 141.91µs | 348.01µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 65.48µs | -37.2% | +76.7% ⚠︎ | 35.87µs | 142.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 33.32µs | -45.9% | +86.0% ⚠︎ | 17.71µs | 85.03µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 36.27µs | -38.9% | +110.2% ⚠︎ | 16.08µs | 86.10µs | 29 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 202.74µs | -33.8% | +60.7% ⚠︎ | 123.04µs | 348.12µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 50.71µs | -28.6% | +62.1% ⚠︎ | 30.82µs | 76.80µs | 29 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 448.86µs | -30.4% | +44.7% ⚠︎ | 302.91µs | 724.04µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.88µs | -27.9% | +76.1% ⚠︎ | 3.81µs | 10.47µs | 29 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 53.64µs | -30.5% | +59.6% ⚠︎ | 32.90µs | 86.47µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 430.42µs | -43.9% | +40.5% ⚠︎ | 285.79µs | 779.49µs | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.621ms | -43.4% | +30.1% ⚠︎ | 2.554ms | 6.394ms | 29 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 14.125ms | -44.0% | +24.0% ⚠︎ | 9.985ms | 25.226ms | 29 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.691ms | -28.2% |  | 2.086ms | 4.387ms | 17 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 72.930ms | -31.3% |  | 58.235ms | 110.796ms | 17 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 13.175ms | -24.9% |  | 11.318ms | 20.271ms | 17 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 173.84µs | -52.0% | +10.5% ⚠︎ | 141.46µs | 366.16µs | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 1.613ms | -54.2% | +3.1% | 1.346ms | 3.549ms | 29 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 6.363ms | -54.4% | -0.1% | 5.326ms | 14.192ms | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 224.07µs | -17.9% | +102.4% ⚠︎ | 106.15µs | 292.71µs | 29 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.544ms | -23.1% | +80.7% ⚠︎ | 786.03µs | 2.447ms | 29 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 48.55µs | -24.8% | +79.5% ⚠︎ | 26.72µs | 71.30µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 488.94µs | -24.5% | +71.3% ⚠︎ | 278.76µs | 718.31µs | 29 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.638ms | -22.9% | +73.7% ⚠︎ | 1.498ms | 3.860ms | 29 |
| external-message-conversion › core: external message tool results › 100 matches | 61.91µs | -18.9% | +91.8% ⚠︎ | 30.49µs | 82.07µs | 29 |
| external-message-conversion › core: external message tool results › 1000 matches | 644.43µs | -15.7% | +99.1% ⚠︎ | 310.12µs | 833.08µs | 29 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.431ms | -14.6% | +103.0% ⚠︎ | 1.644ms | 4.389ms | 29 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 27.85µs | -29.6% | +62.9% ⚠︎ | 16.04µs | 42.88µs | 29 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 265.86µs | -31.3% | +59.1% ⚠︎ | 158.01µs | 423.12µs | 29 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.468ms | -28.7% | +61.8% ⚠︎ | 851.76µs | 2.231ms | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.18µs | -33.9% | +56.2% ⚠︎ | 0.11µs | 0.29µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.31µs | -33.6% | +54.7% ⚠︎ | 0.20µs | 0.49µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.59µs | -40.6% | +36.0% ⚠︎ | 1.09µs | 2.68µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.39µs | -38.4% | +31.5% ⚠︎ | 0.27µs | 0.70µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.36µs | -26.9% | +69.6% ⚠︎ | 1.38µs | 3.51µs | 29 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 21.03µs | -29.2% | +71.7% ⚠︎ | 12.04µs | 31.89µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 118.07µs | -15.9% | +90.5% ⚠︎ | 59.12µs | 148.42µs | 29 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 662.30µs | -15.8% | +88.7% ⚠︎ | 346.91µs | 916.29µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.992ms | -26.8% | +72.8% ⚠︎ | 1.133ms | 2.839ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.79µs | -42.8% | +45.5% ⚠︎ | 79.58µs | 208.98µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.570ms | -27.7% | +68.8% ⚠︎ | 1.498ms | 3.904ms | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 349.33µs | -30.8% | +62.6% ⚠︎ | 211.20µs | 516.21µs | 29 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 510.18µs | -21.5% | +70.1% ⚠︎ | 288.59µs | 738.31µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.749ms | -27.2% | +78.0% ⚠︎ | 3.149ms | 8.120ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 484.43µs | -50.9% | +33.0% ⚠︎ | 319.48µs | 985.62µs | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 15.195ms | -28.7% | +75.1% ⚠︎ | 8.393ms | 25.457ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.362ms | -33.9% | +59.6% ⚠︎ | 1.456ms | 3.906ms | 29 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.806ms | -27.1% | +67.3% ⚠︎ | 1.041ms | 2.860ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.101ms | -32.7% | +73.5% ⚠︎ | 1.186ms | 3.532ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.263ms | -30.8% | +65.4% ⚠︎ | 1.335ms | 3.813ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.745ms | -36.5% | +49.9% ⚠︎ | 9.073ms | 22.986ms | 29 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.913ms | -34.5% | +43.2% ⚠︎ | 10.256ms | 24.553ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.182ms | -23.7% | +150.8% ⚠︎ | 440.23µs | 1.659ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.102ms | -31.8% | +95.9% ⚠︎ | 1.050ms | 3.633ms | 29 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.079ms | -28.3% | +69.2% ⚠︎ | 4.115ms | 11.468ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.565ms | -12.7% | +38.4% ⚠︎ | 1.109ms | 1.793ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.002ms | -27.8% | +93.8% ⚠︎ | 1.027ms | 2.774ms | 29 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.175ms | -27.5% | +138.2% ⚠︎ | 2.787ms | 8.515ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 212.17µs | -34.6% | +83.8% ⚠︎ | 114.09µs | 364.98µs | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.820ms | -34.6% | +68.1% ⚠︎ | 1.069ms | 2.948ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 191.055ms | -29.9% | +62.2% ⚠︎ | 115.765ms | 315.896ms | 29 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.986ms | -30.9% | +68.1% ⚠︎ | 5.344ms | 13.881ms | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.33µs | -43.4% | +29.7% ⚠︎ | 1.00µs | 2.38µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.86µs | -43.5% | +19.2% ⚠︎ | 4.82µs | 10.92µs | 29 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 29.23µs | -27.7% | +66.6% ⚠︎ | 16.92µs | 48.41µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.73µs | -49.9% | +23.9% ⚠︎ | 3.08µs | 9.44µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 15.67µs | -32.3% | +17.2% ⚠︎ | 12.03µs | 24.35µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 46.03µs | -50.8% | +24.9% ⚠︎ | 30.35µs | 93.48µs | 29 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 186.39µs | -32.4% | +29.0% ⚠︎ | 138.29µs | 347.79µs | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.521ms | -22.6% | +126.6% ⚠︎ | 1.854ms | 8.611ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 26.035ms | -35.0% | +84.4% ⚠︎ | 13.949ms | 56.308ms | 29 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 341.842ms | -22.4% | +48.0% ⚠︎ | 182.087ms | 561.414ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 360.77µs | -43.2% | +94.0% ⚠︎ | 186.07µs | 673.14µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 668.16µs | -28.0% | +102.0% ⚠︎ | 315.10µs | 1.039ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.175ms | -28.6% | +114.4% ⚠︎ | 1.423ms | 5.904ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 352.24µs | -40.4% | +80.2% ⚠︎ | 180.48µs | 675.28µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.246ms | -16.9% | +130.5% ⚠︎ | 534.65µs | 1.857ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.938ms | -21.2% | +74.3% ⚠︎ | 4.782ms | 20.626ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 384.26µs | -37.5% | +105.4% ⚠︎ | 165.84µs | 710.78µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 918.95µs | -25.5% | +132.5% ⚠︎ | 365.89µs | 1.290ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 5.783ms | -24.8% | +118.8% ⚠︎ | 2.541ms | 15.089ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 154.09µs | -52.1% | +58.0% ⚠︎ | 84.15µs | 344.03µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 361.64µs | -37.3% | +90.1% ⚠︎ | 176.94µs | 582.62µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.802ms | -20.2% | +110.4% ⚠︎ | 1.158ms | 5.662ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 16.08µs | -37.0% | +151.3% ⚠︎ | 6.31µs | 25.51µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 26.98µs | -36.8% | +80.6% ⚠︎ | 14.38µs | 42.70µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 206.80µs | -24.9% | +88.3% ⚠︎ | 101.89µs | 288.07µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 531.00µs | -26.1% | +208.6% ⚠︎ | 179.29µs | 760.55µs | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 979.34µs | -13.0% | +147.6% ⚠︎ | 369.62µs | 1.271ms | 29 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.148ms | -25.8% | +92.8% ⚠︎ | 2.728ms | 13.244ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 158.00µs | -37.5% | +41.2% ⚠︎ | 108.91µs | 274.93µs | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.436ms | -35.6% | +43.7% ⚠︎ | 1.002ms | 2.346ms | 29 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 727.83µs | -35.2% | +44.5% ⚠︎ | 506.55µs | 1.189ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 184.73µs | -41.8% | +37.8% ⚠︎ | 125.86µs | 330.48µs | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.636ms | -39.6% | +42.5% ⚠︎ | 1.157ms | 2.744ms | 29 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 821.16µs | -39.8% | +36.0% ⚠︎ | 583.09µs | 1.402ms | 29 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 237.63µs | -30.9% | +60.3% ⚠︎ | 146.98µs | 356.77µs | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 17.744ms | -30.8% | +62.3% ⚠︎ | 10.972ms | 28.310ms | 29 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 658.275ms | +10.3% | +120.8% ⚠︎ | 294.483ms | 810.218ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 136.93µs | -43.2% | +32.2% ⚠︎ | 93.28µs | 243.98µs | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.110ms | -43.9% | +27.0% ⚠︎ | 786.61µs | 1.977ms | 29 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 566.19µs | -43.7% | +27.3% ⚠︎ | 391.90µs | 1.006ms | 29 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 162.25µs | -22.8% |  | 98.43µs | 215.84µs | 26 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 755.00µs | -21.4% |  | 457.68µs | 1.006ms | 26 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 180.34µs | -21.4% |  | 108.43µs | 237.00µs | 26 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 823.33µs | -19.1% |  | 481.00µs | 1.038ms | 26 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.380ms | -30.3% | +40.6% ⚠︎ | 1.509ms | 4.032ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.390ms | -29.7% | +45.2% ⚠︎ | 1.517ms | 3.883ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.375ms | -29.3% | +46.3% ⚠︎ | 1.464ms | 3.908ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.178ms | -39.3% | +46.2% ⚠︎ | 1.368ms | 4.087ms | 29 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.508ms | -29.9% | +56.0% ⚠︎ | 866.42µs | 2.503ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.127ms | -37.6% | +45.0% ⚠︎ | 1.394ms | 3.535ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.124ms | -35.5% | +44.7% ⚠︎ | 1.382ms | 3.549ms | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 228.22µs | -6.7% | +99.9% ⚠︎ | 113.51µs | 308.72µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 93.37µs | -33.3% | +44.0% ⚠︎ | 64.09µs | 153.96µs | 29 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.105ms | -35.3% | +39.8% ⚠︎ | 736.21µs | 1.901ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.254ms | -33.9% | +59.0% ⚠︎ | 756.24µs | 2.155ms | 29 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.350ms | -31.5% | +73.2% ⚠︎ | 763.62µs | 2.307ms | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 30.95µs | -37.8% | +41.4% ⚠︎ | 21.24µs | 55.97µs | 29 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 33.52µs | -33.9% | +49.5% ⚠︎ | 21.99µs | 56.01µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 53.32µs | -20.6% | +65.4% ⚠︎ | 32.78µs | 75.53µs | 29 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 947.92µs | -37.1% | +47.3% ⚠︎ | 635.40µs | 1.717ms | 29 |

informational; points come from different runners of the same class, so read trends, not single deltas.
