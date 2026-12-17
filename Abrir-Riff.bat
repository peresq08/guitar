@echo off
title Riff - Entrenador de Guitarra
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Necesitas Node.js para iniciar Riff en modo escritorio.
  echo Descargalo desde https://nodejs.org/
  pause
  exit /b 1
)
echo Iniciando Riff en modo escritorio...
node server.mjs --open
if errorlevel 1 pause
