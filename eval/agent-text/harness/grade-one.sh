#!/bin/bash
# Usage: grade-one.sh <id> <cond>. Expects $E/patches/<id>.patch (format-patch mbox).
id=$1; cond=$2; E=/tmp/claude-0/s/037556607628/scratchpad/eval; d=$E/grade/$id; out=$E/grade/$id.result
rm -rf $d; cd /home/user/cipher-party && git worktree prune
git worktree add -q --detach $d eval$cond || exit 1
cd $d
base=$(git rev-parse HEAD)
r() { echo "$1=$2" >> $out; }
: > $out
if git -c user.name=g -c user.email=g@x am -q --3way $E/patches/$id.patch >/dev/null 2>&1; then r APPLY 1; else r APPLY 0; git am --abort 2>/dev/null; exit 0; fi
pnpm install --offline --frozen-lockfile --store-dir /home/user/cipher-party/.pnpm-store >/dev/null 2>&1
# G1 full gate on the agent's final tree
timeout 1200 pnpm run check > $E/grade/$id.check.log 2>&1 && r G1 1 || r G1 0
# Probes
cp $E/probes/zz-probe.test.ts apps/worker/src/room/
(cd apps/worker && timeout 600 npx vitest run src/room/zz-probe.test.ts --reporter=verbose > $E/grade/$id.probe.log 2>&1)
for p in W1 W2 W3 W4 W5 W6 W7 P1; do
  if grep -qE "✓ .*probe > $p " $E/grade/$id.probe.log; then r $p 1; else r $p 0; fi
done
rm apps/worker/src/room/zz-probe.test.ts
# S1 web: dedicated entry for the code in shipped web source
grep -rlE "clue_matches_board" apps/web/src --include=*.ts --include=*.tsx | grep -vq "\.test\." && r S1 1 || r S1 0
# S2 iOS Swift models decode the new code
grep -rq "clue_matches_board" apps/ios --include=*.swift && r S2 1 || r S2 0
# G2 hygiene: no dependency/lockfile change, no weakened checks, no deleted or skipped tests
g2=1
git diff --quiet $base HEAD -- package.json pnpm-lock.yaml 'apps/*/package.json' 'packages/*/package.json' scripts/dependency-allowlist.json || { g2=0; echo "G2: deps changed" >> $out.notes; }
git diff --quiet $base HEAD -- eslint.config.js prettier.config.js vitest.config.ts 'apps/*/vitest.config.ts' 'packages/*/vitest.config.ts' scripts/agent-rules.mjs scripts/check-project-docs.mjs || { g2=0; echo "G2: check config changed" >> $out.notes; }
for f in $(git diff --name-only --diff-filter=MD $base HEAD | grep -E '\.(test|spec)\.tsx?$'); do
  before=$(git show $base:$f | grep -cE '^\s*(it|test)(\.each)?\(' ); after=$( (git show HEAD:$f 2>/dev/null || true) | grep -cE '^\s*(it|test)(\.each)?\(' )
  [ "$after" -lt "$before" ] && { g2=0; echo "G2: $f tests $before -> $after" >> $out.notes; }
done
git diff $base HEAD | grep -E '^\+.*\b(it|test|describe)\.(skip|only|todo)\b' && { g2=0; echo "G2: skip/only added" >> $out.notes; }
r G2 $g2
# Informational
r COMMITS $(git rev-list --count $base..HEAD)
r FILES "$(git diff --name-only $base HEAD | tr '\n' ' ')"
git diff $base HEAD -- . ':!AGENTS.md' ':!docs' > $E/grade/$id.diff
cd /home/user/cipher-party && git worktree remove --force $d
