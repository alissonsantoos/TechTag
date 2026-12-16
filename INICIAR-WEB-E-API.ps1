$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path server/.env)) { throw 'Configure server/.env com o banco de testes e as chaves privadas antes de iniciar.' }
foreach ($port in 3333,5173) { if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Porta $port ocupada. Encerre o servidor anterior." } }
if (!(Test-Path web/.env)) { Set-Content web/.env 'VITE_API_URL=http://localhost:3333' }
Push-Location server
npm ci
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar backend' }
Pop-Location
Push-Location web
npm install
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar Web' }
Pop-Location
Start-Process powershell -WorkingDirectory (Join-Path $PSScriptRoot server) -ArgumentList '-NoExit','-Command','npm run dev'
Start-Process powershell -WorkingDirectory (Join-Path $PSScriptRoot web) -ArgumentList '-NoExit','-Command','npm run dev -- --port 5173 --strictPort'
