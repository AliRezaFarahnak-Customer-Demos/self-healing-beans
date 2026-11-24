---
name: reset-demo
description: Reset the Self Healing Beans coffee demo for another presentation. Use for "reset the demo", "restore the original state and code", "put it back to demo-baseline", or a preview of what a reset would change. Not for warming up, rehearsing an order, or tearing down infrastructure.
---

# Reset Self Healing Beans

Use the repository's `scripts/reset-demo.ps1` from a PowerShell 7 shell at the repo root. The normal reset restores exactly the `src/` and `tests/` trees from the published `demo-baseline` tag. It preserves Git history, this skill, the runbook, the automation, the SRE agent and its OAuth connection. Historical alerts, telemetry, closed issues and merged PRs are evidence, not reset targets.

1. **Preview first.** Run `pwsh -NoProfile -File .\scripts\reset-demo.ps1 -Preview`. It checks the private remote, clean and synchronized `main`, baseline tag, active Azure subscription and local `infra/.outputs.json`. It lists the source differences, open `sre-incident` issues and their linked open PRs. A missing prerequisite is a stop condition; do not stash, commit, change subscriptions or provision infrastructure on the user's behalf.
2. **Confirm the scope.** Show the repository, app, files and issue/PR numbers from the preview. Explain that applying will close those items, discard in-memory orders, turn winter off and replace the demo alert. Wait for confirmation against that preview. For a preview-only request, stop here. If an investigation or Copilot session is still writing, let it finish first; wait for the last exception to leave the five-minute alert window so the new rule doesn't pick up the previous run.
3. **Apply once.** Run `pwsh -NoProfile -File .\scripts\reset-demo.ps1` and wait for it to finish. Use the normal commit path, not `-Hard`, a force push, or teardown. Never submit an order to verify a reset. If a step fails, report what already changed and the exact error; preview again before retrying.
4. **Verify and report.** Run `git diff --exit-code demo-baseline HEAD -- src tests` (exit 0 means both trees match). Report the restored commit, live version, health, winter state, fresh alert name and closed issue/PR numbers from the successful run. The *source* must match the tag; the live *SHA* must match the current `main`, not necessarily the tag. Refresh the storefront tab to clear any browser-only cart from the previous presentation.
