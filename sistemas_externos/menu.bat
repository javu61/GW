@echo off
rem ============================================================================
rem menu.bat - El sistema externo desde la linea de comandos, con un menu.
rem Es el GENERAL (se queda junto al platformio.ini del repo); los GENERICOS
rem compilar.bat, cargar.bat, compilar-cargar.bat y serie.bat viajan en los ZIP.
rem La opcion 4 compila con la salida TE tambien en log.txt (junto al
rem menu.bat, se sobrescribe en cada ejecucion): util para pasar los
rem errores de compilacion entre las dos maquinas del proyecto.
rem elegirYsubir.bat tambien se queda en el repo: sube un binario ya
rem compilado sin fuentes (.hex del Mega con avrdude; .bin del ESP32 con
rem esptool, F8-I05). El estante de binarios es binarios\ junto a este menu
rem (F8-I05): compilar.bat/compilar-cargar.bat copian a su propio binarios\
rem y el menu (opciones 2, 3 y 4) copia al suyo tras cada compilacion con
rem exito, con el nombre del ENTORNO (juego-esp32.bin + _bootloader +
rem _partitions; juego-mega.hex), para poder subir sin recompilar.
rem No instala nada: usa el PIO Core que ya trae la extension PlatformIO de VSC
rem (%USERPROFILE%\.platformio\penv\Scripts\pio.exe) o el de PLATFORMIO_CORE_DIR.
rem ============================================================================
setlocal
chcp 65001 >nul
set "PIO=%USERPROFILE%\.platformio\penv\Scripts\pio.exe"
if defined PLATFORMIO_CORE_DIR set "PIO=%PLATFORMIO_CORE_DIR%\penv\Scripts\pio.exe"
if not exist "%PIO%" goto sin_pio
pushd "%~dp0."

:MENU
cls
echo ==========================================
echo    SISTEMA EXTERNO - MEGA / ESP32 (PIO)
echo ==========================================
echo.
echo  1. Ver placas conectadas y puertos COM
echo  2. Compilar un entorno
echo  3. Compilar y subir al aparato
echo  4. Compilar con log (log.txt)
echo  5. Monitor serie (115200)
echo  6. Subir un binario ya compilado
echo  7. Salir
echo.
set /p OPCION="Elige una opcion (1-7): "
if "%OPCION%"=="1" goto PUERTOS
if "%OPCION%"=="2" (set "ACCION=" & set "LOG=" & goto ENTORNO)
if "%OPCION%"=="3" (set "ACCION=-t upload" & set "LOG=" & goto ENTORNO)
if "%OPCION%"=="4" (set "ACCION=" & set "LOG=1" & goto ENTORNO)
if "%OPCION%"=="5" goto MONITOR
if "%OPCION%"=="6" goto BINARIO
if "%OPCION%"=="7" (popd & exit /b 0)
goto MENU

:ENTORNO
cls
call :deducir
echo Entorno (Enter = deducido por las carpetas src/):
echo   1. traza-mega      MEGA la traza de equivalencia
echo   2. pruebas-mega    MEGA la prueba del paracaidista
echo   3. pruebas-sd-mega MEGA la prueba con el cartucho en la SD
echo   4. juego-mega      MEGA el juego
echo   5. juego-sd-mega   MEGA el juego con el cartucho en la SD
echo   6. prueba_selector_mega MEGA el banco del selector (F9-I07)
echo.
echo   7. traza-esp32     ESP  la traza de equivalencia
echo   8. pruebas-esp32   ESP  la prueba
echo   9. juego-esp32     ESP  el juego
echo.
set "E=%DEDUCIDO%"
set /p OP="Elige (1-9) o Enter para %DEDUCIDO%: "
if "%OP%"=="1" set "E=traza-mega"
if "%OP%"=="2" set "E=pruebas-mega"
if "%OP%"=="3" set "E=pruebas-sd-mega"
if "%OP%"=="4" set "E=juego-mega"
if "%OP%"=="5" set "E=juego-sd-mega"
if "%OP%"=="6" set "E=prueba_selector_mega"
if "%OP%"=="7" set "E=traza-esp32"
if "%OP%"=="8" set "E=pruebas-esp32"
if "%OP%"=="9" set "E=juego-esp32"
set "UP="
if not "%ACCION%"=="" set /p PUERTO="Puerto COM (Enter = el que detecte PIO): "
if not "%PUERTO%"=="" set "UP=--upload-port %PUERTO%"
echo.
if defined LOG goto CON_LOG
"%PIO%" run -e %E% %ACCION% %UP%
call :copiar %E%
echo.
pause
goto MENU

:CON_LOG
rem La salida del compilado va TAMBIEN a log.txt (junto a este menu.bat,
rem se sobrescribe en cada ejecucion): facil de sincronizar entre las
rem dos maquinas. NO_COLOR quita los colores ANSI del log.
set "NO_COLOR=1"
echo Log: %CD%\log.txt
echo.
powershell -NoProfile -Command "& '%PIO%' run -e %E% %ACCION% %UP% 2>&1 | Tee-Object -FilePath 'log.txt'"
call :copiar %E%
echo.
echo Log guardado en %CD%\log.txt
pause
goto MENU

:MONITOR
cls
call :deducir
set "E=%DEDUCIDO%"
set /p OP="Entorno (Enter = %DEDUCIDO%) o 1-8: "
if "%OP%"=="1" set "E=pruebas-mega"
if "%OP%"=="2" set "E=juego-mega"
if "%OP%"=="3" set "E=traza-mega"
if "%OP%"=="4" set "E=pruebas-esp32"
if "%OP%"=="5" set "E=juego-esp32"
if "%OP%"=="6" set "E=juego-sd-mega"
if "%OP%"=="7" set "E=pruebas-sd-mega"
if "%OP%"=="8" set "E=traza-esp32"
echo.
echo Abriendo el monitor serie de %E% a 115200 baudios (Ctrl+C para salir)...
echo.
"%PIO%" device monitor -e %E%
echo.
pause
goto MENU

:PUERTOS
cls
echo Placas conectadas y puertos COM:
echo.
"%PIO%" device list
echo.
pause
goto MENU

:BINARIO
cls
echo Subir un binario ya compilado (elegirYsubir.bat)...
echo.
call "%~dp0elegirYsubir.bat"
goto MENU

rem --- Copiar el binario recien compilado al estante binarios (junto a
rem --- este menu, F8-I05). Sin artefactos no copia nada (silencioso):
rem --- la compilacion fallo o el entorno es de otro aparato.
:copiar
set "HEXMENU=%~dp0.pio\build\%~1\firmware.hex"
set "BINMENU=%~dp0.pio\build\%~1\firmware.bin"
if not exist "%HEXMENU%" if not exist "%BINMENU%" exit /b 0
if not exist "%~dp0binarios" mkdir "%~dp0binarios"
if exist "%HEXMENU%" copy /y "%HEXMENU%" "%~dp0binarios\%~1.hex" >nul
if exist "%HEXMENU%" echo Copiado a binarios\%~1.hex
if exist "%BINMENU%" copy /y "%BINMENU%" "%~dp0binarios\%~1.bin" >nul
if exist "%BINMENU%" echo Copiado a binarios\%~1.bin
if exist "%~dp0.pio\build\%~1\bootloader.bin" copy /y "%~dp0.pio\build\%~1\bootloader.bin" "%~dp0binarios\%~1_bootloader.bin" >nul
if exist "%~dp0.pio\build\%~1\partitions.bin" copy /y "%~dp0.pio\build\%~1\partitions.bin" "%~dp0binarios\%~1_partitions.bin" >nul
if exist "%BINMENU%" echo Copiado bootloader y particiones de %~1
exit /b 0

rem --- Deducir el entorno por las carpetas de src/ ---
:deducir
set "DEDUCIDO=pruebas-mega"
if exist "src\esp\*.cpp" set "DEDUCIDO=pruebas-esp32"
if exist "src\juego\*.cpp" set "DEDUCIDO=juego-mega"
if exist "src\juego\*.cpp" if exist "src\esp\*.cpp" set "DEDUCIDO=juego-esp32"
if exist "src\traza\*.cpp" set "DEDUCIDO=traza-mega"
if exist "src\traza\*.cpp" if exist "src\esp\*.cpp" set "DEDUCIDO=traza-esp32"
if exist "src\carga_sd\*.cpp" set "DEDUCIDO=juego-sd-mega"
if exist "src\carga_sd\*.cpp" if not exist "src\juego\*.cpp" set "DEDUCIDO=pruebas-sd-mega"
exit /b 0

:sin_pio
echo No encuentro el PIO Core (pio.exe). He buscado en:
echo   %PIO%
echo Instale una vez la extension PlatformIO de VSC, o defina la variable
echo PLATFORMIO_CORE_DIR apuntando a la carpeta .platformio (portatil).
pause
exit /b 1
