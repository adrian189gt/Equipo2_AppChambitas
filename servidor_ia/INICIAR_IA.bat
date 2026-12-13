@echo off
chcp 65001 >nul
title Chambitas IA
cd /d "%~dp0"

echo ============================================================
echo   CHAMBITAS - Servidor de IA
echo   (Ollama con Qwen + FastAPI/uvicorn + tunel de ngrok)
echo ============================================================
echo.
echo La primera vez instala lo que falte. Puede tardar varios minutos.
echo.

set FALTO=0
set "PATH=%PATH%;%LOCALAPPDATA%\Programs\Ollama"

REM ---------- 1. Ollama ----------
where ollama >nul 2>&1
if errorlevel 1 if not exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" (
  echo [..] Instalando Ollama...
  winget install -e --id Ollama.Ollama --accept-source-agreements --accept-package-agreements
  set FALTO=1
)

REM ---------- 2. Python ----------
where python >nul 2>&1
if errorlevel 1 (
  echo [..] Instalando Python...
  winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements
  set FALTO=1
)

REM ---------- 3. Tunel (ngrok) ----------
where ngrok >nul 2>&1
if errorlevel 1 (
  echo [..] Instalando el programa del tunel ^(ngrok^)...
  winget install -e --id Ngrok.Ngrok --accept-source-agreements --accept-package-agreements
  set FALTO=1
)

if "%FALTO%"=="1" (
  echo.
  echo ============================================================
  echo   Se instalaron programas nuevos.
  echo   CIERRA esta ventana y vuelve a dar DOBLE CLIC a INICIAR_IA.bat
  echo ============================================================
  pause
  exit /b
)
echo [OK] Ollama, Python y ngrok instalados.

REM ---------- 3b. Llave de ngrok (authtoken): solo la primera vez ----------
findstr /i "authtoken" "%LOCALAPPDATA%
grok
grok.yml" >nul 2>&1
if errorlevel 1 (
  echo.
  echo ============================================================
  echo   PRIMERA VEZ: falta tu llave de ngrok.
  echo   Entra a ngrok.com - menu "Your Authtoken" - copiala.
  echo   ES SECRETA: no se la pases a nadie.
  echo ============================================================
  set /p TOKEN=Pega aqui tu authtoken y da Enter: 
)
if defined TOKEN ngrok config add-authtoken %TOKEN%

REM ---------- 3c. Direccion fija (se guarda en dominio_ngrok.txt) ----------
if exist dominio_ngrok.txt set /p DOMINIO=<dominio_ngrok.txt
if not defined DOMINIO (
  echo.
  echo ============================================================
  echo   PRIMERA VEZ: falta tu direccion fija de ngrok.
  echo   Entra a ngrok.com - menu "Domains" - copia la direccion
  echo   ^(algo como palabra-palabra.ngrok-free.app^)
  echo ============================================================
  set /p DOMINIO=Pega aqui tu direccion fija y da Enter: 
)
if not defined DOMINIO (
  echo [X] No pegaste la direccion. Vuelve a dar doble clic.
  pause
  exit /b
)
REM Quitarle https:// y la diagonal del final, por si se pego completa
set "DOMINIO=%DOMINIO:https://=%"
set "DOMINIO=%DOMINIO:http://=%"
if "%DOMINIO:~-1%"=="/" set "DOMINIO=%DOMINIO:~0,-1%"
>dominio_ngrok.txt echo %DOMINIO%
echo [OK] Direccion fija: https://%DOMINIO%

REM ---------- 4. Prender Ollama si esta apagado ----------
curl -s -m 5 http://localhost:11434/api/tags >nul 2>&1
if errorlevel 1 (
  echo [..] Prendiendo Ollama...
  start "Ollama" /min ollama serve
  ping -n 9 127.0.0.1 >nul
)
curl -s -m 5 http://localhost:11434/api/tags >nul 2>&1
if errorlevel 1 (
  echo [X] Ollama no prende. Abrelo desde el menu Inicio y vuelve a dar doble clic aqui.
  pause
  exit /b
)
echo [OK] Ollama prendido.

REM ---------- 5. Modelo Qwen (solo la primera vez, unos 2 GB) ----------
ollama list | findstr /i "qwen3.5" >nul
if errorlevel 1 (
  echo [..] Bajando el modelo Qwen ^(unos 2 GB, solo la primera vez^)...
  ollama pull qwen3.5:2b
)
echo [OK] Modelo Qwen listo.

REM ---------- 6. Lo de Python ----------
echo [..] Revisando lo de Python...
python -m pip install -q --disable-pip-version-check -r requirements.txt
echo [OK] FastAPI y uvicorn listos.

REM ---------- 7. Servidor (en otra ventana: ahi se ven las preguntas que llegan) ----------
start "Servidor IA (uvicorn)" cmd /k python -m uvicorn main:app --host 0.0.0.0 --port 8000
ping -n 6 127.0.0.1 >nul
echo [OK] Servidor prendido: http://localhost:8000   Documentacion: http://localhost:8000/docs

REM ---------- 8. Calentar la IA para que la primera pregunta no tarde ----------
echo [..] Calentando la IA ^(carga el modelo en memoria^)...
curl -s -m 120 http://localhost:11434/api/generate -d "{\"model\":\"qwen3.5:2b\",\"prompt\":\"hola\",\"stream\":false,\"think\":false}" >nul 2>&1
echo [OK] IA lista.
echo.

REM ---------- 9. Tunel con direccion fija ----------
echo ============================================================
echo   LISTO. La IA ya funciona desde cualquier celular en:
echo        https://%DOMINIO%
echo   (Ya viene metida en la app: no hay que pegar nada.)
echo   NO CIERRES ESTA VENTANA mientras quieras que la IA funcione.
echo ============================================================
echo.
ngrok http 8000 --url=https://%DOMINIO%
pause
