@echo off
set "RUTA=%~dp0generadorGW.html"
set "RUTA=%RUTA:\=/%"
echo ^<meta http-equiv="refresh" content="0;url=file:///%RUTA%?gen"^> > "%TEMP%\lanzar_gw.html"
start "" "%TEMP%\lanzar_gw.html"