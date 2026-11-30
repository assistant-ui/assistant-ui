## aui-perf nightly record

_89 points · 2026-09-03T05:27:14.273Z to 2026-11-30T04:34:00.397Z · latest runner: Intel(R) Xeon(R) 6975P-C · Node v26.13.0_

| bench | latest | Δ7d | Δ30d | min | max | points |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 chunks from one source stream | 578.27µs | -31.7% | +39.7% ⚠︎ | 367.63µs | 885.55µs | 30 |
| accumulator › assistant-stream: raw controller enqueue overhead › 10,000 controller.enqueue calls | 859.96µs | -31.4% | +55.3% ⚠︎ | 516.00µs | 1.290ms | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 16 deltas × 250 chars | 37.07µs | -32.0% | +46.6% ⚠︎ | 23.60µs | 58.39µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 250 deltas × 16 chars | 369.44µs | -40.4% | +19.9% ⚠︎ | 283.89µs | 684.93µs | 30 |
| accumulator › assistant-stream: same 4000-char text, chunk size A/B › 4000 deltas × 1 char (per-token) | 5.775ms | -39.7% | +21.4% ⚠︎ | 4.419ms | 10.600ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 100 deltas | 153.57µs | -43.1% | +20.3% ⚠︎ | 118.58µs | 289.54µs | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 1000 deltas | 1.397ms | -42.3% | +16.9% ⚠︎ | 1.102ms | 2.673ms | 30 |
| accumulator › assistant-stream: stream + accumulator per-delta cost (16-char deltas) › 4000 deltas | 5.684ms | -39.9% | +19.2% ⚠︎ | 4.374ms | 10.547ms | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 100 deltas | 6.67µs | -31.1% | +39.6% ⚠︎ | 4.36µs | 10.48µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 1000 deltas | 56.63µs | -34.4% | +38.7% ⚠︎ | 36.02µs | 88.01µs | 30 |
| accumulator › assistant-stream: stream round trip baseline, no accumulator › 4000 deltas | 225.93µs | -34.0% | +40.6% ⚠︎ | 141.91µs | 348.01µs | 30 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 128 parts, distinct providers (stress) | 66.89µs | -51.7% |  | 35.87µs | 142.03µs | 25 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 16 parts, one repeated provider | 33.01µs | -60.1% |  | 17.71µs | 85.03µs | 25 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 2 parts, one repeated provider | 33.34µs | -60.0% |  | 16.08µs | 86.10µs | 25 |
| ai-sdk-system-metadata › ai-sdk: system-message metadata conversion through the runtime › 512 parts, distinct providers (stress) | 208.32µs | -35.1% |  | 123.04µs | 348.12µs | 25 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 10 static tools | 46.74µs | -34.7% | +42.0% ⚠︎ | 30.81µs | 76.80µs | 30 |
| ai-sdk-toolkit › ai-sdk: convert fresh AISDKToolkit schemas › 100 static tools | 499.45µs | -23.4% | +53.3% ⚠︎ | 302.25µs | 724.04µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 10 static tools | 6.51µs | -34.2% | +58.9% ⚠︎ | 3.81µs | 10.47µs | 30 |
| ai-sdk-toolkit › ai-sdk: reuse converted AISDKToolkit schemas › 100 static tools | 55.04µs | -33.6% | +54.3% ⚠︎ | 32.88µs | 86.47µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 100 deltas | 442.36µs | -43.3% | +44.0% ⚠︎ | 285.01µs | 779.49µs | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 1000 deltas | 3.745ms | -39.1% | +33.7% ⚠︎ | 2.538ms | 6.394ms | 30 |
| data-stream › assistant-stream: data stream decode (16-char deltas) › 4000 deltas | 14.909ms | -38.7% | +34.5% ⚠︎ | 9.923ms | 25.226ms | 30 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 100 parts | 2.916ms | -33.5% |  | 2.086ms | 4.387ms | 12 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 2000 parts | 70.557ms | -36.3% |  | 62.415ms | 110.796ms | 12 |
| data-stream › assistant-stream: data stream decode + accumulate, one tool-call start per part › 500 parts | 13.563ms | -33.1% |  | 11.911ms | 20.271ms | 12 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 100 deltas | 209.36µs | -40.5% | +27.4% ⚠︎ | 141.46µs | 366.16µs | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 1000 deltas | 2.070ms | -38.2% | +28.7% ⚠︎ | 1.346ms | 3.549ms | 30 |
| data-stream › assistant-stream: data stream encode (16-char deltas) › 4000 deltas | 8.302ms | -37.8% | +28.9% ⚠︎ | 5.326ms | 14.192ms | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 1000 messages, 6-part replies | 214.90µs | -24.3% | +85.4% ⚠︎ | 102.57µs | 292.71µs | 30 |
| external-message-conversion › core: cached external message conversion, one streaming delta › 5000 messages, 20-part replies | 1.694ms | -28.7% | +143.9% ⚠︎ | 648.17µs | 2.447ms | 30 |
| external-message-conversion › core: external message reasoning continuations › 100 matches | 43.95µs | -37.0% | +48.7% ⚠︎ | 26.72µs | 71.30µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 1000 matches | 444.19µs | -36.5% | +45.7% ⚠︎ | 278.66µs | 718.31µs | 30 |
| external-message-conversion › core: external message reasoning continuations › 5000 matches | 2.443ms | -34.3% | +49.8% ⚠︎ | 1.497ms | 3.860ms | 30 |
| external-message-conversion › core: external message tool results › 100 matches | 54.67µs | -32.3% | +68.8% ⚠︎ | 29.73µs | 82.07µs | 30 |
| external-message-conversion › core: external message tool results › 1000 matches | 552.59µs | -31.9% | +68.5% ⚠︎ | 302.89µs | 833.08µs | 30 |
| external-message-conversion › core: external message tool results › 5000 matches | 3.003ms | -30.0% | +73.3% ⚠︎ | 1.603ms | 4.389ms | 30 |
| external-message-conversion › core: external message unique tool calls › 100 matches | 28.42µs | -32.8% | +60.1% ⚠︎ | 16.04µs | 42.88µs | 30 |
| external-message-conversion › core: external message unique tool calls › 1000 matches | 277.15µs | -34.1% | +60.0% ⚠︎ | 158.01µs | 423.12µs | 30 |
| external-message-conversion › core: external message unique tool calls › 5000 matches | 1.481ms | -33.5% | +59.0% ⚠︎ | 851.76µs | 2.231ms | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 1 text parts | 0.19µs | -32.4% | +49.8% ⚠︎ | 0.11µs | 0.29µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 10 text parts | 0.32µs | -32.5% | +42.8% ⚠︎ | 0.20µs | 0.49µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike text parts › 100 text parts | 1.60µs | -34.6% | +30.1% ⚠︎ | 1.09µs | 2.68µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 1 tool calls | 0.41µs | -38.6% | +32.3% ⚠︎ | 0.27µs | 0.70µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 10 tool calls | 2.33µs | -33.0% | +60.6% ⚠︎ | 1.36µs | 3.51µs | 30 |
| from-thread-message-like › core: fromThreadMessageLike tool calls › 100 tool calls | 20.40µs | -35.6% | +57.7% ⚠︎ | 12.04µs | 31.89µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 1000 items and patches | 114.95µs | -20.2% | +81.2% ⚠︎ | 59.12µs | 148.42µs | 30 |
| interactable-array-patches › core: id-keyed interactable array patches › 5000 items and patches | 657.98µs | -16.7% | +81.7% ⚠︎ | 346.91µs | 916.29µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tilde runs on one line | 1.983ms | -30.1% | +56.6% ⚠︎ | 1.133ms | 2.839ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 tildes after prose | 118.79µs | -42.7% | +36.0% ⚠︎ | 79.43µs | 208.98µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 20,000 triple-backtick spans on one line | 2.556ms | -34.5% | +55.0% ⚠︎ | 1.498ms | 3.904ms | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, 5,000 code spans in one paragraph | 351.85µs | -31.5% | +49.0% ⚠︎ | 211.20µs | 516.21µs | 30 |
| markdown-preprocess › react-markdown: preprocess › escapeCurrencyDollars, mixed message, 100 sections | 519.63µs | -28.9% | +65.9% ⚠︎ | 288.59µs | 738.31µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tilde runs on one line | 5.842ms | -21.5% | +68.1% ⚠︎ | 3.087ms | 8.120ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 tildes after prose | 487.39µs | -47.7% | +24.9% ⚠︎ | 319.30µs | 985.62µs | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 20,000 triple-backtick spans on one line | 15.183ms | -37.7% | +60.0% ⚠︎ | 8.393ms | 25.457ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, 5,000 code spans in one paragraph | 2.396ms | -36.0% | +47.9% ⚠︎ | 1.456ms | 3.906ms | 30 |
| markdown-preprocess › react-markdown: preprocess › normalizeMathDelimiters, mixed message, 100 sections | 1.767ms | -37.3% | +57.7% ⚠︎ | 1.041ms | 2.860ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown | 2.085ms | -33.4% | +60.5% ⚠︎ | 1.186ms | 3.532ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 10 KB fenced Markdown deferred | 2.230ms | -33.5% | +53.7% ⚠︎ | 1.335ms | 3.813ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown | 13.795ms | -37.9% | +36.4% ⚠︎ | 9.073ms | 22.986ms | 30 |
| markdown-streaming › react-markdown: one token after an unchanged fenced code block › 100 KB fenced Markdown deferred | 14.755ms | -36.7% | +31.5% ⚠︎ | 10.256ms | 24.553ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 1 paragraphs | 1.243ms | -16.7% | +160.7% ⚠︎ | 440.23µs | 1.659ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 10 paragraphs | 2.053ms | -33.3% | +85.9% ⚠︎ | 1.044ms | 3.633ms | 30 |
| markdown-streaming › react-markdown: one token changed in the last paragraph, by message length › 50 paragraphs | 6.760ms | -33.0% | +52.8% ⚠︎ | 4.115ms | 11.468ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 1 paragraphs deferred | 1.646ms | +41.0% | +48.2% ⚠︎ | 1.109ms | 1.793ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 10 paragraphs deferred | 1.958ms | +5.8% | +88.8% ⚠︎ | 1.027ms | 2.774ms | 30 |
| markdown-streaming › react-markdown: the same token with defer on › 50 paragraphs deferred | 6.122ms | +27.9% | +114.1% ⚠︎ | 2.593ms | 8.515ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 1000 character argument in 16-character deltas | 218.85µs | -35.0% | +84.2% ⚠︎ | 112.80µs | 364.98µs | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 10000 character argument in 16-character deltas | 1.807ms | -34.3% | +62.1% ⚠︎ | 1.060ms | 2.948ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 500 short object entries in 16-character deltas | 186.927ms | -37.8% | +51.0% ⚠︎ | 115.601ms | 315.896ms | 30 |
| react-langgraph › react-langgraph: streamed tool argument accumulation › 50000 character argument in 16-character deltas | 8.909ms | -30.6% | +60.9% ⚠︎ | 5.344ms | 13.881ms | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 10 stable messages | 1.28µs | -44.9% | +20.8% ⚠︎ | 1.00µs | 2.38µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 1000 stable messages | 5.70µs | -38.5% | +16.2% ⚠︎ | 4.82µs | 10.92µs | 30 |
| react-pi-message-projection › react-pi: streaming tail projection › 5000 stable messages | 26.87µs | -33.2% | +54.2% ⚠︎ | 14.86µs | 48.41µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 1 chunks | 4.73µs | -26.4% | +23.1% ⚠︎ | 3.07µs | 9.44µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 100 KiB, 101 chunks | 16.27µs | -20.5% | +32.6% ⚠︎ | 12.03µs | 24.35µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1 chunks | 46.18µs | -26.4% | +21.8% ⚠︎ | 30.24µs | 93.48µs | 30 |
| sse-fragmentation › assistant-stream: fragmented SSE events › 1024 KiB, 1025 chunks | 194.01µs | -31.5% | +33.4% ⚠︎ | 138.29µs | 347.79µs | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 10 messages | 4.595ms | -35.2% | +129.4% ⚠︎ | 1.854ms | 8.611ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 100 messages | 27.909ms | -41.3% | +94.6% ⚠︎ | 13.632ms | 56.308ms | 30 |
| thread-scaling › external-store thread: mount+unmount by message count › 1000 messages | 346.205ms | -29.3% | +60.2% ⚠︎ | 181.587ms | 561.414ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 10 messages | 375.73µs | -40.8% | +92.2% ⚠︎ | 185.96µs | 673.14µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 100 messages | 660.69µs | -28.5% | +96.6% ⚠︎ | 315.10µs | 1.039ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › 20 message window, 1000 messages | 3.208ms | -39.0% | +108.4% ⚠︎ | 1.423ms | 5.904ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 10 messages | 370.03µs | -41.4% | +97.9% ⚠︎ | 180.48µs | 675.28µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 100 messages | 1.202ms | -18.1% | +122.0% ⚠︎ | 525.40µs | 1.857ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages by id, 1000 messages | 9.491ms | -44.4% | +100.9% ⚠︎ | 4.625ms | 20.626ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 10 messages | 390.44µs | -33.7% | +120.2% ⚠︎ | 165.84µs | 710.78µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 100 messages | 999.27µs | -8.1% | +155.3% ⚠︎ | 365.89µs | 1.290ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › all messages, 1000 messages | 6.446ms | -30.7% | +139.8% ⚠︎ | 2.541ms | 15.089ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 10 messages | 153.53µs | -52.3% | +85.2% ⚠︎ | 84.15µs | 344.03µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 100 messages | 403.78µs | -24.3% | +116.5% ⚠︎ | 173.27µs | 582.62µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › provider only, 1000 messages | 2.820ms | -8.8% | +113.3% ⚠︎ | 1.158ms | 5.662ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 10 messages | 16.20µs | -35.8% | +148.7% ⚠︎ | 6.31µs | 25.51µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 100 messages | 27.35µs | -34.2% | +79.3% ⚠︎ | 14.38µs | 42.70µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by layer › runtime only, 1000 messages | 210.77µs | -21.2% | +83.1% ⚠︎ | 101.89µs | 288.07µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 10 messages | 505.61µs | -31.0% | +181.6% ⚠︎ | 172.05µs | 760.55µs | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 100 messages | 945.41µs | -17.1% | +133.7% ⚠︎ | 369.62µs | 1.271ms | 30 |
| thread-scaling › external-store thread: one token changed in the last message, by thread length › 1000 messages | 6.065ms | -20.5% | +104.7% ⚠︎ | 2.728ms | 15.054ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 1000 bytes | 159.87µs | -39.4% | +38.1% ⚠︎ | 108.91µs | 274.93µs | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 10000 bytes | 1.473ms | -34.5% | +38.6% ⚠︎ | 999.64µs | 2.346ms | 30 |
| tool-args › assistant-stream: accumulator tool arguments (16-char deltas) › 5000 bytes | 740.29µs | -34.5% | +38.4% ⚠︎ | 503.83µs | 1.189ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 1000 bytes | 181.58µs | -44.0% | +30.0% ⚠︎ | 125.86µs | 330.48µs | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 10000 bytes | 1.616ms | -39.1% | +29.3% ⚠︎ | 1.144ms | 2.744ms | 30 |
| tool-args › assistant-stream: active-reader tool arguments (16-char deltas) › 5000 bytes | 813.23µs | -39.6% | +28.0% ⚠︎ | 581.91µs | 1.402ms | 30 |
| tool-args › assistant-stream: complete accumulated arguments (single delta) › 10,000 array elements | 249.01µs | -29.4% | +56.9% ⚠︎ | 146.98µs | 356.77µs | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 array entries | 17.735ms | -34.6% | +51.7% ⚠︎ | 10.932ms | 28.310ms | 30 |
| tool-args › assistant-stream: dense accumulated arguments (16-char deltas) › 2,000 object entries | 668.034ms | -1.4% | +118.0% ⚠︎ | 290.173ms | 810.218ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 1000 bytes | 134.33µs | -44.7% | +29.0% ⚠︎ | 93.28µs | 243.98µs | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 10000 bytes | 1.110ms | -41.9% | +24.7% ⚠︎ | 786.61µs | 1.977ms | 30 |
| tool-args › assistant-stream: execute-only tool arguments (16-char deltas) › 5000 bytes | 559.99µs | -42.4% | +23.7% ⚠︎ | 391.90µs | 1.006ms | 30 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 10000 bytes | 161.93µs | -23.5% |  | 98.43µs | 215.84µs | 21 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › accumulator: 50000 bytes | 745.27µs | -23.3% |  | 457.68µs | 1.006ms | 21 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 10000 bytes | 173.66µs | -25.1% |  | 108.43µs | 237.00µs | 21 |
| tool-args › assistant-stream: long string arguments (4096-char deltas) › active-reader: 50000 bytes | 791.24µs | -22.6% |  | 481.00µs | 1.038ms | 21 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRoot | 2.363ms | -34.3% | +44.3% ⚠︎ | 1.509ms | 4.032ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootDeps | 2.365ms | -32.8% | +44.1% ⚠︎ | 1.513ms | 3.883ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › createTapRootStable | 2.310ms | -33.8% | +44.5% ⚠︎ | 1.464ms | 3.908ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › react | 2.186ms | -41.5% | +46.8% ⚠︎ | 1.368ms | 4.087ms | 30 |
| tree › tree mount+unmount, 500 leaves x 10 hooks › tapRoot | 1.512ms | -31.7% | +62.7% ⚠︎ | 866.42µs | 2.503ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRoot | 2.221ms | -33.3% | +46.3% ⚠︎ | 1.394ms | 3.535ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootDeps | 2.229ms | -33.5% | +47.7% ⚠︎ | 1.382ms | 3.549ms | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › createTapRootStable | 228.77µs | -11.7% | +95.0% ⚠︎ | 110.17µs | 308.72µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › react | 95.74µs | -36.4% | +42.7% ⚠︎ | 63.40µs | 153.96µs | 30 |
| tree › tree update: one leaf dispatch, 500 leaves x 10 hooks › tapRoot | 1.155ms | -33.3% | +41.9% ⚠︎ | 736.21µs | 1.901ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › deps | 1.305ms | -34.4% | +60.1% ⚠︎ | 747.65µs | 2.155ms | 30 |
| useResources › useResources mount+unmount, 500 children x 10 hooks › no-deps | 1.373ms | -35.4% | +64.8% ⚠︎ | 758.81µs | 2.307ms | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › deps | 31.13µs | -41.4% | +34.0% ⚠︎ | 21.24µs | 55.97µs | 30 |
| useResources › useResources: one child dispatch, 500 children x 10 hooks › no-deps | 33.89µs | -38.0% | +43.7% ⚠︎ | 21.99µs | 56.01µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › deps | 55.93µs | -22.0% | +66.5% ⚠︎ | 32.06µs | 75.53µs | 30 |
| useResources › useResources: rebuild elements array, 500 children x 10 hooks › no-deps | 1.069ms | -30.2% | +51.9% ⚠︎ | 635.40µs | 1.717ms | 30 |

informational; points come from different runners of the same class, so read trends, not single deltas.
