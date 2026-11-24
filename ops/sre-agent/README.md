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

## Browser steps (GitHub OAuth, once per agent)

1. Connectors > Add connector > MCP server. Name `github`, URL `https://api.githubcopilot.com/mcp/`, authentication OAuth, then sign in as the user who owns the issues.
2. Code access > Add repository > GitHub, and pick this repository.
3. Incidents > Response plans: only `brewtime-error` is active and the reinvestigation cooldown is off.

Then run:

```powershell
./ops/sre-agent/verify.ps1
```

## Cost

The agent bills while it exists. `infra/teardown.ps1` removes it.
