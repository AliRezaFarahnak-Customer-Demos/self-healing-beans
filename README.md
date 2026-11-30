# Self Healing Beans

A production bug in a coffee shop app is found, fixed and shipped while agents do the legwork and engineers make the decisions. Azure Monitor catches the error, the Azure SRE Agent finds the root cause and opens a GitHub issue, a GitHub Copilot automation writes a tested fix, and an engineer reviews and merges it.

https://github.com/user-attachments/assets/2506b57a-c59f-47c0-bf49-60b224c56d63

*Recorded live in production on 28 November 2026 (7 minutes, no sound). Waiting time is cut; every timestamp is real.*

## What happened

| Time | What happened | Who |
| --- | --- | --- |
| 00:00 | A customer's Gingerbread Latte order fails with HTTP 500 | Customer |
| 01:06 | A Sev1 alert fires | Azure Monitor |
| 03:44 | The root cause is written up as a GitHub issue | Azure SRE Agent |
| 03:56 | The issue's `sre-incident` label starts Copilot | Copilot automation |
| 07:18 | A pull request is ready: a failing test first, then a one-line fix, and all 19 tests pass | GitHub Copilot |

No one touched a keyboard until then. Next, an engineer approved CI (it passed in 44 seconds), reviewed and merged, and GitHub Actions shipped the fix in about 2 minutes. The same customer's order then went through.

## How it works

```mermaid
flowchart LR
    subgraph Customer
        U[Customer browser]
    end

    subgraph Azure["Azure (swedencentral)"]
        APP["App Service<br/>.NET 10 API and storefront"]
        AI[("Application Insights<br/>and Log Analytics")]
        AL{{"Azure Monitor alert<br/>brewtime-error"}}
        SRE["Azure SRE Agent<br/>roast-cause-analyst"]
    end

    subgraph GitHub
        ISS["Issue<br/>label sre-incident"]
        AUTO["Copilot automation<br/>hotfix-barista"]
        PR["Pull request<br/>with regression test"]
        GHA["GitHub Actions<br/>build, test, deploy"]
    end

    H(["Engineer reviews and merges"])

    U -->|orders| APP
    APP -->|traces, exceptions| AI
    AI -->|log search rule| AL
    AL -->|incident| SRE
    SRE -->|queries telemetry, reads code| AI
    SRE -->|opens| ISS
    ISS -->|issue labeled| AUTO
    AUTO -->|opens| PR
    PR --> H
    H -->|merge to main| GHA
    GHA -->|OIDC deploy| APP
    APP -.->|new version badge| U
```

## Guardrails

- **Azure SRE Agent** ([instructions](ops/sre-agent/config/subagents/roast-cause-analyst.instructions.md)): reads telemetry and code with read-only tools. On GitHub it can only open, comment on and update issues.
- **Copilot automation `hotfix-barista`** ([prompt](ops/copilot/hotfix-barista.md)): starts only when an issue gets the `sre-incident` label. It has a short list of tools and can write only to that issue and the pull request it opens. Changes to its own prompt need manual approval.
- **Repository rules** ([.github/copilot-instructions.md](.github/copilot-instructions.md)): start every fix with a failing test, fix the root cause, never hide an error, and leave infrastructure alone.
- **People:** CI runs on Copilot's pull request only after someone approves it, and only a person merges.

Built with Azure App Service, Application Insights, Azure Monitor alerts, the Azure SRE Agent, GitHub Copilot automations, GitHub Actions and .NET 10.

## Use it

- **Present it:** play the recording above and talk over it.
- **Run it live:** follow [DEMO.md](DEMO.md). Ordering a winter drink in production starts a real incident. Afterwards, ask Copilot to **reset the demo**, or run `pwsh scripts/reset-demo.ps1`.
- **Set it up or change it:** see [SETUP.md](SETUP.md).
