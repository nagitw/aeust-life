# Pilot security review report

Decision: **NO-GO for production**. No live deployment, student data access or production mutation occurred.

## Fixed and measured
- Nonlocal feedback fails closed without Turnstile secret/hostname/token; server validates success, exact hostname, action feedback and five-minute age with bounded future-clock tolerance. Upstream errors/timeouts reject safely.
- SHA-256 token fingerprint (versioned namespace) is the existing feedback primary key; concurrent successful Siteverify responses result in one real SQLite INSERT and one 409, not two rows. No raw token persisted/logged. No Schema migration.
- Frontend challenge gating/expiry/reset/script failure tested with explicitly synthetic widget; text is preserved. Real Siteverify/widget behavior remains unverified.
- Existing prepared SQL, body-size/Unicode/type validation, exact Origin/CORS, safe error logs, 429 Retry-After, no public feedback reads retained and unit-tested.
- Initial npm audit: website 5 High/3 Moderate, tooling 1 High/2 Moderate, Bot 0. After Astro 7.4.13, Wrangler 4.169.1 and compatible transitive fixes: all three release dependency trees 0 known vulnerabilities; root rechecked after axe addition. This does not rule out undisclosed vulnerabilities.
- Scoped independent read-only review found no Critical/High/Important anti-bot defect. CSS review found two contrast defects, both corrected and included in subsequent keyboard/axe checks.
- Pattern scan: 10 commits from known main/events refs plus nonignored working source; zero matched file paths for selected private-key/AWS/GitHub/Discord formats. Not a full entropy scanner, all-ref scan or proof that no secret exists.

## Release blockers / limitations
Website accounts/admin/RBAC/MFA do not exist. School identity architecture approval is pending; Discord roles do not replace website authorization. Turnstile live configuration, shared-campus NAT limits, actual Cloudflare fail-closed route, platform MFA, TLS/PQC handshake and real guild permissions need separate evidence. Optional WebStore/WebDiscordGateway are unwired components, not a live authenticated bridge.

Feedback retention/controller/contact policy is pending. Future deletion must not remove challenge fingerprint rows within token validity plus clock margin. No feedback/secret/student data should enter AI tools or public issues. Bot shutdown currently preserves lease/reservation state but does not prove in-flight operation draining; device restart/recovery acceptance remains required.

PQC boundaries and migration decisions: [PQC-READINESS.md](../security/PQC-READINESS.md). Standards are review references, not certification claims.
