# Builds del sistema externo

El numero de build vive en `include/version.h` (`GW_BUILD`) y es MANUAL: se
sube cada vez que cambia el codigo del sistema externo (no el cartucho). El
aparato lo muestra al arrancar por el serie (`GW build N via h|sd`) y en la
pantalla de arranque, para confirmar que lleva la version correcta. Este
fichero es el historial de lo que era cada build; no viaja en los ZIP.

| Build | Fecha      | Que era                                                        |
|------:|------------|----------------------------------------------------------------|
| 1     | 2026 12 10 | La version por el serie y en pantalla (F6-I26); via h y via SD |
