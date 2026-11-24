[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\infra\lib.ps1')

$o = Read-Outputs
$baseUrl = $o.webAppUrl.TrimEnd('/')

Write-Host "Waking $baseUrl"
$healthy = $false
for ($attempt = 1; $attempt -le 12; $attempt++) {
    try {
        $health = Invoke-RestMethod -Uri "$baseUrl/healthz" -TimeoutSec 15
        if ($health -eq 'ok') {
            $healthy = $true
            break
        }
    }
    catch {
        if ($attempt -eq 12) { throw "App did not become healthy at $baseUrl/healthz`: $($_.Exception.Message)" }
        Start-Sleep -Seconds 5
    }
}
if (-not $healthy) { throw "App did not become healthy at $baseUrl/healthz." }

$campaign = Invoke-RestMethod -Uri "$baseUrl/api/campaigns/winter" -TimeoutSec 15
if ($campaign.active) {
    $campaign = Invoke-RestMethod -Uri "$baseUrl/api/campaigns/winter" -Method Put `
        -ContentType 'application/json' -Body '{"active":false}' -TimeoutSec 15
}
if ($campaign.active) { throw 'Winter menu is still active after the reset request.' }

$subscription = $o.subscriptionId
$rg = $o.resourceGroup
$agentRg = "rg-$($o.app)-sre"
$agent = "$($o.app)-sre"
$agentPortal = "https://sre.azure.com/agents/subscriptions/$subscription/resourceGroups/$agentRg/providers/Microsoft.App/agents/$agent"
$appInsights = "https://portal.azure.com/#@$($o.tenantId)/resource$($o.appInsightsId)/failures"
$alerts = 'https://portal.azure.com/#view/Microsoft_Azure_Monitoring_Alerts/AlertsManagementBlade/alertsV2'

Write-Host "`nReady: app is healthy; winter menu is off."
@(
    [pscustomobject]@{ Tab = 'Coffee app'; Url = $baseUrl }
    [pscustomobject]@{ Tab = 'Application Insights failures'; Url = $appInsights }
    [pscustomobject]@{ Tab = 'Azure Monitor alerts'; Url = $alerts }
    [pscustomobject]@{ Tab = 'SRE Agent incidents'; Url = "$agentPortal/views/incidents" }
    [pscustomobject]@{ Tab = 'GitHub issues'; Url = "https://github.com/$($o.repo)/issues" }
    [pscustomobject]@{ Tab = 'GitHub Actions'; Url = "https://github.com/$($o.repo)/actions" }
) | ForEach-Object { Write-Host "$($_.Tab): $($_.Url)" }
