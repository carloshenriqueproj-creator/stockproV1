#!/bin/bash
# Script para iniciar o EstoquePro em desenvolvimento rápido

cd "$(dirname "$0")"

echo ""
echo "╔════════════════════════════════════════════════════╗"
echo "║         🚀 Iniciando EstoquePro v2.0               ║"
echo "╚════════════════════════════════════════════════════╝"
echo ""

# Verificar se Node.js está instalado
if ! command -v node &> /dev/null; then
    echo "❌ Node.js não está instalado!"
    echo "Baixe em: https://nodejs.org/"
    exit 1
fi

echo "✓ Node.js detectado: $(node --version)"
echo "✓ npm detectado: $(npm --version)"
echo ""

# Verificar se node_modules existe
if [ ! -d "node_modules" ]; then
    echo "📦 Instalando dependências (primeira vez)..."
    echo ""
    npm install
    echo ""
fi

echo "🎯 Iniciando servidor de desenvolvimento..."
echo "📱 Abrirá automaticamente em: http://localhost:3000"
echo ""
echo "Para parar: Pressione Ctrl+C"
echo ""

# Iniciar desenvolvimento
npm run dev
