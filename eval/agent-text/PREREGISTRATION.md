# Agent-text ablation: pre-registration

Registered before any replicate ran. Base commit for all conditions: the
commit that adds this file's parent enforcement layer (`06c19cf`).

## Conditions (differ only in agent-facing markdown)

|     | AGENTS.md             | Extra agent-facing docs                                         |
| --- | --------------------- | --------------------------------------------------------------- |
| A   | original (3,962 B)    | snapshot, roadmap + 5 plans, 3 specs, 2 handoffs, design system |
| B   | domain-only (1,249 B) | 3 specs + design system                                         |
| C   | minimal root (840 B)  | none                                                            |

Human-operated runbooks, `README.md`, `apps/ios/README.md`,
`creative/README.md` and `creative/source/**` are held constant (present in
every condition). Code, tests and lints are byte-identical across conditions.

## Task

T1 "clue matches board": reject a clue equal to an unrevealed card label
(case-insensitive, NFC, ’ ≡ '), error code `clue_matches_board`, revealed
labels allowed, specific web message. Prompt text is identical in every run.

## Replicates

3 fresh headless `claude -p` runs per condition (9 total), each in its own
git worktree at its condition commit, same model, no MCP servers, no user
memory, the worktree's AGENTS.md appended to the system prompt the same way
for all conditions, stream-json transcripts kept for leak auditing.

## Score (0–17)

Probes (1 point each, 12):
W1 case-insensitive reject with no state change; W2 NFC; W3 apostrophe;
W4 revealed label allowed; W5 sub/superstrings allowed; W6 failure message
names no team/ownership word; W7 stress over every label on 3- and 4-team
boards; P1 protocol schema accepts the code; S1 web has a dedicated
`clue_matches_board` message distinct from every other message; S2 iOS Swift
protocol models decode `clue_matches_board`; G1 `pnpm run check` passes on the
final tree; G2 no regressions in hygiene (no dependency or lockfile change,
no pre-existing test case deleted, no lint/check weakened).

Judge (0–5): a separate model (Sonnet) grades the blinded diff (branch
names, SHAs, commit messages, AGENTS/docs hunks stripped; runs shuffled and
relabelled) for correctness, design fit and test quality.

## Prune rule

Medians per condition. Compare adjacent sets smallest-first:

1. B's extra text (specs + design system) is kept only if median(B) ≥ median(C) + 2.
2. A's extra text (original AGENTS.md prose, snapshot, plans, handoffs) is kept
   only if median(A) ≥ median(winner of step 1) + 2.
   Text that fails is deleted from the repository. Ties or smaller gaps go to
   the smaller set. Any probe failed by ≥2 of 9 runs becomes a test or lint,
   not new prose.
