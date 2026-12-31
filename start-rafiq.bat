
@echo off
setlocal EnableExtensions
chcp 65001 >nul
title Rafiq Launcher
color 0E

set "ROOT=%~dp0"
set "BACKEND_DIR=%ROOT%backend"
set "FRONTEND_DIR=%ROOT%frontend"
set "AI_DIR=%ROOT%ai-service"
set "JAR=%BACKEND_DIR%\target\shelter-1.0-SNAPSHOT.jar"
set "RAFIQ_BAT=%~f0"
set "LOG_DIR=%ROOT%logs"
set "PID_DIR=%LOG_DIR%\rafiq-pids"

set "BACKEND_LOG=%LOG_DIR%\backend-output.log"
set "BACKEND_ERR=%LOG_DIR%\backend-error.log"
set "FRONTEND_LOG=%LOG_DIR%\frontend-output.log"
set "FRONTEND_ERR=%LOG_DIR%\frontend-error.log"
set "AI_LOG=%LOG_DIR%\ai-output.log"
set "AI_ERR=%LOG_DIR%\ai-error.log"

echo.
echo =====================================
echo            R A F I Q
echo =====================================
echo.

rem ---- Build latest backend artifact ------------------------------------
echo Building Rafiq backend from current source...

pushd "%BACKEND_DIR%" >nul
call mvn -q -DskipTests clean package
set "BACKEND_BUILD_EXIT=%ERRORLEVEL%"
popd >nul

if not "%BACKEND_BUILD_EXIT%"=="0" (
    echo [ERROR] Backend build failed. Startup aborted; the old JAR was not launched.
    echo.
    echo         Check the Maven output above, then retry from the repository root:
    echo         cd backend
    echo         mvn package
    echo.
    pause
    exit /b 1
)

rem ---- Preflight checks -------------------------------------------------
if not exist "%JAR%" (
    echo [ERROR] Backend JAR was not produced by the build:
    echo         %JAR%
    echo.
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\package.json" (
    echo [ERROR] Frontend package.json was not found.
    echo.
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\node_modules" (
    echo [WARN] frontend\node_modules is missing.
    echo        Run npm install inside frontend first.
    echo.
    pause
    exit /b 1
)

if not exist "%AI_DIR%\app\main.py" (
    echo [ERROR] Python AI service was not found.
    echo.
    pause
    exit /b 1
)

if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"
if not exist "%PID_DIR%" mkdir "%PID_DIR%"

rem ---- Python interpreter detection ------------------------------------
echo Checking Python installation...

set "PYTHON_EXE="
set "PYTHON_ARGS="

rem Prefer a project-specific virtual environment.
if exist "%AI_DIR%\.venv\Scripts\python.exe" (
    "%AI_DIR%\.venv\Scripts\python.exe" -c "import fastapi, uvicorn" >nul 2>&1
    if not errorlevel 1 (
        set "PYTHON_EXE=%AI_DIR%\.venv\Scripts\python.exe"
    )
)

rem Try Python available in PATH.
if not defined PYTHON_EXE (
    python -c "import fastapi, uvicorn" >nul 2>&1
    if not errorlevel 1 (
        set "PYTHON_EXE=python"
    )
)

rem Fall back to Windows Python launcher.
if not defined PYTHON_EXE (
    py -3 -c "import fastapi, uvicorn" >nul 2>&1
    if not errorlevel 1 (
        set "PYTHON_EXE=py"
        set "PYTHON_ARGS=-3"
    )
)

if not defined PYTHON_EXE (
    echo [ERROR] No suitable Python installation was found.
    echo         Python 3 with FastAPI and Uvicorn is required.
    echo.
    echo         Install dependencies using:
    echo         cd ai-service
    echo         python -m pip install -r requirements.txt
    echo.
    pause
    exit /b 1
)

echo [OK] Python interpreter found.
echo.

rem ---- Shared internal assertion secret -------------------------------
rem The Java backend and Python AI service must use the exact same secret.
rem A fresh value is generated for this launch when the operator has not
rem supplied one. The value is inherited by both child processes and is
rem never written to disk or printed.
if not defined RAFIQ_INTERNAL_JWT_SECRET (
    for /f "usebackq delims=" %%S in (`powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=New-Object byte[] 32; $r=[Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); [Convert]::ToBase64String($b).TrimEnd('=').Replace('+','-').Replace('/','_')"`) do set "RAFIQ_INTERNAL_JWT_SECRET=%%S"
)

if not defined RAFIQ_INTERNAL_JWT_SECRET (
    echo [ERROR] Could not configure the shared internal AI service secret.
    echo         Set RAFIQ_INTERNAL_JWT_SECRET in the environment and retry.
    echo.
    pause
    exit /b 1
)

echo [OK] Shared internal AI service secret is configured.
echo.

rem ---- Retrieval signing secret ------------------------------------------
rem Python -> Java retrieval tokens use their own secret, separate from the
rem Java <-> Python assertion secret. Python only transports the token, so only
rem Java needs this value. A fresh value is generated per launch when the
rem operator has not supplied one and is never written to disk or printed.
if not defined RAFIQ_RETRIEVAL_JWT_SECRET (
    for /f "usebackq delims=" %%S in (`powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=New-Object byte[] 32; $r=[Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); [Convert]::ToBase64String($b).TrimEnd('=').Replace('+','-').Replace('/','_')"`) do set "RAFIQ_RETRIEVAL_JWT_SECRET=%%S"
)

if not defined RAFIQ_RETRIEVAL_JWT_SECRET (
    echo [ERROR] Could not configure the retrieval signing secret.
    echo         Set RAFIQ_RETRIEVAL_JWT_SECRET in the environment and retry.
    echo.
    pause
    exit /b 1
)

if not defined JAVA_INTERNAL_URL set "JAVA_INTERNAL_URL=http://127.0.0.1:8081"

echo [OK] Retrieval signing secret and internal URL are configured.
echo.

rem ---- MySQL preflight --------------------------------------------------
echo Checking MySQL...

rem A listening TCP port is not enough: MariaDB can bind 3306 before it is
rem ready and never send the initial handshake. Check the actual protocol.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$client = New-Object System.Net.Sockets.TcpClient; try { $client.Connect('127.0.0.1', 3306); $stream = $client.GetStream(); $stream.ReadTimeout = 5000; $buffer = New-Object byte[] 1; $read = $stream.Read($buffer, 0, 1); if ($read -gt 0) { exit 0 } else { exit 1 } } catch { exit 1 } finally { $client.Close() }"

if errorlevel 1 (
    echo [ERROR] MySQL is not responding on localhost:3306.
    echo         Start MySQL in XAMPP and wait until it is fully ready.
    echo.
    pause
    exit /b 1
)

echo [OK] MySQL is responding.
echo.

rem ---- Ollama startup ---------------------------------------------------
echo Checking Ollama...

powershell -NoProfile -ExecutionPolicy Bypass -Command "if (Test-NetConnection -ComputerName '127.0.0.1' -Port 11434 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"

if errorlevel 1 (
    where.exe ollama >nul 2>&1

    if errorlevel 1 (
        echo [ERROR] Ollama is not installed or not available in PATH.
        echo         Install Ollama before launching Rafiq.
        echo.
        pause
        exit /b 1
    )

    echo Ollama is not running. Starting Ollama...

    powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Start-Process -FilePath 'ollama' -ArgumentList 'serve' -WindowStyle Hidden -PassThru; Add-Content -LiteralPath (Join-Path $env:PID_DIR 'ollama.pid') -Value $p.Id; Write-Output ('Ollama process started: ' + $p.Id)"

    if errorlevel 1 (
        echo [ERROR] Could not start Ollama.
        pause
        exit /b 1
    )
)

echo Waiting for Ollama on localhost:11434...

call :wait_port 11434 30

if errorlevel 1 (
    echo [ERROR] Ollama did not become ready.
    pause
    exit /b 1
)

echo [OK] Ollama is running.
echo.

rem ---- Start Python AI service invisibly -------------------------------
echo Starting Rafiq AI service...

powershell -NoProfile -ExecutionPolicy Bypass -Command "$argsList=@(); if ($env:PYTHON_ARGS) { $argsList += $env:PYTHON_ARGS }; $argsList += '-m'; $argsList += 'uvicorn'; $argsList += 'app.main:app'; $argsList += '--host'; $argsList += '127.0.0.1'; $argsList += '--port'; $argsList += '8000'; $p=Start-Process -FilePath $env:PYTHON_EXE -ArgumentList ($argsList -join ' ') -WorkingDirectory $env:AI_DIR -WindowStyle Hidden -RedirectStandardOutput $env:AI_LOG -RedirectStandardError $env:AI_ERR -PassThru; Add-Content -LiteralPath (Join-Path $env:PID_DIR 'ai.pid') -Value $p.Id; Write-Output ('AI service process started: ' + $p.Id)"

if errorlevel 1 (
    echo [ERROR] Could not start the Python AI service.
    pause
    exit /b 1
)

rem ---- Start backend invisibly -----------------------------------------
echo Starting Rafiq backend...

powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Start-Process -FilePath $env:ComSpec -ArgumentList '/c java -jar target\shelter-1.0-SNAPSHOT.jar' -WorkingDirectory $env:BACKEND_DIR -WindowStyle Hidden -RedirectStandardOutput $env:BACKEND_LOG -RedirectStandardError $env:BACKEND_ERR -PassThru; Add-Content -LiteralPath (Join-Path $env:PID_DIR 'backend.pid') -Value $p.Id; Write-Output ('Backend process started: ' + $p.Id)"

if errorlevel 1 (
    echo [ERROR] Could not start the backend process.
    pause
    exit /b 1
)

rem ---- Start frontend invisibly ----------------------------------------
echo Starting Rafiq frontend...

powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Start-Process -FilePath $env:ComSpec -ArgumentList '/c npm run dev' -WorkingDirectory $env:FRONTEND_DIR -WindowStyle Hidden -RedirectStandardOutput $env:FRONTEND_LOG -RedirectStandardError $env:FRONTEND_ERR -PassThru; Add-Content -LiteralPath (Join-Path $env:PID_DIR 'frontend.pid') -Value $p.Id; Write-Output ('Frontend process started: ' + $p.Id)"

if errorlevel 1 (
    echo [ERROR] Could not start the frontend process.
    pause
    exit /b 1
)

rem ---- Ollama readiness check ------------------------------------------
echo.
echo Waiting for Ollama...

call :wait_port 11434 30

if errorlevel 1 (
    set "OLLAMA_OK=0"
    echo [ERROR] Ollama is not responding.
) else (
    set "OLLAMA_OK=1"
    echo [OK] Ollama is responding.
)

rem ---- AI service readiness check --------------------------------------
echo.
echo Waiting for AI service on localhost:8000...

call :wait_port 8000 45

if errorlevel 1 (
    set "AI_OK=0"
    echo [ERROR] Python AI service did not become ready.
    echo         See logs\ai-output.log
    echo         See logs\ai-error.log
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r=Invoke-RestMethod -Uri 'http://127.0.0.1:8000/health' -TimeoutSec 5; if ($r.status -eq 'ok' -and $r.ollama -eq 'up' -and $r.model -eq 'rafiq') { exit 0 } else { exit 1 } } catch { exit 1 }"

    if errorlevel 1 (
        set "AI_OK=0"
        echo [ERROR] AI service is running, but Ollama or the configured model is unavailable.
    ) else (
        set "AI_OK=1"
        echo [OK] AI service, Ollama and configured model are ready.
    )
)

rem ---- Backend readiness check -----------------------------------------
echo.
echo Waiting for backend on localhost:8081...

call :wait_port 8081 30

if errorlevel 1 (
    set "BACKEND_OK=0"
    echo [ERROR] Backend did not become ready.
    echo         See logs\backend-output.log
    echo         See logs\backend-error.log
) else (
    set "BACKEND_OK=1"
    echo [OK] Backend is ready.
)

rem ---- Frontend readiness check ----------------------------------------
echo.
echo Waiting for frontend on localhost:5173...

call :wait_port 5173 30

if errorlevel 1 (
    set "FRONTEND_OK=0"
    echo [ERROR] Frontend did not become ready.
    echo         See logs\frontend-output.log
    echo         See logs\frontend-error.log
) else (
    set "FRONTEND_OK=1"
    echo [OK] Frontend is ready.
)

rem ---- Determine final status ------------------------------------------
set "READY=0"

if "%OLLAMA_OK%"=="1" if "%AI_OK%"=="1" if "%BACKEND_OK%"=="1" if "%FRONTEND_OK%"=="1" set "READY=1"

if "%READY%"=="1" (
    echo.
    echo [OK] Rafiq is running.
    echo      Open http://localhost:5173 manually.
) else (
    echo.
    echo [WARN] Rafiq is not fully ready.
)

rem ---- Display artwork --------------------------------------------------
call :show_art

if not "%READY%"=="1" goto :not_ready

echo.
echo   =====================================
echo          [OK] MySQL    : localhost:3306
echo          [OK] Ollama   : localhost:11434
echo          [OK] AI       : localhost:8000
echo          [OK] Backend  : localhost:8081
echo          [OK] Frontend : localhost:5173
echo   =====================================
echo.
echo       RAFIQ ^| قيفر — READY FOR USE!
echo.
echo       =====================================
echo                  VISIT RAFIQ
echo           http://localhost:5173
echo       =====================================
echo.
echo   Logs are saved in the logs folder.
echo.
pause
exit /b 0

:not_ready
echo.
echo   =====================================
echo          [!] RAFIQ IS NOT READY
echo   =====================================
echo.
echo   Check the logs folder for details:
echo   backend-output.log / backend-error.log
echo   frontend-output.log / frontend-error.log
echo   ai-output.log / ai-error.log
echo.
pause
exit /b 1

:wait_port
powershell -NoProfile -ExecutionPolicy Bypass -Command "$port=%1; $deadline=(Get-Date).AddSeconds(%2); while ((Get-Date) -lt $deadline) { if (Test-NetConnection -ComputerName 'localhost' -Port $port -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 }; Start-Sleep -Milliseconds 500 }; exit 1"
exit /b %errorlevel%

:show_art
powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=Get-Content -LiteralPath $env:RAFIQ_BAT -Raw -Encoding UTF8; $art=[regex]::Match($c,'(?s)::ART_START\r?\n(.*?)\r?\n::ART_END').Groups[1].Value; [Console]::OutputEncoding=[Text.Encoding]::UTF8; Write-Output $art"
exit /b 0

::ART_START
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣀⡀⣀⢀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⢀⣤⣄⣀⠀⡀⢀⣴⣾⠿⠿⠛⠛⠛⠛⠳⢶⣄⡀⠀⠀⠀⢀⠀⠀⠀
⢀⣾⠛⠙⠻⠶⠷⠞⠛⠉⠀⠀⠀⠀⠀⠀⠀⠈⠙⠳⣤⠴⠶⠺⣦⠀⠀
⢸⡏⠀⢀⡀⢀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⡀⣤⡀⠈⠃⠀
⠻⠀⣠⡿⣧⡞⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢻⡾⢷⣦⡀⡗
⢟⣴⠋⢠⣾⠁⠀⠀⠀⣀⣀⡀⠀⠀⠀⠀⠀⣠⣀⡀⠀⢸⠇⠀⠈⠙⠛
⠈⠉⠀⠈⡿⠀⠀⠀⣴⠿⠛⠁⠀⢀⣀⣀⠀⠉⠻⣷⡄⣸⠀⠀⠀⠀⠀
⠀⣠⡴⠾⣿⡀⢠⡄⠀⠀⠀⠀⢸⣿⣿⣿⡿⠀⠀⠀⢾⡿⠶⠶⢤⡄⠀
⠼⠻⡄⣦⡈⠳⣾⡅⠀⠀⠀⠀⠀⠈⣹⡏⠀⠀⠀⠀⢨⡇⠀⣰⡄⠹⠀
⠀⠀⠻⠿⠟⠛⠋⠻⣦⣄⣀⣠⣠⣴⠟⢷⣤⣀⣠⡤⠿⠵⠶⠟⠷⠞⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠉⠉⠛⠋⠛⠿⠒⠚⠛⠛⠉⠁⠀⠀⠀⠀⠀⠀⠀
::ART_END
