@echo off
rem MetricasTiempo.bat - Metricas del periodo real desde el volcado del serie (F8-I08).
rem   MetricasTiempo.bat volcado.txt
rem   El volcado es la salida del monitor serie con las lineas "p" de los entornos
rem   tiempos-mega / tiempos-esp32 (compilados con GW_MEDIR_TIEMPOS). Solo necesita Node.js.
setlocal
chcp 65001 >nul
node "%~dp0metricasTiempo.js" "%~1"
exit /b %ERRORLEVEL%
