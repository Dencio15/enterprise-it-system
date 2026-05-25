# Run from repo root: .\scripts\init-db.ps1
param(
    [string]$DbName = "enterprise_it",
    [string]$User   = "postgres"
)

$psql = "C:\Program Files\PostgreSQL\18\bin\psql.exe"

if (!(Test-Path $psql)) {
    Write-Error "psql not found at $psql. Update this script with your PostgreSQL path."
    exit 1
}

Write-Host "Creating database '$DbName'..."
& $psql -U $User -c "CREATE DATABASE $DbName;" postgres 2>$null

Write-Host "Running EF migrations..."
Set-Location "$PSScriptRoot\.."
dotnet ef database update `
    --project apps/api/src/Infrastructure/EnterpriseIT.Infrastructure.csproj `
    --startup-project apps/api/src/Api/EnterpriseIT.Api.csproj

Write-Host "Done. Start the API with: dotnet run --launch-profile http (from apps/api/src/Api)"
Write-Host "Dev admin user is seeded automatically on first startup: admin / Admin@123"
