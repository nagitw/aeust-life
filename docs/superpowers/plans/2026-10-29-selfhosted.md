# Self-hosted static mode

User specification: retain audit/production-readiness and all existing work; preserve default GitHub/CI behavior; add root-base static-only mode for Caddy at http://192.168.1.131:8080. No Bot/server/database operations, commits or deployments.

Approach: separate Astro config inheriting default config; BASE_URL for internal links. Build into a fresh generated directory on each invocation (no old-artifact removal). Self-hosted feedback renders an unavailable notice with no form. Existing API-enabled output stays compatible.

- Add artifact checks for 12 pages, local HTML/CSS resources, fragment targets, no GitHub prefix, unavailable feedback.
- Replace hardcoded internal URLs; add config and safe build launcher.
- Verify check, tests, default build/artifact checks and self-hosted checks, plus browser no-API behavior.
- Document PowerShell commands, output, Caddy example, unverified Ubuntu risks.

Existing Astro code at core/build/static-build.js clears config.outDir. Default dist was inventoried as generated assets and will be copied to .local before regeneration. New self-hosted directories are created exclusively by mkdtemp. No branch switch/worktree or skill approval gate: user has supplied the implementation scope and explicit direct-action authorization.

Completed: check 0 errors/warnings, check:tests, 42/42 tests, default build/test:build 12 pages, self-hosted build/artifact 12 pages, browser 22 responsive pages/no API. Default generated dist preserved before rebuild; no older release deleted. Independent read-only review found no blocker/important issue. Caddy/Ubuntu validation intentionally not executed.
