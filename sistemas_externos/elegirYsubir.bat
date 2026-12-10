@echo off
rem ============================================================================
rem elegirYsubir.bat - El estante de binarios: elige un .hex y lo sube al Mega.
rem   elegirYsubir.bat [directorio o fichero.hex] [COMn]
rem Es SOLO del repositorio (sistemas_externos/): no viaja en los ZIP (F6-I27).
rem Sube un binario ya compilado SIN fuentes ni proyecto PlatformIO: solo hace
rem falta avrdude, que trae PlatformIO en su paquete tool-avrdude. Sin
rem parametros usa el directorio binarios junto a este .bat; con un directorio,
rem lista los .hex de ese directorio y elige uno por numero; con un fichero
rem .hex, lo sube directamente. El puerto COM se deduce con PowerShell si no
rem se pasa como segundo parametro. No instala nada. Al terminar (bien o mal)
rem hace PAUSE: la ventana no se cierra sola. Termina con RESULTADO: OK o
rem RESULTADO: ERROR y codigo de salida 0 o 1.
rem ============================================================================
setlocal
chcp 65001 >nul
rem --- Localizar avrdude (lo trae PlatformIO, nada que instalar) ---
set "AVRDUDE=%USERPROFILE%\.platformio\packages\tool-avrdude\avrdude.exe"
set "AVRDUDE_CONF=%USERPROFILE%\.platformio\packages\tool-avrdude\etc\avrdude.conf"
if defined PLATFORMIO_CORE_DIR set "AVRDUDE=%PLATFORMIO_CORE_DIR%\packages\tool-avrdude\avrdude.exe"
if defined PLATFORMIO_CORE_DIR set "AVRDUDE_CONF=%PLATFORMIO_CORE_DIR%\packages\tool-avrdude\etc\avrdude.conf"
if not exist "%AVRDUDE%" goto sin_avrdude
rem --- Modo: nada = binarios junto al bat; directorio = listarlo; fichero = subirlo ---
set "BINDIR=%~dp0binarios"
set "DESTINO=%~1"
set "HEX="
if "%DESTINO%"=="" goto elegir
if exist "%DESTINO%\" goto elegir_dir
if not exist "%DESTINO%" goto hex_inexistente
set "HEX=%~f1"
goto puerto

:elegir
set "DIRLISTA=%BINDIR%"
goto listar

:elegir_dir
set "DIRLISTA=%~f1"

:listar
if not exist "%DIRLISTA%\*.hex" goto sin_binarios
echo .hex disponibles en %DIRLISTA%:
echo.
setlocal enabledelayedexpansion
set "N=0"
for %%F in ("%DIRLISTA%\*.hex") do (
    set /a N+=1
    echo   !N!. %%~nxf
    echo        %%~tF
    set "HEX_!N!=%%~fF"
)
if %N%==0 goto sin_binarios
echo.
set /p ELEGIR="Numero del .hex a subir (1-%N%): "
if "%ELEGIR%"=="" goto fallo_eleccion
call set "HEX=%%HEX_%ELEGIR%%%"
if "%HEX%"=="" goto fallo_eleccion

:puerto
set "PUERTO=%~2"
if not "%PUERTO%"=="" goto subir
echo.
set "PUERTOS="
for /f "delims=" %%P in ('powershell -NoProfile -Command "[System.IO.Ports.SerialPort]::GetPortNames() -join ' '"') do set "PUERTOS=%%P"
if "%PUERTOS%"=="" goto sin_puerto
echo Puertos COM: %PUERTOS%
set "SOLO=%PUERTOS: =%"
if "%SOLO%"=="%PUERTOS%" set "PUERTO=%PUERTOS%"
if not "%PUERTO%"=="" goto subir
set /p PUERTO="Varios puertos. Cual (ej. COM3): "
if "%PUERTO%"=="" goto sin_puerto

:subir
echo.
echo Subiendo %HEX% a %PUERTO% con avrdude...
echo.
"%AVRDUDE%" -C "%AVRDUDE_CONF%" -p atmega2560 -c wiring -P %PUERTO% -b 115200 -D -U flash:w:"%HEX%":i
if errorlevel 1 goto fallo
echo.
echo RESULTADO: OK
echo.
pause
exit /b 0

:sin_avrdude
echo No encuentro avrdude. He buscado en:
echo   %AVRDUDE%
echo Instale una vez la extension PlatformIO de VSC, o defina la variable
echo PLATFORMIO_CORE_DIR apuntando a la carpeta .platformio (portatil).
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:sin_binarios
echo No hay .hex en %DIRLISTA%.
echo Compile antes con compilar.bat (deja el binario en binarios, junto al
echo propio .bat), o pase como parametro el directorio o el .hex a subir.
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:hex_inexistente
echo No existe %DESTINO%.
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:fallo_eleccion
echo Eleccion no valida.
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:sin_puerto
echo No he encontrado puertos COM. Conecte el aparato o pase el puerto como
echo segundo parametro: elegirYsubir.bat [directorio o fichero.hex] COM3
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:fallo
echo RESULTADO: ERROR
echo.
pause
exit /b 1
