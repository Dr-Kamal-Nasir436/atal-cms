# Starts Atal Clinic server (run from project root)
$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

if (Test-Path "docker-compose.yml") {
  docker compose up -d 2>$null | Out-Null
}

# Production start (requires: npm run build). Use 'npm run dev' for development.
npm run start
