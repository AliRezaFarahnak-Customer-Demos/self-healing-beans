<#
.SYNOPSIS
After explicit confirmation, removes both Azure resource groups, GitHub deploy variables,
and the hotfix-barista automation.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib.ps1')

$o = Read-Outputs
$sre = Get-Content (Join-Path $PSScriptRoot '..\ops\sre-agent\agent.json') -Raw | ConvertFrom-Json
$agentRg = $sre.identity.resourceGroup
$confirmationText = "DELETE $($o.resourceGroup) and $agentRg"

Write-Warning "The SRE Agent incurs charges while it exists. This removes the agent and demo resources."
$confirmation = Read-Host "Type '$confirmationText' to continue"
if ($confirmation -cne $confirmationText) {
    Write-Host 'Nothing was deleted.'
    return
}

$repo = $o.repo
$automationPath = "agents/repos/$repo/automations"
$automations = gh api -H 'X-GitHub-Api-Version: 2026-03-10' $automationPath | ConvertFrom-Json
$automation = $automations.automations | Where-Object name -eq 'hotfix-barista' | Select-Object -First 1
if ($automation) {
    gh api -X DELETE -H 'X-GitHub-Api-Version: 2026-03-10' "$automationPath/$($automation.id)"
    if ($LASTEXITCODE -ne 0) { throw 'Could not delete the hotfix-barista automation.' }
    Write-Host 'Deleted Copilot automation hotfix-barista.'
}
else {
    Write-Host 'Copilot automation hotfix-barista is already absent.'
}

$variables = @('AZURE_CLIENT_ID', 'AZURE_TENANT_ID', 'AZURE_SUBSCRIPTION_ID', 'AZURE_WEBAPP_NAME', 'AZURE_RESOURCE_GROUP')
$existingVariables = @((gh variable list --repo $repo --json name | ConvertFrom-Json).name)
foreach ($name in $variables | Where-Object { $_ -in $existingVariables }) {
    gh variable delete $name --repo $repo
    if ($LASTEXITCODE -ne 0) { throw "Could not delete GitHub variable $name." }
    Write-Host "Deleted GitHub variable $name."
}

foreach ($group in @($agentRg, $o.resourceGroup)) {
    $exists = Invoke-Az @('group', 'exists', '--name', $group)
    if ($exists -eq 'true') {
        Invoke-Az @('group', 'delete', '--name', $group, '--yes', '--no-wait') | Out-Null
        Write-Host "Deletion started for $group."
    }
    else {
        Write-Host "$group is already absent."
    }
}

Write-Host 'Teardown submitted. Azure resource-group deletion is asynchronous.'
