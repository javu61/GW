# Estado del proyecto — nota de retomación

* Última actualización: 2026 12 21. Para abrir una sesión nueva, leer este fichero y `GW Iteraciones/capitulos/I99-Temas Pendientes.tex`. El detalle de cada iteración (decisiones, medidas, códigos) está en los capítulos LaTeX de `GW Iteraciones/` (compilar `iteraciones.pdf`), no aquí; el histórico de esta nota se conserva en el historial de git.

## Pausa temporal (2026 12 21)
- ESP32 aparcado por el fallo de montaje de la SD, todo parado a la espera de seguir exactamente por donde estamos, revisando el desarrollo de F10-I04.
- Punto de reanudación: F10-I04 y el PR #189 (mergeado). El arreglo posterior de detección de la SD no está en `main` y requerirá un PR nuevo desde `main`; revisar FAT32, cableado y tabla de particiones antes de dar el fallo por resuelto.

## Estado actual (2026 12 21)
- F8-I08 CERRADA (PRs #175–#181 mergeados): el simulador contaba la pausa mal (periodo de INICIO a INICIO en `juegoDirector.js`); los aparatos cumplieron el contrato (Mega 500,01 ms / ESP32 500,00 ms con pausa 500 ms). Conclusión: no hace falta tabla de velocidades por plataforma.
- `pausas.externo` eliminado; la pausa del cartucho pasa a `tiempo.base` (GWC Bloque 1 campo 00; campo 01 reservado sin leer; tamaño y versión GWC intactos). JSON GWI/GWB: `tiempo: { base }`.
- `pruebas/pruebasTiempo.js`: prueba TI (antes T1), incluida en la orden `todas`; criterio de error medio al 2 %.
- `GW_BUILD` sigue en 9, pero #179/#180 tocaron firmware (`cartucho.cpp`, `director.cpp`, `tablas.h`) → pendiente decidir build 10.
- F10-I02 HECHA: `index.html` renombrado a `generadorGW.html`; la pestaña Fábrica solo se muestra con `?gen`. Suites `director` y `generales` en verde. LaTeX F10-I02–I08 redactados; I03–I04 tienen código añadido y I05–I08 pendientes.

## Regla de entrega (opción C, acordada 2026 12 20)
- NUNCA añadir commits a la rama de un PR ya mergeado: al mergear y descargar, los commits nuevos quedaban inaccesibles (pasó con #180).
- Cada cambio nuevo se entrega en un PR NUEVO basado en el `main` actualizado; los PR se abren listos para revisión para que el usuario los mergee y descargue.

## Pendientes para retomar
- F8-I08: decidir retirar/marcar resueltos los `%%DIARIO` de F08-I08 (líneas 117 y 147); registrar el jitter del simulador en la consola del test (hoy solo error/desvío); el trabajo/tick del «después del fix» en la tabla LaTeX repite el valor del antes (no medido por separado); recompilar `iteraciones.pdf`.
- Firmware: decidir build 10 + entrada en `Builds.md` y recompilar/subir a Mega y ESP.
- F10-I04: código de la marca NVS añadido (CRC y tamaño contrastados con la cabecera, recálculo y actualización si difieren, incluso tras `esptool`); compilación PlatformIO y validación en aparato pendientes.
- I99: PC2 (velocidad base por plataforma) contradice la conclusión de F8-I08 → cerrar o aparcar; PF1 suites S1–S7 y prueba D13 por verificar; PG memoria (borrador a tutores 2026 12 17) pendiente de revisión; `%%DIARIO` históricos abiertos en F01-I02:212, F01-I06:263, F07-I13:99 y F07-I16:271.
- Fase 10: I03 tiene la exportación GWC y el límite de la partición ESP32 implementados; el HEX pasa a I05 si se adopta la región Mega. I04 tiene el código de firmware añadido, pendiente de compilación y aparato. Antes de I06 hay que decidir 1–2 configuraciones oficiales por placa (pantalla y pines). I07 retirará `sistemas_externos_fuentes/` y los manifiestos GWM, conservando `sistemas_externos/`; I08 validará en Windows limpio.
- Revisión F10: el rótulo «Fábrica» ya está implementado, manteniendo `generadorGW.html`; ejecutar `Lanzar.bat todas` completo antes del cierre. I06 incluirá el aviso SmartScreen/Antivirus y, si es sencillo, el arrastre de `.gwc`/`.hex`.
