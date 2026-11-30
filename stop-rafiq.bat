
@echo off
setlocal EnableExtensions
title Rafiq - Shutdown
color 0C

set "ROOT=%~dp0"
set "LOG_DIR=%ROOT%logs"
set "PID_DIR=%LOG_DIR%\rafiq-pids"

echo.
echo ==========================================
echo              RAFIQ SHUTDOWN
echo ==========================================
echo.

echo [1/5] Stopping React frontend...
call :StopTrackedService "React frontend" "npm run dev" "%PID_DIR%\frontend.pid"

echo.
echo [2/5] Stopping Java backend...
call :StopTrackedService "Java backend" "java -jar target\shelter-1.0-SNAPSHOT.jar" "%PID_DIR%\backend.pid"

echo.
echo [3/5] Stopping Python AI service...
call :StopTrackedService "Python AI service" "uvicorn app.main:app" "%PID_DIR%\ai.pid"

echo.
echo [4/5] Stopping Ollama started by Rafiq...
call :StopTrackedService "Ollama" "ollama" "%PID_DIR%\ollama.pid" "was not started by Rafiq or was already inactive."

echo.
echo [5/5] MariaDB/MySQL...
echo [SKIP] MariaDB/MySQL is managed by XAMPP and was left untouched.

echo.
echo ==========================================
echo             RAFIQ IS STOPPED
echo ==========================================
echo.
echo Preparing the final goodbye...
timeout /t 2 /nobreak >nul

cls
echo.
echo        ,^_-._           __
echo         \  `-..____,.'  `.
echo          :`.         /    \`.
echo          :  )       :      : \
echo           ;'        '   ;  ^|  :
echo           )..      .. .:.`.;  :
echo          /::...  .:::...   ` ;
echo          ; _ '    __        /:\
echo          `:o^>   /\o_^>      ;:. `.
echo         `-`.__ ;   __..--- /:.   \
echo         === \_/   ;=====_.':.     ;
echo          ,/'`--'...`--....        ;
echo               ;                    ;
echo             .'                      ;
echo           .'                        ;
echo         .'     ..     ,      .       ;
echo        :       ::..  /      ;::.     ^|
echo       /      `.;::.  ^|       ;:..    ;
echo      :         ^|:.   :       ;:.    ;
echo      :         ::     ;:..   ^|.    ;
echo       :       :;      :::....^|     ;
echo       /\     ,/ \      ;:::::;     ;
echo     .:. \:..^|    :     ; '.--^|     ;
echo    ::.  :''  `-.,,;     ;'   ;     ;
echo .-'. _.'\      / `;      \,__:      \
echo `---'    `----'   ;      /    \,.,,,/
echo                    `----`
echo.
echo       Rafiq is officially tucked in.
echo       Thanks for stopping by - meow!
echo.
pause
exit /b

:StopTrackedService
set "LABEL=%~1"
set "PATTERN=%~2"
set "PIDFILE=%~3"
set "INACTIVE=%~4"
if not defined INACTIVE set "INACTIVE=was already inactive."

if not exist "%PIDFILE%" (
    echo [INFO] %LABEL% %INACTIVE%
    exit /b 0
)

set "FOUND="
for /f "usebackq tokens=*" %%P in ("%PIDFILE%") do (
    if not "%%P"=="" (
        set "FOUND=1"
        call :StopOnePid "%LABEL%" "%%P" "%PATTERN%" "%INACTIVE%"
    )
)

if not defined FOUND echo [INFO] %LABEL% %INACTIVE%
del /Q "%PIDFILE%" >nul 2>&1
exit /b 0

:StopOnePid
set "LABEL=%~1"
set "PID=%~2"
set "PATTERN=%~3"
set "INACTIVE=%~4"
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $pidValue=[int]('%PID%') } catch { Write-Output ('[WARN] ' + '%LABEL%' + ' has an invalid PID entry; left untouched.'); exit 0 }; $proc=Get-CimInstance Win32_Process -Filter ('ProcessId=' + $pidValue) -ErrorAction SilentlyContinue; if (-not $proc) { Write-Output ('[INFO] ' + '%LABEL%' + ' ' + '%INACTIVE%'); exit 0 }; if ($proc.CommandLine -notlike '*%PATTERN%*') { Write-Output ('[WARN] ' + '%LABEL%' + ' PID ' + $pidValue + ' did not match the expected process; left untouched.'); exit 0 }; taskkill /F /T /PID $pidValue >$null 2>&1; if ($LASTEXITCODE -eq 0) { Write-Output ('[OK] ' + '%LABEL%' + ' stopped (PID ' + $pidValue + ').') } else { Write-Output ('[INFO] ' + '%LABEL%' + ' ' + '%INACTIVE%') }"
exit /b 0

