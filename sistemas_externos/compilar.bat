@echo off
rem ============================================================================
rem compilar.bat - Compila la plantilla del sistema externo sin abrir VSC.
rem   compilar.bat mega | mega-juego | mega-traza | esp | esp-juego | <entorno>
rem No instala nada: usa el PIO Core que ya trae la extension PlatformIO de VSC
rem (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de PLATFORMIO_CORE_DIR.
rem Sirve para el Mega y para el ESP32: el parametro elige el entorno de
rem platformio.ini. Se puede llamar desde cualquier carpeta (usa su propia ruta).
rem Termina con RESULTADO: OK o RESULTADO: ERROR y codigo de salida 0 o 1.
rem ============================================================================
setlocal
chcp 65001 >nul
set "E="
if /i "%~1"=="mega"       set "E=pruebas-mega"
if /i "%~1"=="mega-juego" set "E=juego-mega"
if /i "%~1"=="mega-traza" set "E=traza-mega"
if /i "%~1"=="esp"        set "E=pruebas-esp32"
if /i "%~1"=="esp-juego"  set "E=juego-esp32"
if not defined E if not "%~1"=="" set "E=%~1"
if not defined E goto ayuda

rem --- Localizar el PIO Core (nada que instalar) ---
set "PIO=%USERPROFILE%\.platformio\penv\Scripts\pio.exe"
if defined PLATFORMIO_CORE_DIR set "PIO=%PLATFORMIO_CORE_DIR%\penv\Scripts\pio.exe"
if not exist "%PIO%" goto sin_pio

pushd "%~dp0."
"%PIO%" run -e %E%
set "RC=%ERRORLEVEL%"
popd
if not "%RC%"=="0" goto fallo
echo RESULTADO: OK
exit /b 0

:sin_pio
echo No encuentro el PIO Core (pio.exe). He buscado en:
echo   %PIO%
echo Instale una vez la extension PlatformIO de VSC, o defina la variable
echo PLATFORMIO_CORE_DIR apuntando a la carpeta .platformio (portatil).
echo RESULTADO: ERROR
exit /b 1

:fallo
echo RESULTADO: ERROR
exit /b 1

:ayuda
echo Uso: compilar.bat ^<aparato^>
echo   mega        La prueba del paracaidista en el Mega (pruebas-mega)
echo   mega-juego  El juego en el Mega (juego-mega)
echo   mega-traza  La traza de equivalencia (traza-mega)
echo   esp         La prueba en el ESP32 (pruebas-esp32)
echo   esp-juego   El juego en el ESP32 (juego-esp32)
echo Tambien vale el nombre completo del entorno de platformio.ini.
exit /b 1
