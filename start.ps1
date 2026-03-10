$ErrorActionPreference = 'Stop'

Write-Host ""
Write-Host "===================================================="
Write-Host "         INICIANDO ESTOQUEPRO v2.0"
Write-Host "===================================================="
Write-Host ""

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "ERRO: Node.js nao esta instalado!" -ForegroundColor Red
  Write-Host "Baixe em: https://nodejs.org/"
  exit 1
}

Write-Host "Versoes detectadas:"
node --version
npm --version
Write-Host ""

if (-not (Test-Path "node_modules")) {
  Write-Host "Instalando dependencias (primeira vez)..."
  Write-Host ""
  npm install
  if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "ERRO ao instalar dependencias!" -ForegroundColor Red
    exit $LASTEXITCODE
  }
  Write-Host ""
}

Write-Host "Iniciando servidor de desenvolvimento..."
Write-Host ""
Write-Host "Abrira automaticamente em: http://localhost:3000"
Write-Host ""
Write-Host "Para parar: Pressione Ctrl+C"
Write-Host ""

npm run dev
exit $LASTEXITCODE
