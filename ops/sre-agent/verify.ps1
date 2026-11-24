<#
.SYNOPSIS
Checks the SRE Agent after the browser steps: GitHub MCP connector authorized, repo connected,
exactly one response plan with the reinvestigation merge off, custom agent present, roles granted.
Read-only.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\..\infra\lib.ps1')

$o = Read-Outputs
$cfg = Get-Content (Join-Path $PSScriptRoot 'agent.json') -Raw | ConvertFrom-Json
$agent = $cfg.identity.agentName
$rg = $cfg.identity.resourceGroup
$sub = $cfg.identity.subscription
$repoName = ($o.repo -split '/')[-1]

$endpoint = Invoke-Az @('sre', 'agent', 'show', '--name', $agent, '--resource-group', $rg, '--query', 'properties.agentEndpoint', '-o', 'tsv')
$token = Invoke-Az @('account', 'get-access-token', '--resource', 'https://azuresre.dev', '--query', 'accessToken', '-o', 'tsv')
$headers = @{ Authorization = "Bearer $token" }

function Get-Dp([string]$Path) {
    try { Invoke-RestMethod -Uri "$endpoint$Path" -Headers $headers -TimeoutSec 30 }
    catch { $null }
}
function Get-Items($r) { if ($null -eq $r) { @() } elseif ($r.PSObject.Properties['value']) { @($r.value) } else { @($r) } }

$results = [System.Collections.Generic.List[object]]::new()
function Add-Check([string]$Name, [bool]$Ok, [string]$Detail) {
    $results.Add([pscustomobject]@{ Check = $Name; Ok = $Ok; Detail = $Detail })
}

$connectors = Get-Items (Get-Dp '/api/v2/extendedAgent/connectors')
Add-Check 'App Insights connector' ([bool]($connectors | Where-Object { $_.properties.dataConnectorType -eq 'AppInsights' })) ''

$repos = Get-Items (Get-Dp '/api/v2/repos')
Add-Check "Code access: $repoName" ([bool]($repos | Where-Object { $_.name -eq $repoName })) "repos connected: $(($repos | ForEach-Object { $_.name }) -join ', ')"

$agents = Get-Items (Get-Dp '/api/v2/extendedAgent/agents')
$analyst = $agents | Where-Object { $_.name -eq 'roast-cause-analyst' }
Add-Check 'Custom agent roast-cause-analyst' ([bool]$analyst) ''
$requiredGithubTools = @('FetchGithubIssues', 'CreateGithubIssue', 'CreateGithubIssueComment')
$availableGithubTools = @($analyst.properties.tools)
$missingGithubTools = @($requiredGithubTools | Where-Object { $_ -notin $availableGithubTools })
Add-Check 'Built-in GitHub issue tools' ($missingGithubTools.Count -eq 0) $(if ($missingGithubTools.Count) { "missing: $($missingGithubTools -join ', ')" } else { $requiredGithubTools -join ', ' })

$plans = Get-Items (Get-Dp '/api/v2/extendedAgent/incidentFilters')
$active = @($plans | Where-Object { $_.properties.isEnabled })
Add-Check 'Exactly one active response plan' ($active.Count -eq 1) "active: $(($active | ForEach-Object { $_.name }) -join ', ')"
$plan = $plans | Where-Object { $_.name -eq 'brewtime-error' }
if ($plan) {
    $p = $plan.properties
    Add-Check 'Plan: Sev1, title contains brewtime-error' (($p.priorities -contains 'Sev1') -and $p.titleContains -eq 'brewtime-error') "priorities=$($p.priorities -join ',') titleContains=$($p.titleContains)"
    Add-Check 'Plan: roast-cause-analyst, Autonomous' ($p.handlingAgent -eq 'roast-cause-analyst' -and $p.agentMode -eq 'Autonomous') "handler=$($p.handlingAgent) mode=$($p.agentMode)"
    Add-Check 'Plan: reinvestigation merge off' (-not $p.mergeEnabled) "mergeEnabled=$($p.mergeEnabled)"
}
else {
    Add-Check 'Plan brewtime-error exists' $false 'missing - run ops/sre-agent/deploy.ps1'
}

$principal = Invoke-Az @('identity', 'list', '--resource-group', $rg, '--query', "[?starts_with(name, '$agent-id')] | [0].principalId", '-o', 'tsv')
$roles = @(Invoke-Az @('role', 'assignment', 'list', '--assignee', $principal, '--all', '--query', '[].roleDefinitionName') -Json)
Add-Check 'Role: Monitoring Contributor' ($roles -contains 'Monitoring Contributor') ''
Add-Check 'Role: Reader on app resource group' ($roles -contains 'Reader') ''

$results | ForEach-Object {
    $mark = if ($_.Ok) { 'PASS' } else { 'FAIL' }
    $color = if ($_.Ok) { 'Green' } else { 'Red' }
    Write-Host ("{0}  {1}  {2}" -f $mark, $_.Check, $_.Detail) -ForegroundColor $color
}
if ($results | Where-Object { -not $_.Ok }) { exit 1 }
