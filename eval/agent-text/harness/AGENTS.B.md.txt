# Cipher Party

Before finishing, run `pnpm run check`; also run `pnpm run test:e2e` when a multiplayer browser flow changes. Lints and tests enforce dependencies, architecture boundaries and provenance; fix the code, not the check.

Judgment rules no check can fully catch:

- The server is authoritative. Clients send commands, never state, and never own rules, timers or scores.
- Operatives and spectators must never receive or be able to infer unrevealed ownership.
- Seat and host tokens never appear in URLs, logs, projections or test snapshots.
- Stay inside Milestone 1: no Pack Studio, uploads, AI, Blitz, timers, campaigns, accounts or TV mode unless asked.
- Every gameplay, authorization, reconnect or privacy fix gets a regression test.
- Stop and ask before changing approved game rules, security boundaries or architecture.

Domain reference (read the relevant section when a task touches it; the user's latest instruction wins on conflict):

- Game rules, roles, protocol and privacy: `docs/superpowers/specs/2026-08-30-cipher-party-design.md`, `docs/superpowers/specs/2026-09-12-multi-team-design.md`
- iOS client contract: `docs/superpowers/specs/2026-09-13-ios-online-client-design.md`
- Visual language: `docs/DESIGN_SYSTEM.md`
