@echo off
rem CompararTraza.bat - Compara la traza del aparato con la del simulador (solo necesita Node.js).
rem   CompararTraza.bat [referencia.json] volcado.txt
rem   Con un solo argumento usa la referencia pruebas\traza_parachute.json.
setlocal
chcp 65001 >nul
if "%~2"=="" (
  node "%~dp0compararTraza.js" "%~dp0traza_parachute.json" "%~1"
) else (
  node "%~dp0compararTraza.js" "%~1" "%~2"
)
exit /b %ERRORLEVEL%
