# 40-minute demo run sheet

## Before the audience arrives

- Run `pwsh scripts/warmup.ps1`; keep the six URLs it prints open.
- Confirm GitHub Actions is green on `main`, and the app footer shows the latest deploy run number and commit.
- Reload the coffee app tab with Ctrl+F5. The footer badge always shows the server's build, but a tab opened before an earlier deploy can still be running the old storefront.
- Have the SRE Agent portal open at **Incidents** and the response plan page available.
- Do not pre-create an incident. The live order should produce the evidence.

## Live run

| Time | What to do | What the audience sees |
| --- | --- | --- |
| 00:00–03:00 | In the app, switch on **Launch winter menu**, add one **Gingerbread Latte**, and submit the order once. | The order fails in the app, which displays its trace ID and the on-call message. No automatic retry occurs. |
| 03:00–05:00 | Open Application Insights **Failures** and Azure Monitor **Alerts**. While telemetry arrives, explain the app, managed identity, telemetry, and alert path. | The exception appears in telemetry; the `brewtime-error` alert becomes active. |
| 05:00–10:00 | In the SRE Agent portal, open **Incidents** and the new incident thread. Show the telemetry evidence, code reference, and proposed issue. | The agent investigates the alert and creates one GitHub issue with label `sre-incident`. |
| 10:00–20:00 | Open the issue, then the `hotfix-barista` session/automation run. Follow the regression test, fix, checks, and pull request. | Copilot works on a branch and opens a PR. The PR links back to the incident. |
| 20:00–25:00 | On the PR, click **Approve and run workflows** if GitHub presents that control. Wait for all required checks to turn green. Review the diff and PR summary. | The PR checks run; the human reviewer remains in control of merge. |
| 25:00–30:00 | Merge the PR after review. Open the Actions deploy run. | GitHub Actions builds, tests, publishes with the commit SHA, and deploys through OIDC. |
| 30:00–33:00 | Return to the app. Place the same order again and watch it brew. Then hover the build badge in the footer. | The order succeeds: the brew screen grinds, brews and pours, then says **Ready! Pick it up at the counter** with the order number on the pickup board. The footer badge shows the new run number and the app announces **New version deployed**; its release notes list the fix at the top. |
| 33:00–40:00 | Recap the hand-offs, show the issue/PR/run history, and take questions. | The audience can trace each hand-off from the customer click to the live deployment. |

## Plan B if an automation hop is slow

1. If the Azure SRE Agent has not created an issue after five minutes, create one from the `incident-issue-template-md` template in the SRE Agent knowledge base. Include the observed trace and evidence, then add the `sre-incident` label.
2. The label starts the same `hotfix-barista` automation. If its session is queued, keep the issue open and continue with the architecture walkthrough rather than triggering another order.
3. If checks or deployment are slow, show their live status and continue the recap. Do not merge until the PR checks are green.

## Reset

After the fix has been merged and confirmed live, ask Copilot in this repo: **"Reset the demo to its original state and code."** The `reset-demo` skill previews the changes and asks for confirmation. To do the same from PowerShell:

```powershell
pwsh -NoProfile -File .\scripts\reset-demo.ps1 -Preview
pwsh -NoProfile -File .\scripts\reset-demo.ps1
```

The preview makes no changes. Applying closes open demo issues and their linked open PRs, restores the original `src/` and `tests/` (including the storefront copy) from `demo-baseline` without rewriting history, and verifies the live version. It clears in-memory orders, turns winter off and rotates the demo alert. It does not submit an order, delete infrastructure or erase incident history. Refresh the storefront tab to empty its local cart.
