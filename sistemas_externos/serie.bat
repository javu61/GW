@echo off
rem ============================================================================
rem serie.bat - SOLO abre el monitor serie del programa, sin compilar ni subir.
rem   serie.bat [entorno]
rem Uno de los cuatro .bat del paquete (F6-I24): compilar.bat (solo compila),
rem cargar.bat (solo sube el binario ya compilado), compilar-cargar.bat
rem (compila, sube y ofrece el monitor serie) y serie.bat (solo abre el
rem monitor serie, para ver la salida del programa sin tocar nada: la traza,
rem el build y las fases del juego). No compila y no sube. La velocidad es la
rem del entorno (monitor_speed de platformio.ini, 115200). Para salir del
rem monitor, Ctrl+C: despues la ventana hace PAUSE y no se cierra sola.
rem Sin parametro DEDUCE el entorno de platformio.ini por lo que hay en src/
rem (el ZIP solo lleva las fuentes de su combinacion): src\traza, traza-mega;
rem src\carga_sd, %PROGRAMA%-sd-mega: juego-sd-mega o pruebas-sd-mega (la via de la tarjeta SD, F6-I26); src\esp +
rem src\juego, juego-esp32; src\esp, pruebas-esp32; src\juego, juego-mega;
rem en cualquier otro caso, pruebas-mega. Con parametro, ese entorno. No
rem instala nada: usa el PIO Core que ya trae la extension PlatformIO de VSC
rem (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de
rem PLATFORMIO_CORE_DIR. Termina con RESULTADO: OK o RESULTADO: ERROR.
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
echo Monitor serie (Ctrl+C para salir; la velocidad es la del entorno).
echo.
"%PIO%" device monitor -e %E%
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
