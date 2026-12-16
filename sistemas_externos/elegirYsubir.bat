@echo off
rem ============================================================================
rem elegirYsubir.bat - El estante de binarios: elige un .hex (Mega) o un
rem .bin (ESP32) y lo sube al aparato.
rem   elegirYsubir.bat [directorio o fichero.hex] [COMn]
rem Es SOLO del repositorio (sistemas_externos/): no viaja en los ZIP (F6-I27).
rem Sube un binario ya compilado SIN fuentes ni proyecto PlatformIO: solo hace
rem falta avrdude (paquete tool-avrdude) para el .hex del Mega, o esptool
rem (paquete tool-esptoolpy) para el .bin del ESP32: bootloader en 0x1000,
rem particiones en 0x8000 y firmware en 0x10000 (F8-I05). Sin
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
rem --- Localizar esptool y su python (los trae PlatformIO, nada que instalar) ---
set "PYTHON=%USERPROFILE%\.platformio\penv\Scripts\python.exe"
set "ESPTOOL=%USERPROFILE%\.platformio\packages\tool-esptoolpy\esptool.py"
if defined PLATFORMIO_CORE_DIR set "PYTHON=%PLATFORMIO_CORE_DIR%\penv\Scripts\python.exe"
if defined PLATFORMIO_CORE_DIR set "ESPTOOL=%PLATFORMIO_CORE_DIR%\packages\tool-esptoolpy\esptool.py"
if not exist "%AVRDUDE%" goto sin_avrdude
rem El avrdude.conf va en la raiz del paquete o en su carpeta etc\ segun la
rem version de tool-avrdude: probar los dos sitios, con el propio
rem avrdude.exe de referencia (vale para .platformio y para CORE_DIR).
for %%A in ("%AVRDUDE%") do set "DIRAVR=%%~dpA"
set "AVRDUDE_CONF=%DIRAVR%etc\avrdude.conf"
if exist "%AVRDUDE_CONF%" goto conf_lista
set "AVRDUDE_CONF=%DIRAVR%avrdude.conf"
if exist "%AVRDUDE_CONF%" goto conf_lista
goto sin_conf
:conf_lista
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
if not exist "%DIRLISTA%\*.hex" if not exist "%DIRLISTA%\*.bin" goto sin_binarios
echo Binarios disponibles en %DIRLISTA%:
echo.
setlocal enabledelayedexpansion
set "N=0"
for %%F in ("%DIRLISTA%\*.hex" "%DIRLISTA%\*.bin") do (
    set /a N+=1
    echo   !N!. %%~nxF   [%%~tF] 
    set "HEX_!N!=%%~fF"
)
if %N%==0 goto sin_binarios
echo.
set /p ELEGIR="Numero del binario a subir (1-%N%) 0 para salir: "
if "%ELEGIR%"=="0" goto exit
if "%ELEGIR%"=="" goto fallo_eleccion
call set "HEX=%%HEX_%ELEGIR%%%"
if "%HEX%"=="" goto fallo_eleccion

:puerto
set "PUERTO=%~2"
if not "%PUERTO%"=="" goto lanzar
echo.
set "PUERTOS="
for /f "delims=" %%P in ('powershell -NoProfile -Command "[System.IO.Ports.SerialPort]::GetPortNames() -join ' '"') do set "PUERTOS=%%P"
if "%PUERTOS%"=="" goto sin_puerto
echo Puertos COM: %PUERTOS%
set "SOLO=%PUERTOS: =%"
if "%SOLO%"=="%PUERTOS%" set "PUERTO=%PUERTOS%"
if not "%PUERTO%"=="" goto lanzar
set /p PUERTO="Varios puertos. Cual (ej. COM3): "
if "%PUERTO%"=="" goto sin_puerto

:lanzar
rem .hex = Mega (avrdude); .bin = ESP32 (esptool)
if /i "%HEX:~-4%"==".bin" goto subir_esp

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

rem --- Subir el .bin del ESP32: esptool, tres ficheros y tres direcciones ---
:subir_esp
if not exist "%PYTHON%" goto sin_python
if not exist "%ESPTOOL%" goto sin_esptool
for %%A in ("%HEX%") do (
    set "DIRB=%%~dpA"
    set "BASE=%%~nA"
)
set "BOOT=%DIRB%%BASE%_bootloader.bin"
set "PART=%DIRB%%BASE%_partitions.bin"
if not exist "%BOOT%" set "BOOT=%DIRB%bootloader.bin"
if not exist "%PART%" set "PART=%DIRB%partitions.bin"
if not exist "%BOOT%" goto sin_esp_extra
if not exist "%PART%" goto sin_esp_extra
echo.
echo Subiendo el binario del ESP32 a %PUERTO% con esptool...
echo   0x1000  %BOOT%
echo   0x8000  %PART%
echo   0x10000 %HEX%
echo.
"%PYTHON%" "%ESPTOOL%" --chip esp32 --port %PUERTO% --baud 921600 write_flash 0x1000 "%BOOT%" 0x8000 "%PART%" 0x10000 "%HEX%"
if errorlevel 1 goto fallo
echo.
echo RESULTADO: OK
:exit
echo.
pause
exit /b 0

:sin_conf
echo No encuentro avrdude.conf en el paquete tool-avrdude de PlatformIO.
echo He buscado en:
echo   %DIRAVR%etc\avrdude.conf
echo   %DIRAVR%avrdude.conf
echo RESULTADO: ERROR
echo.
pause
exit /b 1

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
echo No hay .hex ni .bin en %DIRLISTA%.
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

:sin_esp_extra
echo No encuentro bootloader.bin y partitions.bin junto a %HEX%.
echo compilar.bat los deja en binarios con el mismo nombre que el firmware
echo (F8-I05); si se han perdido o movido, vuelva a compilar.
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:sin_python
echo No encuentro el python de PlatformIO. He buscado en:
echo   %PYTHON%
echo RESULTADO: ERROR
echo.
pause
exit /b 1

:sin_esptool
echo No encuentro esptool.py (paquete tool-esptoolpy de PlatformIO).
echo He buscado en:
echo   %ESPTOOL%
echo RESULTADO: ERROR
echo.
pause
exit /b 1
