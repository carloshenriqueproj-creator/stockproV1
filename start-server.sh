#!/bin/bash
# Script para iniciar um servidor local do EstoquePro
# Funciona em Linux, macOS e Windows (Git Bash / WSL)

# Cores para output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔═══════════════════════════════════════╗${NC}"
echo -e "${BLUE}║   EstoquePro - Local Server Launcher  ║${NC}"
echo -e "${BLUE}╚═══════════════════════════════════════╝${NC}"
echo ""

# Detectar sistema operacional
if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
    OS="Windows"
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    OS="Linux"
elif [[ "$OSTYPE" == "darwin"* ]]; then
    OS="macOS"
else
    OS="Unknown"
fi

echo -e "${YELLOW}Sistema detectado: $OS${NC}"
echo ""

# Verificar diretório atual
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
echo "Diretório: $SCRIPT_DIR"
echo ""

# Menu de opções
echo "Escolha um método de servidor:"
echo "1) Python HTTP Server (Recomendado)"
echo "2) Node.js (http-server)"
echo "3) Node.js (live-server com auto-reload)"
echo "4) Node.js (serve)"
echo ""
read -p "Digite a opção (1-4): " choice

case $choice in
    1)
        echo ""
        echo -e "${GREEN}Iniciando Python HTTP Server...${NC}"
        echo "Acesse: http://localhost:8000"
        echo ""
        python -m http.server 8000
        ;;
    2)
        echo ""
        if ! command -v http-server &> /dev/null; then
            echo -e "${YELLOW}http-server não está instalado.${NC}"
            echo "Instalando globalmente..."
            npm install -g http-server
        fi
        echo -e "${GREEN}Iniciando http-server...${NC}"
        echo "Acesse: http://localhost:8080"
        echo ""
        http-server
        ;;
    3)
        echo ""
        if ! command -v live-server &> /dev/null; then
            echo -e "${YELLOW}live-server não está instalado.${NC}"
            echo "Instalando globalmente..."
            npm install -g live-server
        fi
        echo -e "${GREEN}Iniciando live-server (com auto-reload)...${NC}"
        echo ""
        live-server
        ;;
    4)
        echo ""
        if ! command -v serve &> /dev/null; then
            echo -e "${YELLOW}serve não está instalado.${NC}"
            echo "Instalando globalmente..."
            npm install -g serve
        fi
        echo -e "${GREEN}Iniciando serve...${NC}"
        echo "Acesse: http://localhost:3000"
        echo ""
        serve -s .
        ;;
    *)
        echo "Opção inválida!"
        exit 1
        ;;
esac
