# Bella shopping architecture

Browser → same-origin POST /api/commerce/bella → shared request budget → optional filter extraction → published catalogue RPC → validated result cards.

Only a bounded query is sent to a configured inference endpoint. The model receives no cart, customer, payment or order data. Its output is restricted to known categories, colours, sizes, fits and budgets. Search resolves real stock and prices through the canonical catalogue. Outfit totals exclude unknown shipping and taxes.

Bag review reads the customer’s existing local bag and links to the standard bag for confirmed edits. Tracking links to the existing authorized lookup. Bella cannot place orders, modify stock or issue refunds.

Inference is optional and has a 4.5-second timeout. Migration 023 must be applied to an approved environment for search and inference budgets. Benchmark structured output, Hindi/Hinglish, latency, concurrency and licensing on the intended hardware before enabling. No model has been downloaded or benchmarked in this phase.
