@echo off
rem ============================================================================
rem pantid-esp32.bat - La prueba de la pantalla del ESP32 (F8-I01): compila,
rem sube y abre el monitor serie, sin abrir VSC.
rem Es SOLO del repositorio (no viaja en los ZIP): compila el entorno
rem pantid-esp32 (src/pantid_esp, la prueba de la pantalla: el modulo ILI9341
rem de 2.8" conectado al ESP32, conexiones del A04) y abre el serie a
rem 115200 para ver su salida.
rem Salir del monitor: Ctrl+C y responder N (o cerrar la ventana).
rem No instala nada: usa el PIO Core que ya trae la extension PlatformIO de
rem VSC (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de
rem PLATFORMIO_CORE_DIR. Al terminar (bien o mal) hace PAUSE: la ventana no
rem se cierra sola. Termina con RESULTADO: OK o RESULTADO: ERROR y codigo
rem de salida 0 o 1.
rem ============================================================================
setlocal
chcp 65001 >nul
set "E=pantid-esp32"
set "PIO=%USERPROFILE%\.platformio\penv\Scripts\pio.exe"
if defined PLATFORMIO_CORE_DIR set "PIO=%PLATFORMIO_CORE_DIR%\penv\Scripts\pio.exe"
if not exist "%PIO%" goto sin_pio

pushd "%~dp0."
"%PIO%" run -e %E% -t upload
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" (popd & goto fallo)
echo.
echo Abriendo el monitor serie de %E% a 115200 baudios (Ctrl+C para salir)...
echo.
"%PIO%" device monitor -e %E%
popd
echo RESULTADO: OK (%E%)
echo.
pause
exit /b 0

:sin_pio
echo No encuentro el PIO Core (pio.exe). He buscado en:
echo   %PIO%
echo Instale una vez la extension PlatformIO de VSC, o defina la variable
echo PLATFORMIO_CORE_DIR apuntando a la carpeta .platformio (portatil).
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:fallo
echo RESULTADO: ERROR
echo.
pause
exit /b 1
