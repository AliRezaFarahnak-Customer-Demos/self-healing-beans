<#
.SYNOPSIS
Closes issues and pull requests from the last run, restores the baseline source,
recreates the alert rule, and verifies the deployment is live.

.DESCRIPTION
The default path restores src/ and tests/ from demo-baseline in a new commit.
-Preview reports the targets and source differences without changing anything.
-Hard requires typing RESET MAIN and force-updates main to the tag.
This script never submits a seasonal order.
#>
[CmdletBinding()]
param(
    [switch]$Hard,
    [switch]$Preview
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\infra\lib.ps1')

$repoRoot = $script:RepoRoot
$o = Read-Outputs
Push-Location $repoRoot
try {
    $branch = (& git branch --show-current).Trim()
    if ($branch -ne 'main') { throw "Reset must run on main (current branch: '$branch')." }
    $changes = @(git status --porcelain --untracked-files=all)
    if ($LASTEXITCODE -ne 0 -or $changes.Count) { throw 'A clean working tree is required. Resolve local changes before resetting.' }
    $origin = (& git remote get-url origin).Trim()
    $repoPattern = [regex]::Escape($o.repo)
    if ($origin -notmatch "^(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)$repoPattern(?:\.git)?$") {
        throw "origin does not match the configured demo repository '$($o.repo)'."
    }
    $visibility = & gh repo view $o.repo --json visibility --jq .visibility
    if ($LASTEXITCODE -ne 0 -or $visibility -ne 'PRIVATE') { throw 'The demo repository must be private and accessible.' }
    $subscription = Invoke-Az @('account', 'show', '--query', 'id', '-o', 'tsv')
    if ($subscription -ne $o.subscriptionId) { throw 'Azure CLI is not on the configured demo subscription.' }

    $head = (& git rev-parse HEAD).Trim()
    $tag = & git rev-parse --verify refs/tags/demo-baseline
    if ($LASTEXITCODE -ne 0) { throw 'Local demo-baseline tag missing; fetch the repository tags first.' }
    $refs = @(git ls-remote origin refs/heads/main refs/tags/demo-baseline)
    if ($LASTEXITCODE -ne 0 -or "$head`trefs/heads/main" -notin $refs -or "$tag`trefs/tags/demo-baseline" -notin $refs) {
        throw 'Local main and demo-baseline must match origin before resetting.'
    }

    $issueJson = & gh issue list --repo $o.repo --state open --label sre-incident --limit 1000 --json number,url
    if ($LASTEXITCODE -ne 0) { throw 'Could not list demo issues.' }
    $issues = @($issueJson | ConvertFrom-Json)
    $issueUrls = @($issues | ForEach-Object { $_.url })
    $prJson = & gh pr list --repo $o.repo --state open --limit 1000 --json number,closingIssuesReferences
    if ($LASTEXITCODE -ne 0) { throw 'Could not list demo pull requests.' }
    $pulls = @($prJson | ConvertFrom-Json | Where-Object {
        $_.closingIssuesReferences | Where-Object { $_.url -in $issueUrls }
    })
    Write-Host "Target: $($o.repo) main ($head), $($o.webAppName) in $($o.resourceGroup)"
    Write-Host "Close issues: $(@($issues | ForEach-Object { $_.number }) -join ', '); linked PRs: $(@($pulls | ForEach-Object { $_.number }) -join ', ')"
    & git --no-pager diff --name-status --no-renames HEAD demo-baseline -- src tests
    if ($LASTEXITCODE -ne 0) { throw 'Cannot compare source with demo-baseline.' }
    if ($Preview) {
        Write-Host 'Preview only: no changes. A reset also rotates the alert, clears in-memory orders and turns winter off.'
        return
    }
    if ($Hard) {
        if ((Read-Host 'Type RESET MAIN to force main back to demo-baseline') -cne 'RESET MAIN') {
            throw 'Hard reset not confirmed; nothing changed.'
        }
    }

    foreach ($pull in $pulls) {
        & gh pr close $pull.number --repo $o.repo --comment 'Closed during demo reset.'
        if ($LASTEXITCODE -ne 0) { throw "Could not close PR #$($pull.number)." }
    }
    foreach ($issue in $issues) {
        & gh issue close $issue.number --repo $o.repo --comment 'Closed during demo reset.'
        if ($LASTEXITCODE -ne 0) { throw "Could not close issue #$($issue.number)." }
    }

    if ($Hard) {
        & git reset --hard demo-baseline
        if ($LASTEXITCODE -ne 0) { throw 'git reset --hard demo-baseline failed.' }
        & git push "--force-with-lease=refs/heads/main:$head" origin main
        if ($LASTEXITCODE -ne 0) { throw 'git push --force-with-lease origin main failed.' }
    }
    else {
        & git restore --source=demo-baseline --staged --worktree -- src tests
        if ($LASTEXITCODE -ne 0) { throw 'Could not restore src/ and tests/ from demo-baseline.' }
        & git diff --cached --quiet -- src tests
        if ($LASTEXITCODE -gt 1) { throw 'Could not compare the restored source.' }
        if ($LASTEXITCODE -eq 1) {
            & git commit -m 'chore(demo): restore demo baseline'
            if ($LASTEXITCODE -ne 0) { throw 'Could not commit the demo baseline restore.' }
            & git push origin main
            if ($LASTEXITCODE -ne 0) { throw 'git push origin main failed.' }
        }
        else {
            Write-Host 'src/ and tests/ already match demo-baseline.'
        }
    }

    $targetSha = (& git rev-parse HEAD).Trim()
    Write-Host "Restored source at $($targetSha.Substring(0, 7))."

    if ($targetSha -eq $head) {
        # No new deployment recycled the in-memory campaign and order store.
        Invoke-Az @('webapp', 'restart', '--ids', $o.webAppId) | Out-Null
    }
    else {
        $runId = $null
        for ($attempt = 1; $attempt -le 30; $attempt++) {
            $runId = & gh run list --repo $o.repo --workflow deploy.yml --branch main --commit $targetSha --limit 1 --json databaseId --jq '.[0].databaseId // empty'
            if ($LASTEXITCODE -ne 0) { throw 'Could not look up the deployment.' }
            if ($runId) { break }
            Start-Sleep -Seconds 5
        }
        if (-not $runId) { throw "No deploy workflow run found for $targetSha." }
        & gh run watch $runId --repo $o.repo --exit-status
        if ($LASTEXITCODE -ne 0) { throw "Deploy workflow $runId did not succeed." }
    }

    $live = $null
    for ($attempt = 1; $attempt -le 60; $attempt++) {
        try {
            $live = Invoke-RestMethod -Uri "$($o.webAppUrl.TrimEnd('/'))/api/version" -TimeoutSec 15
            if ($live.sha -eq $targetSha) { break }
        }
        catch {
            if ($attempt -eq 60) { throw "Could not verify the live app version: $($_.Exception.Message)" }
        }
        Start-Sleep -Seconds 10
    }
    if (-not $live -or $live.sha -ne $targetSha) { throw "Live version does not match expected $targetSha." }
    & (Join-Path $PSScriptRoot 'warmup.ps1')
    & (Join-Path $PSScriptRoot '..\infra\alert.ps1') -Fresh
    Write-Host "Baseline source deployed and verified: $($live.shortSha) at $($o.webAppUrl)" -ForegroundColor Green
}
finally {
    Pop-Location
}
