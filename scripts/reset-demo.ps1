<#
.SYNOPSIS
Closes issues and pull requests from the last run, restores the baseline source,
recreates the alert rule, and verifies the deployment is live.

.DESCRIPTION
The default path restores src/ and tests/ from demo-baseline in a new commit.
-Hard requires typing RESET MAIN and force-updates main to the tag.
This script never submits a seasonal order.
#>
[CmdletBinding()]
param(
    [switch]$Hard
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\infra\lib.ps1')

$repoRoot = $script:RepoRoot
$o = Read-Outputs
Push-Location $repoRoot
try {
    $branch = (& git branch --show-current).Trim()
    if ($branch -ne 'main') { throw "Reset must run on main (current branch: '$branch')." }
    if ((& git status --porcelain).Trim()) { throw 'Working tree is not clean. Commit or stash local changes before resetting.' }
    if ((& git remote get-url origin).Trim() -notmatch 'github\.com[:/]') { throw 'origin must be a GitHub remote.' }

    & git fetch origin --tags
    if ($LASTEXITCODE -ne 0) { throw 'git fetch origin --tags failed.' }
    & git show-ref --verify --quiet refs/tags/demo-baseline
    if ($LASTEXITCODE -ne 0) { throw 'Tag demo-baseline is missing.' }

    $issues = @((& gh issue list --repo $o.repo --state open --label sre-incident --limit 1000 --json number,title,body) | ConvertFrom-Json)
    $pulls = @((& gh pr list --repo $o.repo --state open --limit 1000 --json number,title,body) | ConvertFrom-Json)
    foreach ($issue in $issues) {
        foreach ($pull in $pulls) {
            if ($pull.body -match "(?im)\b(?:fixes|closes|resolves)\s+#?$($issue.number)\b") {
                & gh pr close $pull.number --repo $o.repo --comment 'Closed during demo reset.'
                if ($LASTEXITCODE -ne 0) { throw "Could not close PR #$($pull.number)." }
            }
        }
        & gh issue close $issue.number --repo $o.repo --comment 'Closed during demo reset.'
        if ($LASTEXITCODE -ne 0) { throw "Could not close issue #$($issue.number)." }
    }

    if ($Hard) {
        $confirmation = Read-Host 'Type RESET MAIN to force main back to demo-baseline'
        if ($confirmation -cne 'RESET MAIN') { throw 'Hard reset not confirmed; stopping before changing main.' }
        & git reset --hard demo-baseline
        if ($LASTEXITCODE -ne 0) { throw 'git reset --hard demo-baseline failed.' }
        & git push --force-with-lease origin main
        if ($LASTEXITCODE -ne 0) { throw 'git push --force-with-lease origin main failed.' }
    }
    else {
        & git restore --source=demo-baseline --worktree -- src tests
        if ($LASTEXITCODE -ne 0) { throw 'Could not restore src/ and tests/ from demo-baseline.' }
        if ((& git status --porcelain).Trim()) {
            & git add -- src tests
            if ($LASTEXITCODE -ne 0) { throw 'git add src tests failed.' }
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

    & (Join-Path $PSScriptRoot '..\infra\alert.ps1') -Fresh

    $runId = $null
    for ($attempt = 1; $attempt -le 30; $attempt++) {
        $runs = @((& gh run list --repo $o.repo --workflow deploy.yml --branch main --limit 5 --json databaseId,headSha,status) | ConvertFrom-Json)
        $run = $runs | Where-Object headSha -eq $targetSha | Select-Object -First 1
        if ($run) {
            $runId = $run.databaseId
            break
        }
        Start-Sleep -Seconds 5
    }
    if (-not $runId) { throw "No deploy workflow run found for $targetSha." }

    & gh run watch $runId --repo $o.repo --exit-status
    if ($LASTEXITCODE -ne 0) { throw "Deploy workflow $runId did not succeed." }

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
    if ($live.sha -ne $targetSha) { throw "Live version $($live.sha) does not match expected $targetSha." }
    Write-Host "Baseline source deployed and verified: $($live.shortSha) at $($o.webAppUrl)" -ForegroundColor Green
}
finally {
    Pop-Location
}
