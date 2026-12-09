@echo off
rem ============================================================================
rem compilar.bat - Compila la plantilla del sistema externo sin abrir VSC.
rem   compilar.bat [entorno]
rem Sin parametro DEDUCE el entorno de platformio.ini por lo que hay en src/
rem (el ZIP solo lleva las fuentes de su combinacion): src\esp + src\juego es
rem juego-esp32; src\esp, pruebas-esp32; src\traza, traza-mega; src\juego,
rem juego-mega; en cualquier otro caso, pruebas-mega. Con parametro, ese
rem entorno. No instala nada: usa el PIO Core que ya trae la extension
rem PlatformIO de VSC (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de
rem PLATFORMIO_CORE_DIR. Se puede llamar desde cualquier carpeta (usa su propia
rem ruta). Termina con RESULTADO: OK o RESULTADO: ERROR y codigo 0 o 1.
rem ============================================================================
setlocal
chcp 65001 >nul
rem --- Deducir el entorno por las carpetas de src/ (parametro = forzarlo) ---
set "APARATO=mega"
if exist "src\esp\*.cpp" set "APARATO=esp"
set "PROGRAMA=pruebas"
if exist "src\juego\*.cpp" set "PROGRAMA=juego"
if exist "src\traza\*.cpp" set "PROGRAMA=traza"
set "E=%PROGRAMA%-%APARATO%"
if not "%~1"=="" set "E=%~1"

rem --- Localizar el PIO Core (nada que instalar) ---
set "PIO=%USERPROFILE%\.platformio\penv\Scripts\pio.exe"
if defined PLATFORMIO_CORE_DIR set "PIO=%PLATFORMIO_CORE_DIR%\penv\Scripts\pio.exe"
if not exist "%PIO%" goto sin_pio

pushd "%~dp0."
"%PIO%" run -e %E%
set "RC=%ERRORLEVEL%"
popd
if not "%RC%"=="0" goto fallo
echo RESULTADO: OK (%E%)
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
