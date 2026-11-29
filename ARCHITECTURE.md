# Architecture — observed pilot implementation

Canonical implementation: existing Astro static frontend + same-origin Cloudflare Worker API + D1 feedback table. Alternate self-hosted build remains present; it is not selected as a replacement production architecture. See docs/deployment.md for artifact/base-path details.

Browser → Pages static /aeust-life/*; browser → /api/feedback Worker → Siteverify and D1. No API credentials are shipped to browser. PUBLIC_TURNSTILE_SITEKEY is public; TURNSTILE_SECRET_KEY is a Worker secret. Frontend CSP permits only the required Cloudflare challenge origin in addition to self.

Feedback body contract remains exactly type/content/website. Challenge travels in X-Turnstile-Token. Nonlocal writes require a configured hostname, correct feedback action and fresh Siteverify success. Challenge SHA-256 namespaced ID is the existing table primary key, avoiding a Schema migration while atomically preventing duplicate accepted writes. Raw tokens and IPs are not stored. Local loopback mode uses random UUIDs and real test SQLite. It must never be exposed publicly.

Discord Bot is an independent Node 24/discord.js process with its own SQLite database and Discord authorization. main.ts does not expose a public HTTP listener, use D1 or wire optional web-ticket components. Those optional components are PARTIAL, not a production website-to-Bot API.

Trust boundaries: anonymous client is untrusted; Cloudflare binding configuration is privileged; Discord guild/roles are independently revalidated; administrators have platform powers requiring governance. Website user accounts/admin UI are MISSING pending identity architecture decision. Origin validation is request-origin protection, not authentication.

Environment/resource separation is required, not yet remotely provisioned. Production files retain placeholders; any production database migration/deployment/permission change requires explicit approval. No paid service was added.
