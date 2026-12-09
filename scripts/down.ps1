# Arrête la stack (les volumes, dont les données Portainer, sont conservés)
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
docker compose down
