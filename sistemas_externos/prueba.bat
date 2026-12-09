@echo off
rem ============================================================================
rem traza.bat - Compila y sube la traza de equivalencia al Mega (traza-mega).
rem Colocar junto al platformio.ini (en sistemas_externos/); se puede llamar
rem desde cualquier carpeta (usa su propia ruta). No instala nada: usa el PIO
rem Core que ya trae la extension PlatformIO de VSC
rem (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de PLATFORMIO_CORE_DIR.
rem Con el parametro "monitor" abre el monitor serie tras subir (Ctrl+C para
rem salir). Termina con RESULTADO: OK o RESULTADO: ERROR y codigo 0 o 1.
rem ============================================================================
setlocal
chcp 65001 >nul

rem --- Localizar el PIO Core (nada que instalar) ---
set "PIO=%USERPROFILE%\.platformio\penv\Scripts\pio.exe"
if defined PLATFORMIO_CORE_DIR set "PIO=%PLATFORMIO_CORE_DIR%\penv\Scripts\pio.exe"
if not exist "%PIO%" goto sin_pio

pushd "%~dp0."
"%PIO%" run -e traza-mega -t upload
set "RC=%ERRORLEVEL%"
if "%RC%"=="0" if /i "%~1"=="monitor" "%PIO%" device monitor -e traza-mega
popd
if not "%RC%"=="0" goto fallo
echo RESULTADO: OK (traza-mega)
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