# Lance toute la stack du projet (Docker Desktop doit être démarré)
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Fichier .env créé depuis .env.example : renseigne MAPBOX_TOKEN puis relance." -ForegroundColor Yellow
    exit 1
}

docker compose up -d --build
if ($?) {
    Write-Host ""
    Write-Host "Portail   : http://localhost:8080  (operateur / terrain1 / chef)" -ForegroundColor Green
    Write-Host "App QG    : http://localhost:8083" -ForegroundColor Green
    Write-Host "Terrain   : http://localhost:8082" -ForegroundColor Green
    Write-Host "Keycloak  : http://localhost:8081  (~30 s au premier démarrage)" -ForegroundColor Green
    Write-Host "Portainer : https://localhost:9443" -ForegroundColor Green
}
