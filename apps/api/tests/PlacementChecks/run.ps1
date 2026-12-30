param([switch]$Sessions, [string]$AgentExe, [string]$PgBin = "$HOME/pgsql-18/bin", [string]$Dotnet = "$HOME/dotnet-10/dotnet.exe")
$ErrorActionPreference = 'Stop'
$root = Join-Path ([IO.Path]::GetTempPath()) ("placement-check-" + [Guid]::NewGuid().ToString("N"))
$data = Join-Path $root 'data'
$port = Get-Random -Minimum 49152 -Maximum 65535
$pw = Join-Path $root 'password'
$running = $false
$original = $env:PLACEMENT_TEST_PASSWORD
New-Item -ItemType Directory -Path $root | Out-Null
try {
    & $Dotnet build "$PSScriptRoot/PlacementChecks.csproj" --artifacts-path "$root/build" -p:RestoreSources="$HOME/.nuget/packages" -p:NuGetAudit=false
    if ($LASTEXITCODE) { throw 'Build failed. Restore API dependencies first.' }
    if ($Sessions -or $AgentExe) {
        & $Dotnet build "$PSScriptRoot/../../src/Api" --artifacts-path "$root/build" -p:RestoreSources="$HOME/.nuget/packages" -p:NuGetAudit=false
        if ($LASTEXITCODE) { throw 'API build failed' }
    }
    $env:PLACEMENT_TEST_PASSWORD = [Guid]::NewGuid().ToString("N")
    Set-Content -LiteralPath $pw -Value $env:PLACEMENT_TEST_PASSWORD -Encoding ascii
    & "$PgBin/initdb.exe" -D $data -U placement_test -A scram-sha-256 --pwfile=$pw --locale=C -E UTF8
    if ($LASTEXITCODE) { throw 'Temporary database initialization failed' }
    & "$PgBin/pg_ctl.exe" -D $data -o "-h 127.0.0.1 -p $port" -l "$root/log" -w start
    if ($LASTEXITCODE) { throw 'Temporary database unavailable' }
    $running = $true
    & $Dotnet "$root/build/bin/PlacementChecks/debug/PlacementChecks.dll" $port
    if ($LASTEXITCODE) { throw 'Placement checks failed' }
    if ($Sessions -or $AgentExe) {
        & node "$PSScriptRoot/session-checks.mjs" $Dotnet "$root/build/bin/EnterpriseIT.Api/debug" $port "$PgBin/psql.exe" $AgentExe
        if ($LASTEXITCODE) { throw 'Session checks failed' }
    }
} finally {
    $env:PLACEMENT_TEST_PASSWORD = $original
    if ($running) {
        & "$PgBin/pg_ctl.exe" -D $data -m fast -w stop
        if ($LASTEXITCODE) { throw "Check temporary cluster at $root" }
    }
    $resolved = (Resolve-Path -LiteralPath $root).Path
    if ($resolved -eq $root -and (Split-Path $resolved -Leaf) -match '^placement-check-[a-f0-9]{32}$' -and !(Test-Path -LiteralPath "$data/postmaster.pid")) {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
