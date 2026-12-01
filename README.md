## aui-perf nightly record

_90 points · 2026-09-03T05:27:14.273Z to 2026-12-01T04:39:15.074Z · latest runner: AMD EPYC 9V74 80-Core Processor · Node v26.13.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 697.83µs | -18.5% | +83.2% ⚠︎ | 367.63µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 1.036ms | -17.7% | +89.1% ⚠︎ | 516.00µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 43.62µs | -23.9% | +62.8% ⚠︎ | 23.60µs | 58.39µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 501.00µs | -24.7% | +54.5% ⚠︎ | 283.89µs | 684.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 7.785ms | -24.0% | +52.0% ⚠︎ | 4.419ms | 10.600ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 209.90µs | -25.6% | +55.3% ⚠︎ | 118.58µs | 289.54µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 2.015ms | -22.8% | +61.4% ⚠︎ | 1.102ms | 2.673ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 7.738ms | -25.8% | +53.1% ⚠︎ | 4.374ms | 10.547ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 8.26µs | -19.4% | +79.7% ⚠︎ | 4.36µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 69.99µs | -16.0% | +81.9% ⚠︎ | 36.02µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 272.26µs | -16.5% | +82.2% ⚠︎ | 141.91µs | 348.01µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 82.23µs | -23.5% |  | 35.87µs | 142.03µs | 26 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 45.31µs | -29.9% |  | 17.71µs | 85.03µs | 26 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 44.11µs | -31.2% |  | 16.08µs | 86.10µs | 26 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 253.83µs | -20.8% |  | 123.04µs | 348.12µs | 26 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 52.91µs | -28.0% | +48.7% ⚠︎ | 30.81µs | 76.80µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 504.84µs | -26.7% | +49.6% ⚠︎ | 302.25µs | 724.04µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 7.50µs | -26.8% | +63.2% ⚠︎ | 3.81µs | 10.47µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 61.24µs | -26.1% | +48.2% ⚠︎ | 32.88µs | 86.47µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 584.37µs | -22.6% | +82.7% ⚠︎ | 285.01µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 4.985ms | -18.1% | +76.5% ⚠︎ | 2.538ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 19.618ms | -18.7% | +75.5% ⚠︎ | 9.923ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.870ms | -30.0% |  | 2.086ms | 4.387ms | 13 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 85.313ms | -16.0% |  | 62.415ms | 110.796ms | 13 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 14.350ms | -23.4% |  | 11.911ms | 20.271ms | 13 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 284.17µs | -21.2% | +55.6% ⚠︎ | 141.46µs | 366.16µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.762ms | -20.5% | +58.7% ⚠︎ | 1.346ms | 3.549ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 10.990ms | -21.1% | +55.5% ⚠︎ | 5.326ms | 14.192ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 223.28µs | -21.5% | +96.1% ⚠︎ | 102.57µs | 292.71µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.556ms | -32.9% | +114.2% ⚠︎ | 648.17µs | 2.447ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 50.08µs | -29.1% | +74.3% ⚠︎ | 26.72µs | 71.30µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 507.39µs | -29.4% | +68.9% ⚠︎ | 278.66µs | 718.31µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.680ms | -30.4% | +63.8% ⚠︎ | 1.497ms | 3.860ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 58.64µs | -23.6% | +82.9% ⚠︎ | 29.73µs | 82.07µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 595.13µs | -23.7% | +81.2% ⚠︎ | 302.89µs | 833.08µs | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.108ms | -27.3% | +79.6% ⚠︎ | 1.603ms | 4.389ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 30.74µs | -23.9% | +76.9% ⚠︎ | 16.04µs | 42.88µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 293.55µs | -26.2% | +70.6% ⚠︎ | 158.01µs | 423.12µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.593ms | -27.4% | +70.5% ⚠︎ | 851.76µs | 2.231ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.21µs | -26.2% | +71.2% ⚠︎ | 0.11µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.38µs | -22.6% | +71.3% ⚠︎ | 0.20µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 2.11µs | -15.9% | +72.5% ⚠︎ | 1.09µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.48µs | -31.1% | +53.3% ⚠︎ | 0.27µs | 0.70µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.50µs | -28.9% | +71.3% ⚠︎ | 1.36µs | 3.51µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 22.84µs | -25.5% | +79.0% ⚠︎ | 12.04µs | 31.89µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 112.47µs | -23.0% | +36.7% ⚠︎ | 59.12µs | 148.42µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 578.44µs | -36.9% | +31.1% ⚠︎ | 346.91µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 2.115ms | -22.4% | +78.7% ⚠︎ | 1.133ms | 2.839ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 161.08µs | -13.6% | +85.5% ⚠︎ | 79.43µs | 208.98µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.750ms | -25.3% | +76.5% ⚠︎ | 1.498ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 390.51µs | -20.8% | +79.3% ⚠︎ | 211.20µs | 516.21µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 502.46µs | -28.2% | +61.2% ⚠︎ | 288.59µs | 738.31µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.654ms | -23.5% | +83.1% ⚠︎ | 3.149ms | 8.120ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 762.65µs | -4.7% | +97.0% ⚠︎ | 319.30µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 16.305ms | -32.3% | +74.7% ⚠︎ | 8.393ms | 25.457ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.737ms | -29.9% | +79.2% ⚠︎ | 1.456ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.936ms | -30.2% | +74.6% ⚠︎ | 1.041ms | 2.860ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.372ms | -21.3% | +87.3% ⚠︎ | 1.186ms | 3.532ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.455ms | -24.8% | +74.1% ⚠︎ | 1.335ms | 3.813ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 16.814ms | -19.4% | +76.5% ⚠︎ | 9.073ms | 22.986ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 17.889ms | -20.3% | +65.5% ⚠︎ | 10.256ms | 24.553ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.109ms | -26.6% | +126.3% ⚠︎ | 440.23µs | 1.659ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.215ms | -27.1% | +96.1% ⚠︎ | 1.044ms | 3.633ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 7.408ms | -25.7% | +62.5% ⚠︎ | 4.115ms | 11.468ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.595ms | +34.6% | +42.0% ⚠︎ | 1.109ms | 1.793ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 2.119ms | +15.1% | +101.4% ⚠︎ | 1.027ms | 2.774ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.589ms | +55.3% | +113.3% ⚠︎ | 2.593ms | 8.515ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 245.50µs | -27.6% | +76.8% ⚠︎ | 112.80µs | 364.98µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 2.089ms | -27.9% | +60.7% ⚠︎ | 1.060ms | 2.948ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 211.968ms | -32.9% | +53.3% ⚠︎ | 115.601ms | 315.896ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 10.327ms | -25.6% | +62.5% ⚠︎ | 5.344ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.81µs | -23.1% | +65.6% ⚠︎ | 1.00µs | 2.38µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 8.90µs | -16.7% | +83.8% ⚠︎ | 4.82µs | 10.92µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 35.32µs | -25.6% | +137.6% ⚠︎ | 16.92µs | 48.41µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 7.32µs | +22.0% | +81.7% ⚠︎ | 3.07µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 19.41µs | -20.3% | +54.6% ⚠︎ | 12.03µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 72.36µs | +25.5% | +82.9% ⚠︎ | 30.24µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 233.38µs | -32.9% | +53.7% ⚠︎ | 138.29µs | 347.79µs | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.555ms | -30.1% | +110.8% ⚠︎ | 1.854ms | 8.611ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 29.810ms | -28.6% | +73.8% ⚠︎ | 13.632ms | 56.308ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 375.697ms | -13.7% | +45.0% ⚠︎ | 181.587ms | 561.414ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 483.09µs | -24.8% | +146.6% ⚠︎ | 185.96µs | 673.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 771.45µs | -20.6% | +122.1% ⚠︎ | 315.10µs | 1.039ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.274ms | -31.6% | +114.6% ⚠︎ | 1.423ms | 5.904ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 477.75µs | -19.5% | +127.4% ⚠︎ | 180.48µs | 675.28µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.133ms | -26.1% | +88.7% ⚠︎ | 525.40µs | 1.857ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 10.252ms | -32.7% | +92.3% ⚠︎ | 4.625ms | 20.626ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 478.20µs | -19.4% | +169.4% ⚠︎ | 165.84µs | 710.78µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 892.39µs | -30.2% | +127.4% ⚠︎ | 365.89µs | 1.290ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 6.598ms | -39.9% | +130.0% ⚠︎ | 2.541ms | 15.089ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 266.02µs | -11.8% | +189.1% ⚠︎ | 84.15µs | 344.03µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 442.73µs | -21.1% | +130.7% ⚠︎ | 173.27µs | 582.62µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.884ms | -12.3% | +118.0% ⚠︎ | 1.158ms | 5.662ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 19.34µs | -2.4% | +168.0% ⚠︎ | 6.31µs | 25.51µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 32.40µs | -11.2% | +105.0% ⚠︎ | 14.38µs | 42.70µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 214.57µs | -25.5% | +92.4% ⚠︎ | 101.89µs | 288.07µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 511.71µs | -21.9% | +189.4% ⚠︎ | 172.05µs | 760.55µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 898.33µs | -29.3% | +141.7% ⚠︎ | 369.62µs | 1.271ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.164ms | -32.2% | +116.6% ⚠︎ | 2.728ms | 15.054ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 196.45µs | -28.5% | +59.7% ⚠︎ | 108.91µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.732ms | -26.1% | +54.8% ⚠︎ | 999.64µs | 2.346ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 875.05µs | -26.4% | +54.7% ⚠︎ | 503.83µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 241.47µs | -26.9% | +69.2% ⚠︎ | 125.86µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 2.117ms | -22.9% | +67.6% ⚠︎ | 1.144ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 1.066ms | -24.0% | +66.6% ⚠︎ | 581.91µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 266.31µs | -22.7% | +66.9% ⚠︎ | 146.98µs | 356.77µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 20.403ms | -21.6% | +72.4% ⚠︎ | 10.932ms | 28.310ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 463.620ms | -42.6% | +48.5% ⚠︎ | 290.173ms | 810.218ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 187.19µs | -22.5% | +74.7% ⚠︎ | 93.28µs | 243.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.546ms | -18.8% | +68.8% ⚠︎ | 786.61µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 790.69µs | -19.4% | +70.9% ⚠︎ | 391.90µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 159.98µs | -21.4% |  | 98.43µs | 215.84µs | 22 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 735.10µs | -20.9% |  | 457.68µs | 1.006ms | 22 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 178.11µs | -21.4% |  | 108.43µs | 237.00µs | 22 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 795.70µs | -20.4% |  | 481.00µs | 1.038ms | 22 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.628ms | -30.9% | +49.5% ⚠︎ | 1.509ms | 4.032ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.670ms | -31.2% | +52.3% ⚠︎ | 1.513ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.587ms | -31.6% | +51.2% ⚠︎ | 1.464ms | 3.908ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.656ms | -29.3% | +74.0% ⚠︎ | 1.368ms | 4.087ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.688ms | -31.0% | +60.7% ⚠︎ | 866.42µs | 2.503ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.502ms | -28.3% | +61.5% ⚠︎ | 1.394ms | 3.535ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.531ms | -27.1% | +62.0% ⚠︎ | 1.382ms | 3.549ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 195.78µs | -36.6% | +56.9% ⚠︎ | 110.17µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 107.65µs | -11.4% | +55.4% ⚠︎ | 63.40µs | 153.96µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.310ms | -29.4% | +64.2% ⚠︎ | 736.21µs | 1.901ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.405ms | -32.9% | +58.1% ⚠︎ | 747.65µs | 2.155ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.484ms | -31.9% | +69.8% ⚠︎ | 758.81µs | 2.307ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 37.71µs | -21.7% | +57.6% ⚠︎ | 21.24µs | 55.97µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 39.74µs | -21.6% | +63.2% ⚠︎ | 21.99µs | 56.01µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 52.72µs | -30.2% | +51.4% ⚠︎ | 32.06µs | 75.53µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.140ms | -26.7% | +73.8% ⚠︎ | 635.40µs | 1.717ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
