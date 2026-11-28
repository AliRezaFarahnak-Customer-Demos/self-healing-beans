<#
.SYNOPSIS
Creates or recreates the brewtime-error alert rule on the Application Insights resource.

.DESCRIPTION
Default: creates (or updates) a rule named brewtime-error.
-Fresh: creates brewtime-error-N with the next free N and then retires the previous demo rules,
so that a new alert is a new incident thread for the SRE Agent.
#>
[CmdletBinding()]
param(
    [string]$Name = 'brewtime-error',
    [switch]$Fresh
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib.ps1')

$o = Read-Outputs
$base = 'brewtime-error'

$existing = @(Invoke-Az @('monitor', 'scheduled-query', 'list', '--resource-group', $o.resourceGroup, '--query', '[].name') -Json) |
    Where-Object { $_ -match '^brewtime-error(-\d+)?$' }

if ($Fresh) {
    $numbers = @($existing | ForEach-Object { if ($_ -match '-(\d+)$') { [int]$Matches[1] } else { 1 } })
    $next = if ($numbers.Count -gt 0) { ($numbers | Measure-Object -Maximum).Maximum + 1 } else { 1 }
    $Name = if ($next -le 1) { $base } else { "$base-$next" }
}

# On App Service the Azure Monitor distro reports the site name as cloud_RoleName, even with OTEL_SERVICE_NAME set,
# so match both names.
$query = "exceptions | where cloud_RoleName in ('$($o.cloudRoleName)', '$($o.webAppName)')"

function New-Rule([string]$Frequency) {
    Invoke-Az @(
        'monitor', 'scheduled-query', 'create',
        '--name', $Name,
        '--resource-group', $o.resourceGroup,
        '--location', $o.location,
        '--scopes', $o.appInsightsId,
        '--condition', "count 'Q1' > 0",
        '--condition-query', "Q1=$query",
        '--description', 'Unhandled exception in the coffee API',
        '--evaluation-frequency', $Frequency,
        '--window-size', '5m',
        '--severity', '1',
        '--auto-mitigate', 'true'
    ) | Out-Null
}

$frequency = '1m'
try { New-Rule $frequency }
catch {
    # One-minute rules need data already ingested in the queried table.
    if ($_.Exception.Message -notmatch 'QueryNotContainKnownTable|One-minute frequency') { throw }
    $frequency = '5m'
    Write-Host "  1m is not accepted yet (the exceptions table is empty); using 5m. Recreate with infra/alert.ps1 -Fresh after the first exception is ingested." -ForegroundColor DarkYellow
    New-Rule $frequency
}

if ($Fresh) {
    foreach ($rule in $existing) {
        Invoke-Az @('monitor', 'scheduled-query', 'delete', '--name', $rule, '--resource-group', $o.resourceGroup, '--yes') | Out-Null
        Write-Host "  removed alert rule $rule" -ForegroundColor DarkGray
    }
}

Write-Host "  alert rule '$Name' is active (every $frequency over 5m, severity 1)" -ForegroundColor Green
$Name
