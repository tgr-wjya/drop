# drop

encrypted temporary notes & live multi-device scratchpad on cloudflare workers + sqlite-backed durable objects.

live at [https://drop.tegarwk.dev/](https://drop.tegarwk.dev/)

## what it does

- **zero-knowledge encryption**: browser generates a 256-bit aes-gcm key via web crypto, encrypts locally with a random 96-bit iv, and stores the key only in the url `#fragment` (never sent to the server).
- **timed auto-erase**: every drop lives in its own sqlite-backed durable object (`DropRoom`) with a scheduled `alarm()` that permanently wipes storage when the ttl (`10m`, `1h`, or `24h`) expires.
- **burn after reading**: uses a two-step `GET /meta` + `POST /read` reveal button so chat link-preview bots cannot accidentally destroy a one-time secret before the recipient clicks it.
- **live multi-device sync**: optional live scratchpad mode connects multiple devices via durable objects hibernatable websockets (`/api/drops/:id/ws`), syncing encrypted edits in real time without ever exposing plaintext to the edge.

## security design

- `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, hsts
- strict `Content-Security-Policy` (`script-src 'self'`, zero inline scripts)
- `48 kb` plaintext / `64 kib` ciphertext cap + per-ip cloudflare rate limiting (`30 creates / 60s`)

## local setup & checks

```bash
bun install
bun run cf:types
bun run typecheck
bun run lint
bun run test
bun run deploy:dry
```

run locally:

```bash
bun run dev
```

---

made with ◉‿◉
