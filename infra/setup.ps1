<#
.SYNOPSIS
Creates everything the demo needs in Azure and wires it to GitHub. Safe to run again.

.DESCRIPTION
Resource group, Log Analytics, Application Insights, Linux App Service (B1, .NET 10), managed identities,
the brewtime-error alert rule, the GitHub OIDC deploy identity, the sre-incident label and the repository
variables used by the deploy workflow. Writes infra/.outputs.json (gitignored).
#>
[CmdletBinding()]
param(
    [string]$Location = 'swedencentral',
    [switch]$SkipGitHub,
    [switch]$WideDeployScope
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib.ps1')

$app = Get-AppName
$rg = "rg-$app"
$cloudRole = "$app-api"

Write-Step 'Preflight'
$account = Invoke-Az @('account', 'show') -Json
$subscriptionId = $account.id
$tenantId = $account.tenantId
Write-Host "  subscription $($account.name) ($subscriptionId)"
Write-Host "  tenant       $tenantId"

$repo = (& gh repo view --json nameWithOwner -q .nameWithOwner).Trim()
if (-not $repo) { throw 'Could not determine OWNER/REPO. Is the git remote set?' }
$visibility = (& gh repo view --json visibility -q .visibility).Trim()
Write-Host "  repository   $repo ($visibility)"
if (-not $SkipGitHub -and $visibility -ne 'PRIVATE') {
    throw "Repository $repo is $visibility. Automations do not run on public repositories. Make it private first."
}

$hash = [BitConverter]::ToString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($subscriptionId))).Replace('-', '').ToLowerInvariant()
$suffix = $hash.Substring(0, 5)
$webAppName = "$app-$suffix"
$workspaceName = "log-$app"
$insightsName = "appi-$app"
$planName = "asp-$app"
$deployIdentityName = "id-$app-deploy"

Write-Step 'Resource providers'
foreach ($ns in 'Microsoft.Web', 'Microsoft.Insights', 'Microsoft.OperationalInsights', 'Microsoft.ManagedIdentity', 'Microsoft.AlertsManagement') {
    $state = Invoke-Az @('provider', 'show', '--namespace', $ns, '--query', 'registrationState', '-o', 'tsv')
    if ($state -ne 'Registered') {
        Invoke-Az @('provider', 'register', '--namespace', $ns) | Out-Null
        Write-Host "  registering $ns (was $state)"
    }
    else { Write-Host "  $ns registered" -ForegroundColor DarkGray }
}

Write-Step "Resource group $rg"
Invoke-Az @('group', 'create', '--name', $rg, '--location', $Location, '--tags', "app=$app", 'purpose=demo') | Out-Null
Write-Host "  ready" -ForegroundColor Green

Write-Step "Log Analytics workspace $workspaceName"
$workspace = Invoke-Az @('monitor', 'log-analytics', 'workspace', 'create', '--resource-group', $rg, '--workspace-name', $workspaceName, '--location', $Location, '--retention-time', '30') -Json
Write-Host "  $($workspace.id)" -ForegroundColor DarkGray

Write-Step "Application Insights $insightsName"
$insights = Invoke-Az @('monitor', 'app-insights', 'component', 'create', '--app', $insightsName, '--resource-group', $rg, '--location', $Location, '--kind', 'web', '--application-type', 'web', '--workspace', $workspace.id) -Json
Write-Host "  $($insights.id)" -ForegroundColor DarkGray

Write-Step "App Service plan $planName (Linux B1)"
$plan = Invoke-Az @('appservice', 'plan', 'show', '--name', $planName, '--resource-group', $rg) -Json -AllowFail
if (-not $plan) {
    $plan = Invoke-Az @('appservice', 'plan', 'create', '--name', $planName, '--resource-group', $rg, '--location', $Location, '--is-linux', '--sku', 'B1') -Json
    Write-Host "  created" -ForegroundColor Green
}
else { Write-Host "  exists" -ForegroundColor DarkGray }

Write-Step "Web app $webAppName (DOTNETCORE:10.0)"
$webApp = Invoke-Az @('webapp', 'show', '--name', $webAppName, '--resource-group', $rg) -Json -AllowFail
if (-not $webApp) {
    $webApp = Invoke-Az @('webapp', 'create', '--name', $webAppName, '--resource-group', $rg, '--plan', $planName, '--runtime', 'DOTNETCORE:10.0') -Json
    Write-Host "  created" -ForegroundColor Green
}
else { Write-Host "  exists" -ForegroundColor DarkGray }

Invoke-Az @('webapp', 'update', '--name', $webAppName, '--resource-group', $rg, '--https-only', 'true') | Out-Null
Invoke-Az @('webapp', 'config', 'set', '--name', $webAppName, '--resource-group', $rg, '--always-on', 'true', '--min-tls-version', '1.2', '--ftps-state', 'Disabled', '--generic-configurations', 'healthCheckPath=/healthz') | Out-Null
Write-Host "  Always On, HTTPS only, health check /healthz" -ForegroundColor Green

Write-Step 'Web app managed identity and telemetry access'
$identity = Invoke-Az @('webapp', 'identity', 'assign', '--name', $webAppName, '--resource-group', $rg) -Json
Set-RoleAssignment -PrincipalId $identity.principalId -Role 'Monitoring Metrics Publisher' -Scope $insights.id

$settingsFile = Join-Path ([IO.Path]::GetTempPath()) "appsettings-$([Guid]::NewGuid().ToString('N')).json"
try {
    [ordered]@{
        APPLICATIONINSIGHTS_CONNECTION_STRING = $insights.connectionString
        OTEL_SERVICE_NAME                     = $cloudRole
        ASPNETCORE_ENVIRONMENT                = 'Production'
    } | ConvertTo-Json | Set-Content -Path $settingsFile -Encoding utf8
    Invoke-Az @('webapp', 'config', 'appsettings', 'set', '--name', $webAppName, '--resource-group', $rg, '--settings', "@$settingsFile") | Out-Null
}
finally { Remove-Item $settingsFile -Force -ErrorAction SilentlyContinue }
Write-Host "  app settings applied" -ForegroundColor Green

Write-Step "GitHub deploy identity $deployIdentityName"
$uami = Invoke-Az @('identity', 'create', '--name', $deployIdentityName, '--resource-group', $rg, '--location', $Location) -Json
# Organisations can enforce immutable OIDC subjects (owner and repo ids). Ask GitHub which prefix its tokens use.
$claim = gh api "repos/$repo/actions/oidc/customization/sub" 2>$null | ConvertFrom-Json
$subjectPrefix = if ($claim -and $claim.sub_claim_prefix) { $claim.sub_claim_prefix } else { "repo:$repo" }
$subject = "${subjectPrefix}:ref:refs/heads/main"
$fic = Invoke-Az @('identity', 'federated-credential', 'show', '--identity-name', $deployIdentityName, '--resource-group', $rg, '--name', 'github-main') -Json -AllowFail
if (-not $fic -or $fic.subject -ne $subject) {
    $verb = if ($fic) { 'update' } else { 'create' }
    Invoke-Az @('identity', 'federated-credential', $verb, '--identity-name', $deployIdentityName, '--resource-group', $rg, '--name', 'github-main', '--issuer', 'https://token.actions.githubusercontent.com', '--subject', $subject, '--audiences', 'api://AzureADTokenExchange') | Out-Null
    Write-Host "  federated credential for $subject" -ForegroundColor Green
}
else { Write-Host "  federated credential exists ($subject)" -ForegroundColor DarkGray }

$webAppId = "/subscriptions/$subscriptionId/resourceGroups/$rg/providers/Microsoft.Web/sites/$webAppName"
$deployScope = if ($WideDeployScope) { "/subscriptions/$subscriptionId/resourceGroups/$rg" } else { $webAppId }
Set-RoleAssignment -PrincipalId $uami.principalId -Role 'Website Contributor' -Scope $deployScope

Write-Step 'Outputs'
$hostName = if ($webApp.PSObject.Properties['defaultHostName']) { $webApp.defaultHostName } else { "$webAppName.azurewebsites.net" }
$outputs = [ordered]@{
    app               = $app
    repo              = $repo
    subscriptionId    = $subscriptionId
    tenantId          = $tenantId
    location          = $Location
    resourceGroup     = $rg
    cloudRoleName     = $cloudRole
    webAppName        = $webAppName
    webAppId          = $webAppId
    webAppUrl         = "https://$hostName"
    workspaceName     = $workspaceName
    workspaceId       = $workspace.id
    workspaceGuid     = $workspace.customerId
    appInsightsName   = $insightsName
    appInsightsId     = $insights.id
    appInsightsAppId  = $insights.appId
    deployIdentity    = $deployIdentityName
    deployClientId    = $uami.clientId
    alertRuleName     = 'brewtime-error'
}
$outputs | ConvertTo-Json | Set-Content -Path (Join-Path $PSScriptRoot '.outputs.json') -Encoding utf8
Write-Host "  wrote infra/.outputs.json" -ForegroundColor Green

Write-Step 'Alert rule brewtime-error'
& (Join-Path $PSScriptRoot 'alert.ps1') -Name 'brewtime-error' | Out-Null

if (-not $SkipGitHub) {
    Write-Step 'GitHub label and variables'
    & gh label create 'sre-incident' --repo $repo --color 'D73A4A' --description 'Incident raised by Azure SRE Agent' --force | Out-Null
    Write-Host "  label sre-incident" -ForegroundColor Green

    $variables = [ordered]@{
        AZURE_CLIENT_ID       = $uami.clientId
        AZURE_TENANT_ID       = $tenantId
        AZURE_SUBSCRIPTION_ID = $subscriptionId
        AZURE_WEBAPP_NAME     = $webAppName
        AZURE_RESOURCE_GROUP  = $rg
    }
    foreach ($key in $variables.Keys) {
        & gh variable set $key --repo $repo --body $variables[$key] | Out-Null
        Write-Host "  variable $key" -ForegroundColor Green
    }
}

Write-Host "`nDone. Site: https://$hostName" -ForegroundColor Cyan
