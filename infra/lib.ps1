Set-StrictMode -Version Latest

$script:RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$script:OutputsPath = Join-Path $PSScriptRoot '.outputs.json'

function Get-AppName {
    ((Split-Path $script:RepoRoot -Leaf).ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
}

function Invoke-Az {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory, Position = 0)][string[]]$AzArgs,
        [switch]$Json,
        [switch]$AllowFail
    )

    $errFile = [IO.Path]::GetTempFileName()
    try {
        $all = @($AzArgs) + @('--only-show-errors')
        if ($Json) { $all += @('-o', 'json') }
        $out = & az @all 2>$errFile
        $code = $LASTEXITCODE
        $err = (Get-Content $errFile -Raw -ErrorAction SilentlyContinue)
    }
    finally {
        Remove-Item $errFile -Force -ErrorAction SilentlyContinue
    }

    if ($code -ne 0) {
        if ($AllowFail) { return $null }
        throw "az $($AzArgs -join ' ') failed (exit $code): $err"
    }

    if ($Json) {
        $text = ($out -join "`n").Trim()
        if (-not $text) { return $null }
        return $text | ConvertFrom-Json
    }
    return ($out -join "`n").Trim()
}

function Invoke-Retry {
    param([scriptblock]$Action, [int]$Attempts = 8, [int]$DelaySeconds = 10, [string]$What = 'operation')

    for ($i = 1; $i -le $Attempts; $i++) {
        try { return & $Action }
        catch {
            if ($i -eq $Attempts) { throw }
            Write-Host "  $What not ready yet ($($_.Exception.Message.Split("`n")[0])). Retry $i of $($Attempts - 1) in ${DelaySeconds}s." -ForegroundColor DarkYellow
            Start-Sleep -Seconds $DelaySeconds
        }
    }
}

function Set-RoleAssignment {
    param(
        [Parameter(Mandatory)][string]$PrincipalId,
        [Parameter(Mandatory)][string]$Role,
        [Parameter(Mandatory)][string]$Scope,
        [string]$PrincipalType = 'ServicePrincipal'
    )

    $existing = Invoke-Az @('role', 'assignment', 'list', '--assignee', $PrincipalId, '--role', $Role, '--scope', $Scope, '--query', '[0].id') -AllowFail
    if ($existing) {
        Write-Host "  role '$Role' already assigned" -ForegroundColor DarkGray
        return
    }

    Invoke-Retry -What "role assignment '$Role'" -Action {
        Invoke-Az @('role', 'assignment', 'create', '--assignee-object-id', $PrincipalId, '--assignee-principal-type', $PrincipalType, '--role', $Role, '--scope', $Scope) | Out-Null
    }
    Write-Host "  role '$Role' assigned" -ForegroundColor Green
}

function Read-Outputs {
    if (-not (Test-Path $script:OutputsPath)) {
        throw "infra/.outputs.json not found. Run infra/setup.ps1 first."
    }
    Get-Content $script:OutputsPath -Raw | ConvertFrom-Json
}

function Write-Step([string]$Text) {
    Write-Host "`n== $Text" -ForegroundColor Cyan
}
