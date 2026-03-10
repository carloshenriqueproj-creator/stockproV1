@echo off
REM Script para iniciar um servidor local do EstoquePro no Windows
REM Clique duplo para executar

setlocal enabledelayedexpansion

echo.
echo ╔═══════════════════════════════════════╗
echo ║   EstoquePro - Local Server Launcher  ║
echo ╚═══════════════════════════════════════╝
echo.
echo Sistema detectado: Windows
echo.

cd /d "%~dp0"
echo Diretório: %cd%
echo.

echo ======================================
echo Escolha um método de servidor:
echo ======================================
echo.
echo 1) Python HTTP Server (Recomendado)
echo 2) Node.js - http-server
echo 3) Node.js - live-server (auto-reload)
echo 4) Node.js - serve
echo.

set /p choice="Digite a opção (1-4): "

echo.

if "%choice%"=="1" (
    echo Iniciando Python HTTP Server...
    echo Acesse: http://localhost:8000
    echo.
    echo Pressione Ctrl+C para parar o servidor
    echo.
    python -m http.server 8000
    goto end
)

if "%choice%"=="2" (
    where http-server >nul 2>nul
    if errorlevel 1 (
        echo http-server não está instalado.
        echo Instalando globalmente...
        call npm install -g http-server
    )
    echo Iniciando http-server...
    echo Acesse: http://localhost:8080
    echo.
    echo Pressione Ctrl+C para parar o servidor
    echo.
    call http-server
    goto end
)

if "%choice%"=="3" (
    where live-server >nul 2>nul
    if errorlevel 1 (
        echo live-server não está instalado.
        echo Instalando globalmente...
        call npm install -g live-server
    )
    echo Iniciando live-server (com auto-reload)...
    echo.
    echo A página abrirá automaticamente no navegador
    echo Qualquer alteração em arquivo recarrega a página
    echo.
    echo Pressione Ctrl+C para parar o servidor
    echo.
    call live-server
    goto end
)

if "%choice%"=="4" (
    where serve >nul 2>nul
    if errorlevel 1 (
        echo serve não está instalado.
        echo Instalando globalmente...
        call npm install -g serve
    )
    echo Iniciando serve...
    echo Acesse: http://localhost:3000
    echo.
    echo Pressione Ctrl+C para parar o servidor
    echo.
    call serve -s .
    goto end
)

echo Opção inválida!

:end
echo.
pause
