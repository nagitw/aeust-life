# Cryptographic inventory and PQC readiness

Status: **PARTIAL / NOT end-to-end post-quantum secure**. Reviewed 2026-11-30. No deployment hostname or live handshake was supplied/verified.

## Actually verified
- Source inventory: Worker uses Web Crypto randomUUID and SHA-256 Turnstile token fingerprints. Fingerprint namespace `challenge-v1:` identifies algorithm/purpose; it is not encryption or a user session.
- Bot main path uses UUIDs for ticket identity. Optional, currently unwired WebStore uses randomBytes(32), SHA-256 and HMAC-SHA256 for tracking/claim tokens. Claim codes expire after five minutes and are consumed transactionally. Algorithm versions are not consistently encoded there: migration work remains.
- No website passwords, password hashing, website session cookies, application-layer encryption, or application signatures were found. Missing features cannot be counted as secure implementations.
- SQLite and feedback content are plaintext at the application layer. File permissions and device/storage protection are separate required controls; no device evidence available.
- Local HTTP screenshots/tests provide no TLS evidence.

## Platform provided, not verified for this project
[Cloudflare product status](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-cloudflare-products/) documents X25519MLKEM768 for visitor-to-edge TLS 1.3, including Pages and Workers. Inbound signatures are planned; internal service migration is incomplete. Availability does not establish actual negotiated algorithms on AEUST Life, D1 or Discord links.

| Boundary | Current evidence | Required acceptance |
|---|---|---|
| Browser → edge / API hostname | Platform support only | Real TLS 1.3 handshake, group and client version |
| Edge → origin | No origin deployment verified | Verify configured route and actual origin TLS support; Pages has no customer origin leg to invent |
| Worker → D1 | Managed binding; internal network status only | Do not claim per-binding PQC negotiation; obtain platform-specific assurance |
| Pi → Discord HTTPS/WebSocket | discord.js transport only | Runtime negotiated TLS/certificate validation and upstream capability |
| Pi → maintenance | Tailscale requested, not inspected | Device policy, supported crypto and access audit |
| Local SQLite / backups | No app encryption | OS/disk protection, access controls, approved retention and restore exercise |

Cloudflare's free availability must be confirmed for the actual account/hostname before acceptance; no upgrade is permitted. No claim that edge support encrypts the whole system end to end.

## Not supported / not implemented
- Project-specific confirmed PQC handshake or automated negotiation evidence.
- Application ML-DSA, SLH-DSA, ML-KEM, encrypted feedback storage or a key management service.
- Password algorithm migration (no password system exists).

## Migration plan
1. Store algorithm/purpose/key-version metadata alongside any future token or ciphertext format; dual-read old versions with expiry, single-write new versions. No raw keys in DB or source.
2. Prefer mature platform TLS 1.3; capture the group using a compatible client, for example `openssl s_client -connect HOST:443 -servername HOST -tls1_3 -groups X25519MLKEM768` on an approved public demo hostname. Record OpenSSL version, negotiated group, date and hostname; command failure is not proof of no server support.
3. Assess whether sensitive fields need application encryption after data minimization and school risk review. If required, use audited AES-256-GCM, unique random 96-bit nonce per key, authenticated context, separate environment keys and explicit rotation/backfill/rollback. No encryption keys co-located with ciphertext backups. This is a design evaluation, not implemented protection.
4. ML-KEM (FIPS 203) establishes a shared key; it does not directly encrypt records. ML-DSA (FIPS 204) and SLH-DSA (FIPS 205) concern signatures. Select maintained audited implementations only when actual signing/key-establishment needs exist.
5. Any future PoC stays isolated with synthetic data; it must not replace current TLS/authentication or block pilot stability.

Standards: [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final), [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final), [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final). These links identify references, not a compliance claim.

Free availability reference: Cloudflare's official [2025 Impact Report](https://cf-assets.www.cloudflare.com/slt3lc6tev37/7koyyovVxIqK8zdG1pqo6O/232476d0cc224d793025546295e68b20/Impact-Report-2025_01282026.pdf) states its policy of providing PQC free by default for all customers. The live project/account/hostname negotiation is still unverified. [Automatic origin key exchange](https://developers.cloudflare.com/ssl/origin-configuration/automatic-key-exchange/) is documented for all plans and selects X25519MLKEM768 when the origin supports it; no such deployed origin was verified here.

## Phase II actual toolchain verification
OpenSSL3.5.9 (Git bundled) advertises and actually negotiated X25519MLKEM768 in a loopback client/server TLS1.3 test via scripts/verify-pqc-local.mjs. Negotiated cipher TLS_AES_256_GCM_SHA384, verified localhost certificate, classical Ed25519 signature. Command/result recorded in .local/pqc-lab-*/report.json; private ephemeral lab key stays ignored. This validates tooling, not Cloudflare or post-quantum authentication.

scripts/verify-staging-tls.mjs performs certificate/hostname-verified TLS1.3 hybrid probe only when exact STAGING_ORIGIN is supplied; current result BLOCKED with no network request. Browser-to-edge, edge-to-origin, D1 storage and Discord transport remain unverified independently. Existing Pages reference is served by GitHub.com, not a recovered Cloudflare staging environment.

## Phase II cryptographic inventory delta
The isolated Node Demo model now uses native scrypt with per-account random128-bit salt for high-entropy generated demo login codes; random256-bit opaque session tokens are stored as SHA-256 digests and expire in30minutes. This model is not bundled into the public Worker and does not select a production school password algorithm. No custom crypto or experimental dependency introduced. Formal school authentication, application encryption, D1-at-rest assurances and Discord TLS remain separate unverified boundaries.
