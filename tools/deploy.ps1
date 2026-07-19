[CmdletBinding()]
param(
    [switch]$BuildOnly,
    [switch]$NoCache
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$tempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath()).TrimEnd('\')
$tempDockerHome = Join-Path $tempRoot ("agentic-workstation-docker-{0}" -f [guid]::NewGuid().ToString('N'))
$resolvedDockerHome = [System.IO.Path]::GetFullPath($tempDockerHome)
$expectedPrefix = "$tempRoot\agentic-workstation-docker-"

if (-not $resolvedDockerHome.StartsWith($expectedPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to use Docker client directory outside the system temp root: $resolvedDockerHome"
}

$previousEnvironment = @{
    USERPROFILE  = [System.Environment]::GetEnvironmentVariable('USERPROFILE', 'Process')
    HOME         = [System.Environment]::GetEnvironmentVariable('HOME', 'Process')
    DOCKER_CONFIG = [System.Environment]::GetEnvironmentVariable('DOCKER_CONFIG', 'Process')
}

$locationPushed = $false

try {
    [System.IO.Directory]::CreateDirectory($resolvedDockerHome) | Out-Null
    $utf8WithoutBom = [System.Text.UTF8Encoding]::new($false)
    [System.IO.File]::WriteAllText(
        (Join-Path $resolvedDockerHome 'config.json'),
        "{}$([System.Environment]::NewLine)",
        $utf8WithoutBom
    )

    $env:USERPROFILE = $resolvedDockerHome
    $env:HOME = $resolvedDockerHome
    $env:DOCKER_CONFIG = $resolvedDockerHome

    Push-Location $repoRoot
    $locationPushed = $true

    & docker compose config --quiet
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose configuration validation failed with exit code $LASTEXITCODE."
    }

    $buildArguments = @('compose', 'build')
    if ($NoCache) {
        $buildArguments += '--no-cache'
    }
    $buildArguments += 'agent-workstation'

    & docker @buildArguments
    if ($LASTEXITCODE -ne 0) {
        throw "Docker image build failed with exit code $LASTEXITCODE."
    }
}
finally {
    if ($locationPushed) {
        Pop-Location
    }

    foreach ($entry in $previousEnvironment.GetEnumerator()) {
        [System.Environment]::SetEnvironmentVariable($entry.Key, $entry.Value, 'Process')
    }

    if (
        (Test-Path -LiteralPath $resolvedDockerHome) -and
        $resolvedDockerHome.StartsWith($expectedPrefix, [System.StringComparison]::OrdinalIgnoreCase)
    ) {
        Remove-Item -LiteralPath $resolvedDockerHome -Recurse -Force -ErrorAction SilentlyContinue
    }
}

if ($BuildOnly) {
    Write-Host 'Built agent-workstation; deployment skipped because -BuildOnly was set.'
    return
}

Push-Location $repoRoot
try {
    & docker compose up -d --no-deps --force-recreate --no-build agent-workstation
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose deployment failed with exit code $LASTEXITCODE."
    }
}
finally {
    Pop-Location
}

Write-Host 'Deployed agent-workstation at http://127.0.0.1:3000.'
