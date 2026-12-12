@echo off
rem ============================================================================
rem compilar-cargar.bat - Compila, copia el binario (.hex del Mega o .bin
rem   del ESP32, F8-I05) al directorio binarios (F6-I27), sube al aparato y
rem   ofrece el monitor serie, sin abrir VSC.
rem   compilar-cargar.bat [entorno]
rem Uno de los cuatro .bat del paquete (F6-I24): compilar.bat (solo
rem compila), cargar.bat (solo sube el binario ya compilado),
rem compilar-cargar.bat (compila, sube y ofrece el monitor serie) y
rem serie.bat (solo abre el monitor serie). Sin parametro DEDUCE el entorno
rem de platformio.ini por lo que hay en src/ (el ZIP solo lleva las fuentes de
rem su combinacion): src\traza, traza-mega; src\carga_sd, %PROGRAMA%-sd-mega (juego-sd-mega
rem o pruebas-sd-mega: la via de la tarjeta SD, F6-I26); src\esp + src\juego, juego-esp32; src\esp,
rem pruebas-esp32; src\juego, juego-mega; en cualquier otro caso, pruebas-mega.
rem Con parametro, ese entorno. No instala nada: usa el PIO Core que ya trae la
rem extension PlatformIO de VSC (%USERPROFILE%\.platformio\penv\Scripts\pio.exe)
rem o el de PLATFORMIO_CORE_DIR. Al terminar (bien o mal) hace PAUSE: la
rem ventana no se cierra sola. Termina con RESULTADO: OK o RESULTADO: ERROR y
rem codigo 0 o 1.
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
"%PIO%" run -e %E% -t upload
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" (popd & goto fallo)
rem --- Copiar el .hex al directorio binarios (junto a este .bat, F6-I27) ---
for %%I in ("%~dp0.") do set "CARPETA=%%~nxI"
set "BIN=%~dp0binarios"
set "HEX=%~dp0.pio\build\%E%\firmware.hex"
set "NOMBRE=%CARPETA%"
if /i "%CARPETA%"=="sistemas_externos" set "NOMBRE=%CARPETA%_%E%"
if not exist "%HEX%" goto copiar_bin
if not exist "%BIN%" mkdir "%BIN%"
copy /y "%HEX%" "%BIN%\%NOMBRE%.hex" >nul
echo Copiado a %BIN%\%NOMBRE%.hex
rem --- El ESP32 produce firmware.bin, no .hex: copia el binario del ESP32
rem --- (+ bootloader y particiones) al estante, con el mismo nombre (F8-I05) ---
:copiar_bin
set "BINESP=%~dp0.pio\build\%E%\firmware.bin"
if not exist "%BINESP%" goto copiar_gwc
if not exist "%BIN%" mkdir "%BIN%"
copy /y "%BINESP%" "%BIN%\%NOMBRE%.bin" >nul
echo Copiado a %BIN%\%NOMBRE%.bin
if exist "%~dp0.pio\build\%E%\bootloader.bin" copy /y "%~dp0.pio\build\%E%\bootloader.bin" "%BIN%\%NOMBRE%_bootloader.bin" >nul
if exist "%~dp0.pio\build\%E%\partitions.bin" copy /y "%~dp0.pio\build\%E%\partitions.bin" "%BIN%\%NOMBRE%_partitions.bin" >nul
echo Copiado bootloader y particiones de %E%
:copiar_gwc
if not exist "%~dp0data\gwc.gwc" goto fin_copia
if not exist "%BIN%" mkdir "%BIN%"
copy /y "%~dp0data\gwc.gwc" "%BIN%\juego.gwc" >nul
echo Copiado a %BIN%\juego.gwc
:fin_copia
set "VER="
set /p VER="Abrir el monitor serie ahora? (s/n): "
if /i "%VER%"=="s" "%PIO%" device monitor -e %E%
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
