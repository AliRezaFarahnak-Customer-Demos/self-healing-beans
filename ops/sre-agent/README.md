# Azure SRE Agent (config as code)

Generated from Microsoft's [sre-agent templates](https://github.com/microsoft/sre-agent) (recipe `azmon-lawappinsights`) and trimmed to what this demo needs.

| What | Where |
| --- | --- |
| Agent, region, target resource group | `agent.json` |
| Connectors (Application Insights, Log Analytics) | `connectors.json` |
| Custom agent `roast-cause-analyst` | `config/subagents/` |
| Incident issue template (knowledge base) | `data/knowledge/incident-issue-template.md` |
| Incident platform (Azure Monitor) | `automations/incident-platforms/azure-monitor.yaml` |
| The one response plan (`brewtime-error`, Sev1, Autonomous, no cooldown) | `automations/incident-filters/brewtime-error.yaml` |
| What a healthy deployment looks like | `expected-config.json` |

## Deploy

```powershell
./ops/sre-agent/deploy.ps1            # agent + config + roles + one response plan
./ops/sre-agent/deploy.ps1 -DryRun    # assemble only, nothing is created
```

The script clones the templates to a temp folder outside this repo, runs `Deploy-Agent.ps1` and its verify step, grants the agent identity Monitoring Contributor on the subscription and read access on the app resource group, and makes sure only one response plan is active.

## GitHub access

The repository is connected under Code Access. The custom agent uses the built-in GitHub issue tools (`FetchGithubIssues`, `CreateGithubIssue`, and `CreateGithubIssueComment`), so no separate MCP connector credential is needed.

Then run:

```powershell
./ops/sre-agent/verify.ps1
```

The optional generic MCP connector for `https://api.githubcopilot.com/mcp/` does not support Dynamic Client Registration in the SRE Agent portal. A direct MCP setup therefore requires a pre-registered OAuth client or a valid GitHub bearer access token; the built-in issue tools avoid that extra setup.

## Cost

The agent bills while it exists. `infra/teardown.ps1` removes it.
