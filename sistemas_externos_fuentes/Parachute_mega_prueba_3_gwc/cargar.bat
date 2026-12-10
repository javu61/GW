@echo off
rem ============================================================================
rem cargar.bat - SOLO sube al aparato el binario ya compilado, sin abrir VSC.
rem   cargar.bat [entorno]
rem Uno de los cuatro .bat del paquete (F6-I24): compilar.bat (solo
rem compila), cargar.bat (solo sube el binario ya compilado),
rem compilar-cargar.bat (compila, sube y ofrece el monitor serie) y
rem serie.bat (solo abre el monitor serie). NO compila: usa el target
rem nobuild de PlatformIO y necesita una compilacion previa (compilar.bat o
rem compilar-cargar.bat); si no la hay, pio lo dira y bastara compilar una
rem vez. Sin parametro DEDUCE el entorno de platformio.ini por lo que hay en
rem src/ (el ZIP solo lleva las fuentes de su combinacion): src\traza,
rem traza-mega; src\carga_sd, %PROGRAMA%-sd-mega: juego-sd-mega o pruebas-sd-mega (la via de la tarjeta SD, F6-I26);
rem src\esp + src\juego, juego-esp32; src\esp, pruebas-esp32; src\juego,
rem juego-mega; en cualquier otro caso, pruebas-mega. Con parametro, ese
rem entorno. No instala nada: usa el PIO Core que ya trae la extension
rem PlatformIO de VSC (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de
rem PLATFORMIO_CORE_DIR. Al terminar (bien o mal) hace PAUSE: la ventana no se
rem cierra sola. Termina con RESULTADO: OK o RESULTADO: ERROR y codigo 0 o 1.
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
if "%APARATO%"=="esp" set "E=%PROGRAMA%-esp32"
if exist "src\carga_sd\*.cpp" set "E=%PROGRAMA%-sd-mega"
if not "%~1"=="" set "E=%~1"
rem --- Localizar el PIO Core (nada que instalar) ---
set "PIO=%USERPROFILE%\.platformio\penv\Scripts\pio.exe"
if defined PLATFORMIO_CORE_DIR set "PIO=%PLATFORMIO_CORE_DIR%\penv\Scripts\pio.exe"
if not exist "%PIO%" goto sin_pio

pushd "%~dp0."
echo cargar.bat NO compila: sube el binario de la ultima compilacion.
echo (Si no has compilado todavia, usa compilar-cargar.bat.)
echo.
"%PIO%" run -e %E% -t nobuild -t upload
set "RC=%ERRORLEVEL%"
popd
if not "%RC%"=="0" goto fallo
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
