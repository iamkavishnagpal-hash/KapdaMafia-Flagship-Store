# Bella shopping architecture

Browser → same-origin POST /api/commerce/bella → shared request budget → optional filter extraction → published catalogue RPC → validated result cards.

Only a bounded query is sent to a configured inference endpoint. The model receives no cart, customer, payment or order data. Its output is restricted to known categories, colours, sizes, fits and budgets. Search resolves real stock and prices through the canonical catalogue. Outfit totals exclude unknown shipping and taxes.

Bag review reads the customer’s existing local bag and links to the standard bag for confirmed edits. Tracking links to the existing authorized lookup. Bella cannot place orders, modify stock or issue refunds.

Inference is optional and has a 4.5-second timeout. Migration 023 must be applied to an approved environment for search and inference budgets. Benchmark structured output, Hindi/Hinglish, latency, concurrency and licensing on the intended hardware before enabling. A local pilot benchmark is recorded below. Production inference remains disabled until staging validation.

## Local inference pilot

An already-installed Qwen3 1.7B model was tested on a dedicated loopback Ollama server. Qwen3 upstream identifies its license as Apache 2.0 (https://github.com/QwenLM/Qwen3). Confirm the exact deployed model artifact and license before release. No model was downloaded for this test.

Four synthetic English/Hinglish queries returned expected fields under the initial subset check. Strict checks failed because the model invented additional sizes, colours, budgets or fits. The search now rejects inferred fields without deterministic query evidence. The pilot is unsuitable for autonomous filtering; keep inference disabled pending a stronger benchmark. The initial run took 17.8s cold and 3.8–5.0s warm; a later run took 8.8s cold and 1.7–2.8s warm. This small sample does not establish production reliability or concurrency. The 4.5s application timeout can trigger deterministic fallback, particularly on cold starts. The 4B model was not tested because available memory was limited.

Run the repeatable stricter check with OLLAMA_BIN set to the installed executable and BELLA_BENCH_MODELS set to installed model names separated by commas. The script starts and stops its own loopback server on port 11438. For an approved HTTPS OpenAI-compatible endpoint, configure BELLA_INFERENCE_URL, BELLA_MODEL and optionally BELLA_INFERENCE_KEY. Set BELLA_INFERENCE_DISABLE_THINKING=true only for providers that support reasoning_effort=none. Validate latency, rate limits and permissions on staging before enabling.
