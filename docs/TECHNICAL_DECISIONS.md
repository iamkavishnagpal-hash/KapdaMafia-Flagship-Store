# Technical decisions

- Use native dialog and layered SVG/CSS for the entrance. Deep links bypass it, and reduced motion or data saving opens the selection directly.
- Keep both worlds on the existing published catalogue, bag and checkout. Bella has no direct database access or payment tools.
- Search and outfit results are filtered against published stock. Outfit prices are merchandise estimates until checkout.
- Optional inference extracts allowlisted filters only. Explicit deterministic filters take precedence. The server never sends cart or order details to inference. Failed or unconfigured inference falls back to deterministic parsing.
- Configure BELLA_INFERENCE_URL with the complete HTTPS chat-completions endpoint, BELLA_MODEL and optionally BELLA_INFERENCE_KEY. Loopback HTTP is accepted only in development. Configure the service and its commercial license before enabling it.
- Migration 023 supplies global search and inference budgets. Limits fail closed when the RPC is unavailable. Add platform-level per-client throttling before public launch.
- BELLA_PICK_PRODUCT_IDS accepts up to eight owner-selected published product UUIDs. Unpublished products never appear.
