# NeonMail

A Mail7-style disposable temp-email inbox with a neon cyberpunk UI.

**Live demo:** _coming after first deploy_

## Features

- Auto-generated random email address on load (no signup)
- Real SMTP delivery via the free [mail.tm](https://mail.tm) public API
- Auto-refreshing inbox (polls every 8s)
- Copy address, refresh, generate new address, self-destruct mailbox
- Rendered HTML + plain-text email viewer (sandboxed iframe)
- Mark-as-read, delete individual messages, attachment downloads
- Session persists across reloads in `localStorage` (auto-reauths on expired token)
- Responsive, neon-themed UI with animated grid, scanlines, glow effects

## Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS 3 (custom neon palette, glow utilities, keyframes)
- No server required — pure static SPA

## Development

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # typecheck + production build to dist/
npm run lint
npm run preview  # serve the production build
```

## How it works

On first visit, `useMailbox`:

1. Fetches available domains from `GET /domains`.
2. Picks the first active public domain and creates an account at `POST /accounts` with a random local part and a random 20-character password.
3. Exchanges the credentials for a bearer token via `POST /token`.
4. Stores `{ accountId, address, token, password }` in `localStorage` (the password is kept so the token can be refreshed silently if it expires).
5. Polls `GET /messages` every 8 seconds. Individual messages are loaded via `GET /messages/{id}` when opened.
6. "Self-destruct" / "New address" calls `DELETE /accounts/{id}`, clears local storage, and generates a new mailbox.

## Notes

- Do not use NeonMail for anything sensitive — messages are delivered to a shared public service.
- mail.tm enforces a soft 8 QPS rate limit per IP.
- HTML email bodies are rendered in a sandboxed iframe (`sandbox="allow-popups allow-popups-to-escape-sandbox"`) with a fresh document so scripts cannot access the parent.
