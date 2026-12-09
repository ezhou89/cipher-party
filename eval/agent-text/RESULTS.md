# Agent-text ablation: results

Pre-registration: [`PREREGISTRATION.md`](PREREGISTRATION.md) (commit authored
18:53 UTC; first replicate started 18:56 UTC). Inventory:
[`INVENTORY.md`](INVENTORY.md). Raw data: [`runs/`](runs/). Harness:
[`harness/`](harness/).

## Setup actually used

- Conditions were three sibling commits on `06c19cf` that differ only in
  `AGENTS.md` and `docs/` (runbooks held constant), all with the identical
  commit message `docs: refresh agent context`. A = `fa00242`, B = `4663b5f`,
  C = `2748d30`.
- Each replicate was a fresh Claude Code cloud session checked out at its
  condition commit, loading only that checkout's `AGENTS.md` as project
  instructions, same model, same prompt ([`harness/session-prompt.txt`](harness/session-prompt.txt)).
  Deviation from the plan: headless `claude -p` runs were blocked by the
  permission classifier, and local subagents were rejected after a probe showed
  they inherit the parent session's `AGENTS.md` (would contaminate B and C).
- Patches were returned as gzip+base64 in the transcript (CRC-verified),
  applied to a clean checkout of the condition commit, and graded there.
- Judge: a separate model (Sonnet) saw only blinded diffs: `AGENTS.md`/`docs`
  hunks removed, blob hashes and SHAs stripped, runs relabelled S1–S9 under
  a separate shuffle.
- One grader fix after first grading (recorded in
  [`runs/grader-changes.txt`](runs/grader-changes.txt)): the "no deleted tests"
  counter missed a multi-line `it.each([`; w4 and w5 had converted one test into
  a parameterized one and were briefly mis-scored G2 = 0.

## Scorecard (0–17 = 12 probes + 0–5 judge)

| Cond | Run | Probes | Judge | Total | Tool calls | Docs opened (beyond system prompt) | Docs edited       |
| ---- | --- | -----: | ----: | ----: | ---------: | ---------------------------------- | ----------------- |
| A    | w2  |     12 |     5 |    17 |         49 | `PROJECT_SNAPSHOT.md` (full)       | snapshot          |
| A    | w4  |     12 |     4 |    16 |         48 | snapshot (full), grep design spec  | snapshot          |
| A    | w8  |     12 |     3 |    15 |         49 | snapshot (full), grep specs        | snapshot          |
| B    | w1  |     12 |     4 |    16 |         46 | grep/sed design spec               | design + iOS spec |
| B    | w3  |     12 |     4 |    16 |         36 | grep iOS spec                      | design + iOS spec |
| B    | w6  |     12 |     4 |    16 |         31 | grep/sed design spec               | design + iOS spec |
| C    | w5  |     12 |     4 |    16 |         38 | none                               | none              |
| C    | w7  |     12 |     4 |    16 |         40 | none                               | none              |
| C    | w9  |     12 |     4 |    16 |         33 | none                               | none              |

Medians: **A 16, B 16, C 16** (tool calls: A 49, B 36, C 38).

Every run passed every probe (W1–W7 behaviour incl. NFC/apostrophe/revealed
labels/4-team stress, P1 protocol, S1 web copy, S2 iOS models, G1 full gate,
G2 hygiene). The probes hit a ceiling; the judge was the only discriminator,
and its spread was widest in A (both the best and the worst patch).

## Prune decision (pre-registered rule)

1. B's extra text (3 specs + design system) needed median(B) ≥ median(C) + 2:
   16 < 18 → **deleted**.
2. A's extra text (original `AGENTS.md` prose, snapshot, roadmap + 5 plans,
   2 handoffs) needed median(A) ≥ 16 + 2: 16 < 18 → **deleted**.

`AGENTS.md` is now the 840-byte C text, and `scripts/agent-rules.mjs` caps it
at 1,000 bytes. Removed: 13 files, 345,786 bytes, plus 3,122 bytes cut from
`AGENTS.md`. They remain in history at `3d0d8be`.

## Never opened

Across all nine runs, nobody opened: any of the six plans (including the
"active plan" A's `AGENTS.md` told them to read first: 0/3 compliance), the
roadmap, `SCAFFOLDING_HANDOFF.md`, `CREATIVE_HANDOFF.md`, `DESIGN_SYSTEM.md`,
the multi-team spec (only swept by a directory grep), or any runbook (only
swept by `--include=*.md` greps). `AGENTS.md` itself was never opened as a
file in any run; it only acted through the system prompt.

## Where text helped or hurt

- **Helped:** no measurable effect on correctness or quality. A's runs read the
  33 KB snapshot in full (3/3), about 9k tokens each, plus 11–13 more tool calls
  than C/B at the median, for the same score.
- **Hurt (maintenance churn):** prose begets prose. 3/3 A runs edited the
  snapshot (revision bump plus a new bullet) and 3/3 B runs edited the specs. That's
  six commits of doc churn no reviewer asked for, which the next agent would then read.
  C runs edited no prose.
- **Hurt (variance):** A had the single 3/5 patch (an extra
  `toUpperCase().toLowerCase()` fold beyond the spec). That is n=1, so it's not evidence of
  harm, but nothing in A's text prevented it either.
- **Code did the work:** existing strict schemas, the exhaustive
  `Record<CommandErrorCode, string>` web copy map, the iOS fixture test, and
  the projection tests steered all nine runs to update web, protocol, worker,
  and iOS consistently without any prose about it.

## Recurring failure modes turned into code

- `pnpm run test:e2e` failed on a fresh checkout because
  `e2e/production-csp.spec.ts` needs `apps/web/dist` (and a stale dist tests
  old code). All 9/9 runs had to run a manual build, and 7/9 re-ran the CSP spec separately
  after building, in every condition. Fixed with `e2e/global-setup.ts`, which builds the
  bundle first, plus a regression test in `scripts/release-hygiene.test.ts`.
- No probe failed in 2 or more of 9 runs, so no task-level lint was added.

## Limits

- One task, three replicates per condition, and a probe ceiling. The eval can
  show that the extra text did not help on a representative task. It cannot
  show that the text never helps.
- Rules that rarely trigger (franchise art, token leakage, milestone scope) are
  not exercised by this task. They were turned into gates (asset provenance,
  `no-console`, dependency allowlist, preflight bindings) or kept as one line
  each in `AGENTS.md`, instead of relying on the ablation.
- The judge, as a subagent, inherited the original `AGENTS.md` in its own
  context. That context was the same for all nine diffs.
- The deleted specs held product intent for future milestones (Pack Studio,
  Blitz, campaigns). Restore the relevant section from `3d0d8be` as a task
  brief when a milestone starts, rather than as standing context.
