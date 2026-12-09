@echo off
rem ============================================================================
rem cargar.bat - Compila y sube la plantilla del sistema externo al aparato,
rem sin abrir VSC. Tras subir, con el segundo parametro "monitor", abre el
rem monitor serie (se sale con Ctrl+C).
rem   cargar.bat mega            compila y sube la prueba al Mega
rem   cargar.bat mega monitor    lo mismo y abre el monitor serie
rem   cargar.bat <aparato> [monitor]
rem     mega | mega-juego | mega-traza | esp | esp-juego | <entorno>
rem No instala nada: usa el PIO Core que ya trae la extension PlatformIO de VSC
rem (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de PLATFORMIO_CORE_DIR.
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
"%PIO%" run -e %E% -t upload
set "RC=%ERRORLEVEL%"
rem El monitor no decide el resultado: manda la subida.
if "%RC%"=="0" if /i "%~2"=="monitor" "%PIO%" device monitor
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
echo Uso: cargar.bat ^<aparato^> [monitor]
echo   mega        Sube la prueba del paracaidista al Mega (pruebas-mega)
echo   mega-juego  Sube el juego al Mega (juego-mega)
echo   mega-traza  Sube la traza de equivalencia (traza-mega)
echo   esp         Sube la prueba al ESP32 (pruebas-esp32)
echo   esp-juego   Sube el juego al ESP32 (juego-esp32)
echo Con el segundo parametro "monitor" abre el monitor serie tras subir
echo (115200, el de platformio.ini); se sale con Ctrl+C.
echo Tambien vale el nombre completo del entorno de platformio.ini.
exit /b 1
