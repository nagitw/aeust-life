# Known issues and pending decisions

Release **NO-GO**; no candidate tag or production deployment.

- BLOCKED: complete separate AI Agent source identity; available main/events refs and preserved local version were compared. Partial .dorm-v2 fragment is preserved, not a runnable full version.
- BLOCKED: school identity/SSO/account/admin scope. No website auth, RBAC or MFA implementation exists.
- BLOCKED: distinct Cloudflare staging/D1/widget/secret/demo URL and account evidence. Production templates remain placeholders; live Siteverify/CSP/shared-IP acceptance is not complete.
- BLOCKED: public20-minute demo, phone QR and independent demo accounts. Offline screenshots are evidence fallback, not a live service.
- BLOCKED: actual Raspberry Pi Debian ARM64/systemd, Tailscale access controls and real Student A/B/Developer Discord permissions. Service template is not deployment evidence.
- PARTIAL: Bot signal handler exits immediately rather than draining all in-flight operations; persisted reservations/lease support recovery, which needs a real-device test.
- BLOCKED: school-approved controller/contact/retention/deletion/moderation/incident owner/terms. No claim of full Taiwanese-law or ISO compliance.
- BLOCKED: project-specific TLS1.3 hybrid-key-exchange evidence; edge platform support is not end-to-end PQC.
- PARTIAL: real devices/screen readers/zoom, full security assessment, Linux CI execution and production load/quota metrics.
- Existing empty events/marketplace and marked Hangouts demos remain honest; submission/registration/trading are not implemented. No existing feature was removed to make a test pass.
