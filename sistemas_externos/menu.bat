@echo off
rem ============================================================================
rem menu.bat - El sistema externo desde la linea de comandos, con un menu.
rem Es el GENERAL (se queda junto al platformio.ini del repo); los GENERICOS
rem compilar.bat, cargar.bat, compilar-cargar.bat y serie.bat viajan en los ZIP.
rem elegirYsubir.bat tambien se queda en el repo: sube un binario ya
rem compilado sin fuentes (.hex del Mega con avrdude; .bin del ESP32 con
rem esptool, F8-I05).
rem No instala nada: usa el PIO Core que ya trae la extension PlatformIO de VSC
rem (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de PLATFORMIO_CORE_DIR.
rem ============================================================================
setlocal
chcp 65001 >nul
set "PIO=%USERPROFILE%\.platformio\penv\Scripts\pio.exe"
if defined PLATFORMIO_CORE_DIR set "PIO=%PLATFORMIO_CORE_DIR%\penv\Scripts\pio.exe"
if not exist "%PIO%" goto sin_pio
pushd "%~dp0."

:MENU
cls
echo ==========================================
echo    SISTEMA EXTERNO - MEGA / ESP32 (PIO)
echo ==========================================
echo.
echo  1. Ver placas conectadas y puertos COM
echo  2. Compilar un entorno
echo  3. Compilar y subir al aparato
echo  4. Monitor serie (115200)
echo  5. Subir un binario ya compilado
echo  6. Salir
echo.
set /p OPCION="Elige una opcion (1-6): "
if "%OPCION%"=="1" goto PUERTOS
if "%OPCION%"=="2" (set "ACCION=" & goto ENTORNO)
if "%OPCION%"=="3" (set "ACCION=-t upload" & goto ENTORNO)
if "%OPCION%"=="4" goto MONITOR
if "%OPCION%"=="5" goto BINARIO
if "%OPCION%"=="6" (popd & exit /b 0)
goto MENU

:ENTORNO
cls
call :deducir
echo Entorno (Enter = deducido por las carpetas src/):
echo   1. pruebas-mega    la prueba del paracaidista en el Mega
echo   2. juego-mega      el juego en el Mega
echo   3. traza-mega      la traza de equivalencia en el Mega
echo   4. pruebas-esp32   la prueba en el ESP32
echo   5. juego-esp32     el juego en el ESP32
echo   6. juego-sd-mega   el juego con el cartucho en la SD
echo   7. pruebas-sd-mega la prueba con el cartucho en la SD
echo   8. traza-esp32     la traza de equivalencia en el ESP32
echo.
set "E=%DEDUCIDO%"
set /p OP="Elige (1-8) o Enter para %DEDUCIDO%: "
if "%OP%"=="1" set "E=pruebas-mega"
if "%OP%"=="2" set "E=juego-mega"
if "%OP%"=="3" set "E=traza-mega"
if "%OP%"=="4" set "E=pruebas-esp32"
if "%OP%"=="5" set "E=juego-esp32"
if "%OP%"=="6" set "E=juego-sd-mega"
if "%OP%"=="7" set "E=pruebas-sd-mega"
if "%OP%"=="8" set "E=traza-esp32"
set "UP="
if not "%ACCION%"=="" set /p PUERTO="Puerto COM (Enter = el que detecte PIO): "
if not "%PUERTO%"=="" set "UP=--upload-port %PUERTO%"
echo.
"%PIO%" run -e %E% %ACCION% %UP%
echo.
pause
goto MENU

:MONITOR
cls
call :deducir
set "E=%DEDUCIDO%"
set /p OP="Entorno (Enter = %DEDUCIDO%) o 1-8: "
if "%OP%"=="1" set "E=pruebas-mega"
if "%OP%"=="2" set "E=juego-mega"
if "%OP%"=="3" set "E=traza-mega"
if "%OP%"=="4" set "E=pruebas-esp32"
if "%OP%"=="5" set "E=juego-esp32"
if "%OP%"=="6" set "E=juego-sd-mega"
if "%OP%"=="7" set "E=pruebas-sd-mega"
if "%OP%"=="8" set "E=traza-esp32"
echo.
echo Abriendo el monitor serie de %E% a 115200 baudios (Ctrl+C para salir)...
echo.
"%PIO%" device monitor -e %E%
echo.
pause
goto MENU

:PUERTOS
cls
echo Placas conectadas y puertos COM:
echo.
"%PIO%" device list
echo.
pause
goto MENU

:BINARIO
cls
echo Subir un binario ya compilado (elegirYsubir.bat)...
echo.
call "%~dp0elegirYsubir.bat"
goto MENU

rem --- Deducir el entorno por las carpetas de src/ ---
:deducir
set "DEDUCIDO=pruebas-mega"
if exist "src\esp\*.cpp" set "DEDUCIDO=pruebas-esp32"
if exist "src\juego\*.cpp" set "DEDUCIDO=juego-mega"
if exist "src\juego\*.cpp" if exist "src\esp\*.cpp" set "DEDUCIDO=juego-esp32"
if exist "src\traza\*.cpp" set "DEDUCIDO=traza-mega"
if exist "src\traza\*.cpp" if exist "src\esp\*.cpp" set "DEDUCIDO=traza-esp32"
if exist "src\carga_sd\*.cpp" set "DEDUCIDO=juego-sd-mega"
if exist "src\carga_sd\*.cpp" if not exist "src\juego\*.cpp" set "DEDUCIDO=pruebas-sd-mega"
exit /b 0

:sin_pio
echo No encuentro el PIO Core (pio.exe). He buscado en:
echo   %PIO%
echo Instale una vez la extension PlatformIO de VSC, o defina la variable
echo PLATFORMIO_CORE_DIR apuntando a la carpeta .platformio (portatil).
pause
exit /b 1
