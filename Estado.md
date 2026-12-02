# Estado del proyecto — resumen de conversación

* Actualizado: 2026 12 02 (main de GW = `aa6c604` y siguientes; **GWme RETIRADO** ese mismo día: todo el firmware vive en GW).
* Propósito: referencia para retomar el trabajo en una sesión nueva. Toda la comunicación en español.

## 1. Objetivos y prioridades

El usuario (JoseAntonio, hispanohablante) desarrolla dos repositorios:

* **GW** (`javu61/GW`): el Designer/simulador web (JavaScript vanilla, sin framework) de máquinas ESP32/Mega con cartuchos GWI/GWB/GWC/GWS, + los LaTeX de la memoria (directorios `designer/`, `plantillas/` (firmware), `pruebas/`, `GW Iteraciones/capitulos/`, `GW Memoria/capitulos/`). El usuario edita los LaTeX él; el agente solo los de iteraciones nuevas cuando se pide.
* **GWme** (`javu61/GWme`): **RETIRADO (2026 12 02)**. El usuario dejó de usarlo y lo ha integrado todo en GW: el firmware vive en `plantillas/` (un único proyecto PlatformIO con cuatro entornos). El repositorio queda como historial (PRs #1 y #2). El Generador sigue leyendo el `manifest.json` de la carpeta de plantilla que el usuario elija, pero ya no hay repositorio de plantillas.

El usuario trabaja en Windows (2 máquinas), usa VSC + PlatformIO, y mezcla los PRs de GitHub muy rápido y los baja a local (a veces necesita recordatorios de sincronización: `git fetch origin --prune`, `git reset --hard origin/main`; un PR NO mezclado no baja con `git pull`).

## 2. Estado exacto

### GW (main = `8cd209c`, «2026 12 02 C»)

* **Fase 6 avanzada hasta I15** (PRs mezclados hasta el #84). Iteraciones cerradas:
  * I03: pestaña «Generador» (tras Simulador) con selectores Destino (Mega/ESP), Etapa (Prueba/Completa) y **GWC (h/GWC)**; botón Generar en la barra superior (`btnGeneradorGenerar`, dentro de `#vistaGenerador`).
  * I04→I03 «corrección de rumbo»: **el Generador YA NO escribe código, EMPAQUETA**. Pulsar Generar abre el selector de CARPETA (webkitdirectory, funciona en file://); el usuario elige la carpeta de la plantilla y el Generador lee el `manifest.json` de su raíz (única fuente: destino, etapa, valor GWC que sirve `h`/`GWC`, `formatoGWC`, lista `ficheros`; admite «sinContenido» con motivo). Empaqueta plantilla + datos en UN ZIP `<cartucho>_<carpeta>.zip` vía `basePack.guardarPACK`: `include/gwc.h` (GWC completo PROGMEM, SIN bloque 5 — la prueba va con fondo liso) o `data/gwc.gwc` binario según el selector, y `include/config.h` (Secuencia como constante, ticks, pausa, pantalla: ID y rotación).
  * I05: primera prueba del Mega (paracaidista). I06: lectura del GWC en el Mega (tablas ajustadas, estados explícitos, mínimo histórico de RAM). I07: la prueba del paracaidista (Secuencia de caída, PAUSA_MS 100). I08: base común y capa de plataforma (un solo proyecto PlatformIO en `plantillas/` con CUATRO entornos: `pruebas-mega`, `pruebas-esp32`, `juego-mega`, `juego-esp32`; `build_src_filter` por carpetas `src/nucleo|mega|esp|carga_h|pruebas|juego`, sin `#if` de placa). I09: motor gráfico del Mega (`grafico_mega.cpp`, tras `grafSegmento`). I10: director en código (reloj, cola de pulsaciones, PRNG y rutas; Bloque 1 del GWC y `gws.h` en la plataforma). I11: motor de estados (I) — jugador y rutas; Bloque 3 completo en el parser; andamiaje de la Secuencia retirado. I12: motor de estados (II) — contar y terminar; rearranque del fin de partida borra la pantalla entera. I13: la traducción del JavaScript al C++, tres funciones en paralelo (de `verbatim` a `lstlisting`). I14: pantalla de comprobación del aparato en código (CRC en pantalla, ajuste de velocidad); `grafIniciar` borra los textos de la comprobación al lanzar la partida.
  * **I15 (LaTeX escrito, CÓDIGO SIN EMPEZAR)**: el juego funciona pero al añadir el CLS apareció un fallo: el segundo `mgIniciar` (dentro de `dirIniciar`) borra las marcas (`cambio[]`) que `meIniciar` acaba de dejar, y la escena inicial no aparece. Solución documentada: `dirIniciar` vuelve a ser solo reloj/semilla/cola/ajuste (no toca pantalla ni segmentos); el CLS sale del director a una función `jugar()` del programa con orden fijo: `dirIniciar(0, ajuste)` → `grafIniciar()` (CLS) → `meIniciar()` (escena MARCADA) → `mgPresentar()` inmediato → bucle `dirPulsar`/`dirTick` hasta `meTerminada()`. Estructura del bucle: `setup()` (pantalla + prueba de botones) / `loop()` (`selector(); juego();`) / `juego()` (bucle: `pantallaArranque()` JUGAR/SALIR → `jugar()` → `pantallaFin()`). Desaparecen el `static bool lanzada` de `loop()` y la escucha de Start en `dirTick()`. La sección «Resultados de la prueba» de I15 está escrita SOLO para cerrar el LaTeX: el cambio NO está aplicado ni empezado.
  * I91/I92 (ESP32): fondo y sprites en el ESP32 y prueba de fondo/segmento móvil (LaTeX).
* **Designer**: ficheros nuevos `baseGenerador.js` (empaquetado por manifiesto), `baseExtractor.js`, `equivalenciaGWC.js`, `juegoDirector.js`, `juegoMotorEstados.js`, `juegoMotorGrafico.js`. El usuario lleva su propia cuenta de commits «2026 12 0x X» encima de los PRs.
* **PR #84 (I12/I14) se MANTIENE, no se retrocede** (decisión 2026 12 02): metió el CLS dentro de `dirIniciar` y es el origen del fallo que documenta I15; la implementación de I15 elimina esas líneas y corrige de raíz. Un revert reintroduciría el problema de restos en pantalla que el #84 quería arreglar.
* **Fase 5 cerrada y validada** (GWI origen sin escalar; GWC con datos+fondo YA ESCALADOS; emulador reescala al vuelo; la img_s nunca se reescala). Fase 7: notas de mejoras en LaTeX subidas por el usuario — NO tocar de momento.

### GWme — RETIRADO

* El usuario dejó de usarlo el 2026 12 02: todo el firmware está integrado en GW (`plantillas/`). No hacer más trabajo allí; el repositorio queda congelado como historial.

## 3. Hardware y entorno

* Mega 2560 + ESP32 DevKit clásico (módulo ESP32-WROOM-32, sin USB-JTAG; debug por breakpoints requeriría ESP-PROG ~10 €, decisión futura). Errores «no puede abrir COM5» en ESP32 eran los drivers del chip USB-serial (resueltos).
* VSC + PlatformIO clásico para el Mega (`atmelavr`) y pioarduino para el ESP32 (core 3.x), como dice la Memoria C4.
* El código del firmware NO se convierte a .ino: vive en `src/*.cpp`. Monitor serie: 9600 en los sketches del Generador antiguos, 115200 en `plantillas/` (`[env] monitor_speed`). El COM depende del chip USB-serial de la placa, no del conector.

## 4. Decisiones técnicas clave (vigentes)

* **Formato GWC**: cabecera 14 bytes = "GWC" + '1' + `#HHHH#` (CRC-16/CCITT-FALSE del cuerpo, hex MAYÚSCULAS en bytes 5-8) + u32 LE del tamaño total. Bloques tipo(1)+u32 LE tamaño+contenido. Tipos: 0 Datos Generales (36 bytes: estilo u8@0, ancho u16@1, alto u16@3, nSprites u8@5, nSegmentos u8@6, tieneSecuencia u8@7, RGB ColorFondo@8-10, reglas u8@11, dirs u32 LE bloques 0-5 @12/16/20/24/28/32), 1 Configuración (16 = 8×u16), 2 Sprites (tabla de direcciones + ancho/alto/filas de bits MSB-first), 3 Segmentos (registros fijos de 32 bytes), 4 Secuencias (registro 6 bytes, SOLO 5 segmentos), 5 Fondo (PNG provisional; formato definitivo RGB565/paleta pendiente, F6-I91). NULO = 0xFF/0xFFFF/0xFFFFFFFF. Todo LE.
* **GWC con datos y fondo YA ESCALADOS** (evitar trabajo en el ESP32); el GWI mantiene el origen sin escalar; el emulador reescala al vuelo.
* **Memoria/informativos (F5 final)**: GWB sin memoria; GWS solo RAM/FLASH (helper `memoriaSinUltimos`); GWI memoria + `ultimoGWC`/`ultimoGWCimg` (informativos; 0 explícito si no hay fondo); GWC sin memoria; Setup memoria editable + ocupación; ficha de Cartucho: «Último GWC» con CRC + tamaños datos/fondo.
* **El manifiesto es la única fuente** en el Generador: añadir plantillas no obliga a tocar JavaScript.
* **Contrato del motor gráfico (I15)**: `grafIniciar` rellena la pantalla con el color de fondo SIN tocar las marcas de los segmentos (`visible[]`/`cambio[]`); nada que limpie marcas puede ejecutarse después de `meIniciar`. El `grafIniciar` del ESP32 (fondo + compositor, F6-I91) debe cumplir el mismo contrato.
* **Núcleo sin `#if` de placa**: la elección de placa/programa/carga vive en el `platformio.ini` (cuatro entornos).

## 5. Lecciones y convenciones de trabajo

* **Edición de ficheros**: `search_replace` falla con —, «», Ú, ñ en estos ficheros → usar Python vía bash heredoc (`<<'PYEOF'`) con `io.open(..., encoding='utf-8', newline='')` y asserts `count==N`. **Verificar SIEMPRE después con** `grep -n 'u00[0-9a-f]' <ficheros>` (los escapes literales se cuelan; corregir con `re.sub(r'\\u([0-9a-fA-F]{4})', ...)`). `write_file` requiere `overwrite=True` y siempre `path`.
* **Finales de línea**: escribir LF (los blobs del repo son LF aunque el usuario trabaje en Windows con CRLF local).
* **Pruebas automáticas (arnés sandbox)**: `/tmp/suites_jsdom.js` → `cd /tmp && NODE_PATH=/tmp/pw/node_modules timeout 300 node suites_jsdom.js <motor|generales|teclas|director|editor|gwi_gwc>`. 6 suites; jsdom 31; http loopback 127.0.0.1:0; @napi-rs/canvas en /tmp/pw/node_modules. jsdom requestInterceptor NO funciona con `file://`. (Las suites NO se han usado desde I03/I04; el designer ha cambiado mucho desde entonces.)
* **Patrón espía de descargas** (C10 / D13): sustituir `basePack.descargarBlob` por función que captura nombre+contenido con FileReader, clic, `await U.esperar(...)`, restaurar en `finally`. Con el Generador actual hay que espiar `guardarPACK`/la descarga del ZIP.
* **Convención de entrega GW**: ramas `vibe/<slug>-a834c0`, PRs borrador, título/cuerpo con HEREDOC (`--title "$(cat /tmp/pr-title.txt)" --body-file /tmp/pr-body.md`), commit en español sin acentos estilo «Fase 6: ... (F6-Ixx)». **AVISO al usuario claramente cuando el PR esté completo** (mezcla muy rápido; si se le escapa un commit, sacar en PR nuevo con cherry-pick).
* Los commits a GWme pueden necesitar `--no-gpg-sign` (firma ssh vía gh rechazada con 403).
* `GW Iteraciones/capitulos/F06.tex` lleva los `\input` de I01–I15, I91 e I92. Labels `sec:F6Ixx*` sin duplicados. El cambio de posición de botones del designer NO se comenta en LaTeX (acordado).

## 6. Temas pendientes

PK.- Fase 6 
    PK1.- Puntos abiertos de I15 :
        PK1a.- Salir al selector con tres botones: B (7) como Salir, pulsación larga de Start (la cola solo guarda bordes de bajada) o IZQ+DER a la vez. Decisión de diseño tuya.
        PK1b.- Texto sin color de fondo: con el texto ahora al doble, las líneas que se repintan (ajuste, milisegundos) podrían superponerse en el Mega — es la señal para añadir fondo al pantallaTexto si se confirma.
        PK1c.- Reentrada de parsearCartucho: solo importa cuando exista SALIR/selector.
        PK1d.- Cartucho incompatible sin salida: se resuelve con lo anterior.
        PK1e.- Quitar la traza serie "Pulsaciones en cola".
        PK1f.- El nombre del juego en el GWC, que necesita el selector (máximo 12 caracteres). Comprobar de dónde sale hoy CARTUCHO_NOMBRE.

    PK2.- Desarrollo para el ESP32 
        PK2a.- ESP32 sin pantalla. Leer el GWC de la partición, validar el CRC y sacarlo por serie. (está en I99, revisarlo)
        PK2b.- Montar el circuito del ESP32, con placa, pantalla y botones.
        PK2c.- Formato definitivo del Bloque 5 (RGB565 o paleta) y que el Designer lo genere, con su lector en el simulador y prueba de equivalencia
        PK2d.- Primera prueba de pantalla (I91 e I92).
        PK2e.- grafIniciar del ESP32 con fondo + compositor, cumpliendo el contrato de I15 (rellenar sin tocar las marcas — el orden de jugar() ya le vale sin cambios).
        PK2f.- Que el Generador tenga plantilla válida para ESP + Prueba (hoy, solo Mega + Prueba).
        PK2g.- Los entornos esp32 de plantillas/ ya tienen esqueleto (src/esp/, ILI9341, pioarduino 55.03.313); falta la primera prueba de pantalla (I91/I92).
      

    PK3.- Etapa Completa del Generador: el selector GWC queda fijo; empaquetar la plantilla de juego (hoy juego-mega existe como entorno).


PL.- Temas Menores o aparcados

    PL1.- A03 (F5, aparcado): análisis del botón Aplicar en Setup y Cartucho.
    PL2.- Fase 7: notas en LaTeX — no tocar. ESP-PROG (~10 €): decisión futura.

PM.- Sin prisa 

  PM1.- Tema pendiente: análisis del botón Aplicar (Setup/Cartucho), aparcado de F5.

PN.- Fase 7 
  PN1.- Selector de cartuchos completo (F7-I01)
  PN2.- Etapa Completa del Generador, con plantilla de juego. Incluye el punto de I99 de generar el gwc/gwh en la carpeta GWC.

PC.- Consolidar

PC01 (nuevo): recuperar las suites Playwright S1 a S7 (sin uso desde I03/I04).
PC02 (nuevo, de I99): refactorizaciones R01 a R10, con las suites en verde.
PC03 (de I99): textos T01 a T11 y la documentación de Bloque C (PC2, PC4 y PC7 antiguos, ya renumerados).
PC04 (antes PB2): análisis de A03 (botón Aplicar), y el cosmético de basePack.js.

PD.- Memoria (nuevo)

C5 con F5 a F7, C6 Pruebas, C7 Conclusiones, anexos y referencias, y revisar C1 a C4.
Escribir C6 y C7 mientras haces PB, y enviar borrador a los tutores.

PE.- Aparcado. Fase 7, notas y ESP-PROG.