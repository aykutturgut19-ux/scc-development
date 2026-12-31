# SCC FreeLLMAPI deployment contract

The official FreeLLMAPI server is **self-hosted** and runs at `http://localhost:3001/v1` on its own machine. GitHub Actions and Vercel cannot access another machine's `127.0.0.1`. The public `freellmapi.co` site is **not** a substitute for a user's private gateway.

## Production requirements

1. Deploy the official FreeLLMAPI container to a persistent, access-controlled host with persistent SQLite storage. Keep `ENCRYPTION_KEY` and the database volume safe. Do not publish the admin dashboard openly.
2. Enable a free upstream provider and a fallback chain in FreeLLMAPI. Create a **unified FreeLLMAPI key** on the Keys page.
3. Expose **only** the authenticated chat endpoint via HTTPS, preferably behind an access-controlled reverse proxy. The private gateway URL must be accessible from the GitHub Actions runners and Vercel if they are to call it.
4. Configure `SCC_FREELLMAPI_URL=https://<private-host>/v1/chat/completions` (GitHub Actions variable and Vercel environment variable) and `SCC_FREELLMAPI_KEY` (secret in each runtime). Set `SCC_FREELLMAPI_MODEL=auto:reliable` optionally.
5. Run the live-worker workflow and require all four role jobs to succeed. Do not merge or deploy based on mock-only tests.
6. The separate OpenRouter fallback uses `OPENROUTER_API_KEY`; it is never reported as FreeLLMAPI success.

**No claim of zero cost:** hosting, quotas, network egress, and free-tier availability must be verified for the chosen provider/host. Do not use a transient Codespace as a permanent server.

The shared client does not send raw Notion records: only explicitly provided synthetic or anonymized aggregates. Secrets must never be committed.
