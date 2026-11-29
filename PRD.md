# Pilot 1.0 product scope and release contract

The supplied Master Engineering Directive is the acceptance authority. Deadline: 2026-12-01 22:00 Asia/Taipei. Existing product identity and UI are retained; no redesign or feature removal is authorized.

Current implementation is a campus information explorer plus anonymous feedback and an independent Discord Ticket Bot. Events and marketplace contain no verified production inventory. Hangouts contain marked examples. Publishing, registration, trading, website accounts and a school admin UI must not be presented as implemented.

School decisions pending: official operating entity/contact, intellectual property, data controller/processor roles, retention/deletion policy, moderation authority, identity/SSO availability, administrator MFA and whether accounts/admin UI are mandatory pilot acceptance items. Existing nonofficial disclaimer is not silently replaced by an assertion of official school responsibility.

Baseline selection: preserved dirty snapshot on main; retain its existing EventGuide/FoodGuide/Hangouts/PassItOn/Housing and Bot. Three-file remote events branch is compared individually; nested imports in its index are inconsistent, so blanket merging it would regress the working route.

Priority P0: safe provenance, responsive layout, functional feedback/D1, authorization boundaries, Turnstile and known high dependency findings. P1: staged deployment, device/Discord acceptance, TLS evidence, backup restore, governance and demo. P2: optional animations and advanced PQC experiments. Completion requires evidence in ACCEPTANCE.md, not this document alone.
