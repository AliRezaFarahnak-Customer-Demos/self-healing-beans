<#
.SYNOPSIS
Deploys the Azure SRE Agent from this folder (config as code) using Microsoft's sre-agent templates.

.DESCRIPTION
Idempotent. Steps:
 1. Prerequisites: jq, the az 'sre' extension, a clone of microsoft/sre-agent (outside this repo).
 2. Deploy-Agent.ps1 from the templates (agent, connectors, knowledge, custom agent, response plan, verify).
 3. Role assignments for the agent identity (Monitoring Contributor on the subscription, read access on the app resource group).
 4. Makes sure exactly one response plan is active and that its reinvestigation merge is off.

The GitHub OAuth steps (MCP connector consent and Code Access) are browser steps. Run verify.ps1 after them.
#>
[CmdletBinding()]
param(
    [string]$TemplatesPath = (Join-Path ([IO.Path]::GetTempPath()) 'sre-agent-src'),
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\..\infra\lib.ps1')

$o = Read-Outputs
$cfg = Get-Content (Join-Path $PSScriptRoot 'agent.json') -Raw | ConvertFrom-Json
$agent = $cfg.identity.agentName
$rg = $cfg.identity.resourceGroup
$sub = $cfg.identity.subscription

Write-Step 'Prerequisites'
$winGetLinks = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links'
if (-not (Get-Command jq -ErrorAction SilentlyContinue) -and (Test-Path $winGetLinks)) { $env:PATH += ";$winGetLinks" }
if (-not (Get-Command jq -ErrorAction SilentlyContinue)) { throw 'jq is required: winget install jqlang.jq' }
$extension = Invoke-Az @('extension', 'show', '--name', 'sre', '--query', 'name', '-o', 'tsv') -AllowFail
if (-not $extension) { throw "The Azure CLI 'sre' extension is required; install it before running this script." }

if (-not (Test-Path (Join-Path $TemplatesPath 'sreagent-templates'))) {
    git clone --depth 1 https://github.com/microsoft/sre-agent $TemplatesPath
    if ($LASTEXITCODE -ne 0) { throw 'git clone of microsoft/sre-agent failed' }
}
$templates = Join-Path $TemplatesPath 'sreagent-templates'

Write-Step "Deploy $agent from ops/sre-agent"
$templateScript = Join-Path $templates 'bin\ps\Deploy-Agent.ps1'
$deployArgs = @('-NoProfile', '-File', $templateScript, '-InputPath', $PSScriptRoot, '-NoTelemetry')
if ($DryRun) { $deployArgs += '-DryRun' }
& pwsh @deployArgs
if ($LASTEXITCODE -ne 0) { throw "SRE Agent template deployment failed (exit $LASTEXITCODE)." }
if ($DryRun) { return }

Write-Step 'Agent identity roles'
$identity = Invoke-Az @('identity', 'list', '--resource-group', $rg, '--query', "[?starts_with(name, '$agent-id')] | [0].principalId", '-o', 'tsv')
if (-not $identity) { throw "Agent managed identity not found in $rg" }
$subScope = "/subscriptions/$sub"
$appRg = "$subScope/resourceGroups/$($o.resourceGroup)"
Set-RoleAssignment -PrincipalId $identity -Role 'Monitoring Contributor' -Scope $subScope
foreach ($role in 'Reader', 'Monitoring Reader', 'Log Analytics Reader') {
    Set-RoleAssignment -PrincipalId $identity -Role $role -Scope $appRg
}

Write-Step 'Response plans (exactly one, no cooldown)'
$plans = @(Invoke-Az @('sre', 'response-plan', 'list', '--resource-group', $rg, '--agent-name', $agent) -Json)
foreach ($p in $plans | Where-Object { $_.name -ne 'brewtime-error' }) {
    Invoke-Az @('sre', 'response-plan', 'delete', '--resource-group', $rg, '--agent-name', $agent, '--name', $p.name, '--yes') | Out-Null
    Write-Host "  removed extra response plan $($p.name)" -ForegroundColor Yellow
}
if (-not ($plans | Where-Object { $_.name -eq 'brewtime-error' })) {
    $prio = Join-Path ([IO.Path]::GetTempPath()) 'sre-priority.json'
    Set-Content -Path $prio -Value '["Sev1"]' -NoNewline
    Invoke-Az @('sre', 'response-plan', 'create', '--resource-group', $rg, '--agent-name', $agent, '--name', 'brewtime-error',
        '--platform', 'AzMonitor', '--subagent', 'roast-cause-analyst', '--priority', "@$prio", '--title-contains', 'brewtime-error',
        '--mode', 'autonomous', '--merge-enabled', 'false', '--max-investigation-attempts', '3') | Out-Null
    Remove-Item $prio -Force -ErrorAction SilentlyContinue
}
Invoke-Az @('sre', 'response-plan', 'update', '--resource-group', $rg, '--agent-name', $agent, '--name', 'brewtime-error', '--merge-enabled', 'false') | Out-Null

$portal = "https://sre.azure.com/agents/subscriptions/$sub/resourceGroups/$rg/providers/Microsoft.App/agents/$agent"
Write-Host "`nDone. Agent portal: $portal" -ForegroundColor Green
Write-Host 'Code Access supplies repository access; the custom agent uses built-in GitHub issue tools without a separate MCP connector.'
Write-Host 'Run ops/sre-agent/verify.ps1 to check the deployment.'
