# Estado del proyecto — resumen de conversación

* Actualizado: 2026 12 12 (**Cierre sin aparato de F8-I04/I05**: fix de cargaByte (`pgm_read_ptr`), banco de compilacion del sandbox con las 8 combinaciones y `traza-esp32` en menu.bat; PR #134). Antes: 2026 12 11 (**REORGANIZACIÓN DE FASES APLICADA** — commits «2026 12 11 Reorganizar Fases 1–4» y PRs #129 y #131 mezclados). Fase 6 = instalación del entorno en el PC; Fase 7 = desarrollo para el Mega (**CERRADA del todo**, incluida la vía SD); Fase 8 = desarrollo para el ESP32 (**en curso**, I01 probado en el aparato y medido, I04 en marcha); Fase 9 = selector de cartuchos; Fase 10 = ampliaciones y mejoras).
* Propósito: referencia para retomar el trabajo en una sesión nueva. Toda la comunicación en español.

## 0. Renumeración de fases (2026 12 11)

El diario pasó de «Fase 6 = sistema externo completo» a una fase por objetivo. Equivalencias (número viejo F6-Ixx → nuevo):

| Viejo (F6) | Nuevo | Contenido |
|---|---|---|
| I01–I03 | F6-I01–I03 | Estrategia Mega/ESP, análisis de la prueba gráfica, pestaña Generador |
| I04 | F6-I04 | Instalación en el PC (entorno listo para trabajar en sistemas externos) |
| I05–I25 | F7-I01–I23 | Todo el desarrollo del Mega (desplazamiento de -4; ver detalle abajo) |
| I91 | F8-I92 | Fondo y sprites en el ESP32 (diseño del compositor) NUMERO PROVISIONAL |
| I92 | F8-I93 | Prueba de fondo y segmento móvil NUMERO PROVISIONAL |
| — | F8-I01 | La puesta en marcha del ESP32 (placa, entorno, pantalla ILI9341 en el aparato y anexo A04; PR #129) |
| — | F9-I01 | Selector de cartuchos desde la SD (prevista) |
| — | F10 | Ampliaciones y mejoras (MB/MC; el selector aparece aquí como idea y en F9 como desarrollo) |

Desplazamiento exacto viejo → nuevo dentro del Mega: I05→01, I06→02, I07→03, I08→04, I09→05, I10→06, I11→07, I12→08, I13→09, I14→10, I15→11, I16→12 (cierre), I17→13 (nombre en el GWC), I18→14 (cambiar imágenes), I19→15 (manifiestos), I20→16 (incluir fondo), I21→17 (fondo en JavaScript), I22→18 (conversión y vuelta del fondo), I23+I24 viejos unidos por el usuario → F7-I19 (Solucionando problemas), I24 nueva (bats) → F7-I20, F7-I21 nueva (número de build), I25→22 (cartucho desde la SD), F7-I23 nueva (binario del motor). Los labels LaTeX siguen siendo sec:F6Ixx* en los ficheros movidos (así quedaron); NO renombrarlos de momento.

## 1. Objetivos y prioridades

El usuario (JoseAntonio, hispanohablante) desarrolla **GW** (`javu61/GW`): el Designer/simulador web (JavaScript vanilla, sin framework) de máquinas ESP32/Mega con cartuchos GWI/GWB/GWC/GWS y manifiestos GWM, + los LaTeX de la memoria (directorios `designer/`, `sistemas_externos/` (proyecto PlatformIO único), `pruebas/`, `GW Iteraciones/capitulos/`, `GW Memoria/capitulos/`).

**GWme RETIRADO (2026 12 02)**: todo el firmware vive en GW; el repositorio queda como historial.

Fases vigentes: F1 editor, F2 motor gráfico, F3 motor de estados, F4 director (simulador completo), F5 cartucho compacto y generador, F6 instalación en el PC, F7 Mega (**cerrada**), F8 ESP32 (**en curso, frente actual**), F9 selector de cartuchos, F10 ampliaciones y mejoras.

El usuario trabaja en Windows (2 máquinas), usa VSC + PlatformIO, y **mezcla los PRs de GitHub muy rápido** (riesgo de carrera: ya ha pasado MUCHAS veces — #103→#104, #105→#106, #108, #111→#112 —). Si un PR se mezcla con menos commits de los previstos, recuperar los que faltan con `cherry-pick` sobre main actualizado en rama nueva + PR; NUNCA empujar a la rama del PR cerrado. Commits propios estilo «2026 12 11 X». Convención crítica: **AVISAR claramente cuando un PR esté completo**, y avisar si va a entrar algo más.

## 2. Estado exacto

### GW (main = `00d6507`, 2026 12 12; PRs mezclados hasta el #133)

* **Fase 6 (instalación en el PC)**: I01–I04 cerradas. El sistema entero (Designer + `sistemas_externos/` PlatformIO + pruebas + LaTeX) instalado y operativo en el PC del usuario.
* **Fase 7 (Mega): CERRADA DEL TODO.**
  * F7-I01..I11: primera prueba gráfica, lectura del GWC, paracaidista, base común y capa de plataforma (UN proyecto PlatformIO con cuatro entornos), motor gráfico, director, motor de estados (I/II), traducción JS→C++, pantalla de comprobación, bucle del juego.
  * F7-I12/I13: cierre del Mega — traza de equivalencia simulador/Mega (`traza-mega` + `pruebas/compararTraza.py`) y nombre del juego en el GWC (13 bytes en el Bloque 0). **Traza PA04 EJECUTADA en el aparato**: el `dirTick()` del C++ tiene puerta de reloj y el primer tick de partida se salta (el CLS tarda menos que la pausa), de ahí el desfase de 1 tick del volcado; los motores C++ y JS son equivalentes. El usuario lo documentó él mismo en el LaTeX. NO tocar main.cpp ni el director.
  * F7-I14..I18: imágenes en caliente, manifiestos GWM (pestaña Generador en dos partes, `ficheros` como objetos `{nombre, opcional?, renombrar?}`), fondo (análisis LaTeX, selector del Generador, `_montarFondo`/`_leerFondoGWC`, `procesarBloque_5` + `pintarFondo` en C++).
  * F7-I19..I23: problemas del `.h` grande (troceo en `GWC_0..N` de `GWC_TROZO` 16384 + `GWC_TROZO_DIR`, `cargaByte` lo compone), config.h viajero en el ZIP, bats `compilar.bat`/`cargar.bat`/`menu.bat`/`prueba.bat`, número de build, cartucho desde la SD (`carga_sd.cpp`, SdFat v2 SPI software, `SPI_DRIVER_SELECT=2`, `SDFAT_FILE_TYPE=1`, entorno `juego-sd-mega`, cache de sprites `GWC_CACHE_TAM` 2048, `cargaPrecachear`).
  * **PRUEBAS EN EL APARATO SUPERADAS**: fondo pintado, traza ejecutada y SD probada (8 GB FAT32, `juego.gwc` en la raíz, entorno `juego-sd-mega`; la vía GWC con SD queda cerrada). Manifiestos GWM en formato nuevo (nombre `D_E_F_C`, `descripcion`/`generar`), los 8 .json regenerados en el repo.
* **Fase 8 (ESP32): EN CURSO.**
  * **F8-I01 cerrada (PR #129/#131)**: puesta en marcha del ESP32 con la prueba de la pantalla del aparato real, ILI9341 y el anexo A04; `pantid_esp` y su bat. Medido: fillScreen 45.820 µs (0,60 µs/píxel, 8× el Mega), bus a 40 MHz confirmado (mínimo físico 0,40 µs/píxel, corre a ~2/3); ID por RDID `0x000E0` no canónico (la firma 0x9341 vive en 0xD3); Adafruit_ILI9341 confirmada; resultados anotados en el capítulo con la tabla `tab:F08I01Velocidad`.
  * **F8-I04 en curso (PR #132)**: la lectura del GWC y el paracaidista en el ESP32 (fusiona F7-I02+I03). El programa (`src/pruebas/main.cpp`) y el entorno (`pruebas-esp32`) ya existían y NO cambian (la noticia de la iteración); solo comentarios del esqueleto (`src/esp/plataforma_esp.cpp`, `grafico_esp.cpp`), `gws.h` (MISO cableado al GPIO 19, A04) y cabecera de `platformio.ini` (10 entornos). Capítulo nuevo `F08-I04` (label `sec:F08I04`; I02/I03 quedan reservados por los diseños, hoy en los ficheros provisionales I92/I93). README: línea de `sistemas_externos_binarios/` actualizada a la convención F7-I23 (binarios/ junto al .bat + estante manual). **CERRADO SIN APARATO (PR #134)**: `cargaByte()` leia el puntero de trozo con `pgm_read_word` (16 bits; en el ESP32 los punteros son de 32 y la direccion truncada habria roto la validacion del GWC al arrancar) → `pgm_read_ptr`, portable sin #if (F8-I04). **Banco de compilacion del sandbox**: las 8 combinaciones (3 ESP32 + 5 Mega) COMPILAN Y ENLAZAN con stubs de g++ (ver leccion 5). PENDIENTE: solo la prueba en el aparato (`pio run -e pruebas-esp32 -t upload`) y anotar resultados en el capitulo (referencia Mega: 72 µs minimo, 7.084 bytes de RAM).
  * **F8-I05 CERRADO SIN APARATO (PR #134)**: el entorno `traza-esp32` ya estaba en `platformio.ini`; `menu.bat` lo ofrece (opcion 8, compilar/subir/monitor) y lo deduce bien por las carpetas de `src/` (sin el ajuste decia `traza-mega` con fuentes del ESP). Los programas (`src/traza`, `src/juego`, `src/pruebas`) y el nucleo compilan y enlazan sin tocar nada. PENDIENTE: cablear los cinco botones (GPIO 32, 33, 25, 26, 27), `pio run -e juego-esp32 -t upload` (pantalla de comprobacion + juego) y la traza (`pio run -e traza-esp32 -t upload` + `pruebas/compararTraza.py` contra `pruebas/traza_parachute.json`, con el desfase del primer tick esperado).
  * **Plan de la fase 8 cerrado (PR #132)**: tabla `tab:F08Plan` en la introducción de `F08.tex` con la equivalencia Mega↔ESP: I04=F7-I02+I03; **I05=F7-I04..I16** (núcleo y motores, código común, solo diferencias documentadas + traza con entorno nuevo `traza-esp32`, capítulo escrito); **I06=F7-I17+I18** (el fondo: solo portar `pintarFondo`; RGB565 nativo, SIN RGB888 — decisión: duplicaría bytes sin beneficio en el ILI9341); **I07=F7-I19..I23** (bats, build, SD, esptool, manifiestos). **I92/I93 (compositor) quedan como POSIBILIDAD** (diseño conservado, no necesario con las medidas). Bloque de comentarios del plan en `F08.tex` actualizado.
  * **SD del módulo TFT**: el módulo trae ranura microSD con 4 pines (CS, MOSI, MISO, SCK), pines POR SOLDAR. Comparte bus SPI con la pantalla; CS propuesto GPIO 13 (a fijar al soldar). Conexiones al final del README; confirmación definitiva en el A04.
  * F8-I92/I93 movidas del viejo F6 (diseño del compositor y prueba de fondo y segmento móvil).
  * Plan de la fase (comentarios de `F08.tex`), bloques: A plataforma (puesta en marcha, plataforma y botones/pines del gws.h), B cartucho (flash mapeada, tabla de particiones, CRC y volcado por serie; lectura del GWC con `cartucho.cpp` común), C motor gráfico (ST7789 por SPI, tiras, compositor de rectángulos sucios, fondo RGB565, rendimiento), D juego (núcleo común con `juego-esp32`, traza de equivalencia, juego completo con fondo), E herramientas y cierre (SD con la ranura TF, manifiestos y Generador, binario con esptool, cierre).
  * OJO: los entornos ESP32 con SD de los manifiestos `esp_*_gwc` son declarativos hasta que exista la iteración de carga SD del ESP32.
* **Designer**: `baseCartucho.js` (`_montarFondo` ~2381, `_leerFondoGWC` ~2912, `generarGWC(...)` expone `colorFondo`, `estadistica` ~2581), `baseGenerador.js` (Generador GWM), `equivalenciaGWC.js`, `baseDirector.js`, `baseSetup.js`, `baseFicha.js`.
* **Pruebas**: 7 suites (`motor`, `director`, `editor`, `generales`, `gwi_gwc`, `teclas` + `todas`) con `pruebas/Lanzar.bat` (Playwright) o botón con GW_DEBUG. Fallos conocidos NO regresiones: `editor` (2, necesita interiores); `gwi_gwc` necesita Chromium (COMPLETO=1). Cambios del usuario «2026 12 10 B/C»: panel de pruebas en dos columnas (grid+subgrid) e IDs `pd01..pd14`; D5 autocontenida (`btnLimpiarCarga`, destructive) y arnés jsdom vuelve a mezclar grupos (`IDS=generales,director`: 150 OK / 0 fallos).

## 3. Hardware y entorno

* Mega 2560 (cerrado) y ESP32 DevKit clásico (módulo ESP32-WROOM-32, sin USB-JTAG; debug por breakpoints requeriría ESP-PROG ~10 €, decisión futura).
* VSC + PlatformIO clásico para el Mega (`atmelavr`) y pioarduino para el ESP32 (core 3.x). Monitor serie: 115200. El COM depende del chip USB-serial, no del conector.
* El código del firmware NO se convierte a .ino: vive en `src/*.cpp`.
* **PlatformIO NO está disponible en el sandbox**: el C++ se revisa a mano/banco; compila y sube el usuario (`pio run -e <entorno> -t upload`).

## 4. Decisiones técnicas clave (vigentes)

* **Formato GWC**: cabecera 14 bytes = "GWC" + '1' + `#HHHH#` (CRC-16/CCITT-FALSE del cuerpo, hex MAYÚSCULAS) + u32 LE del tamaño. Bloques tipo(1)+u32 LE tamaño+contenido. Tipos: 0 Datos Generales (49, nombre de 13 bytes al inicio), 1 Configuración (16), 2 Sprites, 3 Segmentos (32), 4 Secuencias (6, SOLO 5 segmentos), 5 Fondo. NULO = 0xFF/0xFFFF/0xFFFFFFFF. Todo LE.
* **Bloque 5 formato nuevo (F7-I14/I16)**: tipo(1)=5 + tamaño total(4) + formato(1) + tamaño de datos(4, SOLO la imagen) + [Colores(2) + Paleta(2×n) solo en 2 y 3] + Imagen. SIN ancho/alto (los manda el Bloque 0). Códigos: 1 RGB565 crudo (byte alto primero), 2 paleta 8 bits, 3 paleta 4 bits (nibble alto primero, cadena continua), 10 PNG solo simulador. `((R8 & 0xF8) << 8) | ((G8 & 0xFC) << 3) | (B8 >> 3)`. Alfa bloqueante; `imageSmoothingEnabled=false`. Los GWC con fondo del formato viejo hay que regenerarlos.
* **Fondo en el Mega (F7-I18)**: `procesarBloque_5` (núcleo común, diferida) rellena `FondoCartucho {presente, formato, dirDatos, tamDatos, numColores, paleta[256]}`; la imagen queda en la flash/SD y se lee con `byteEn`; la paleta va a RAM en words. `pintarFondo` pinta por filas con buffer de una fila y `setAddrWindow`+`pushColors`; `grafIniciar` lo llama tras `fillScreen` y antes de la primera marca (`escenaLista`). `FONDO_ANCHO_MAX` es del aparato (#ifndef, respaldo 320).
* **Límites del Mega**: `pgm_read_byte` 16 bits → 64 KB; objeto PROGMEM grande → troceo del .h (F7-I19). El .h es TEXTO: en flash ocupa `GWC_TAM`, no el tamaño del fichero.
* **GWC con datos y fondo YA ESCALADOS**; el GWI mantiene el origen sin escalar; el emulador reescala al vuelo.
* **El manifiesto GWM es la única fuente del Generador**: `{tipo:'GWM', version:1, descripcion, destino, generar:'prueba'|'juego', gwc:'h'|'GWC', fondo:'0'..'3', formatoGWC:'GWC1', ficheros:[{nombre, opcional?, renombrar?}]}`; nombre `destino_generar_fondo_gwc.json`; lector ESTRICTO sin tolerancia del formato viejo; `compilar.bat`/`cargar.bat` en la BASE común.
* **Contrato del motor gráfico (F7-I11)**: `grafIniciar` rellena la pantalla con el color de fondo SIN tocar las marcas; nada que limpie marcas después de `meIniciar`. El `grafIniciar` del ESP32 debe cumplir el mismo contrato.
* **Núcleo sin #if de placa**: la elección de placa/programa/carga vive en el `platformio.ini`.

## 5. Lecciones y convenciones de trabajo

* **Edición de ficheros**: `search_replace` puede fallar con —, «», Ú, ñ → usar Python vía bash heredoc con `io.open(..., encoding='utf-8', newline='')` y asserts `count==1`, acentos UTF-8 LITERALES. Verificar después con `grep -n 'u00[0-9a-f]'` (rc=1) y `grep -c $'\r'` (= 0). Ficheros LF siempre.
* **LaTeX**: el preámbulo de `iteraciones.tex` NO tiene `\usepackage[T1]{fontenc}` → un `>` literal en `\texttt` renderiza mal; usar `\textgreater{}`. `\#` para #. Labels `sec:F6Ixx*` sin duplicados (los movidos a F7/F8 conservan su label). Listados con `lstlisting` (frame=single, breaklines); el usuario reindenta a tabuladores.
* **Arnés jsdom del sandbox**: `/tmp/suites_jsdom.js` + `/tmp/pw/node_modules` (jsdom, @napi-rs/canvas); /tmp SE BORRA entre sesiones. `cd /tmp && NODE_PATH=/tmp/pw/node_modules IDS=director node /tmp/suites_jsdom.js`. D5 autocontenida permite mezclar grupos.
* **Banco de pruebas C++ del sandbox** (sin pio): stubs de `Arduino.h`, `avr/pgmspace.h`, `SPI.h`, `Adafruit_GFX.h`, `Adafruit_ILI9341.h`, `MCUFRIEND_kbv.h` y `SdFat.h` + `globals.cpp` (Serial/ESP/SPI y `__brkval`/`__heap_start` del AVR), en `/tmp/banco_esp/` (SE BORRA entre sesiones; reconstruir). Compila y **ENLAZA** las 8 combinaciones (pruebas/juego/traza x esp32/mega + la via SD), no solo `-fsyntax-only`: el enlazado caza funciones que una capa declara y otra no define. Con el bug del `pgm_read_word` del puntero de trozo lo demuestra: compilaba y en el aparato habria fallado.
* **Patrón espía de descargas**: sustituir `basePack.guardarPACK` o `basePack.descargarBlob`, restaurar en `finally`. D13 simula el directorio con Files reales + `webkitRelativePath` y `U.cargarEn('carpetaGenerador', ficheros, 2500)`.
* **Convención de entrega GW**: ramas `vibe/<slug>-ecacd2`, PRs borrador, commits en español sin acentos estilo «Fase N: ... (FN-Ixx)». `gh` CLI autenticado.
* **Carrera de mezcla (5 veces)**: si el usuario mezcla un PR antes de que se suban todos los commits, NO empujar a la rama del PR cerrado: cherry-pick sobre main actualizado en rama nueva + PR nuevo, y avisar siempre «PR COMPLETO».

## 6. Temas pendientes (en orden propuesto)

1. **Fase 8, ESP32 (frente actual)**: I04 e I05 CERRADAS SIN APARATO (codigo, bats y capitulos; PR #134) — pendiente SOLO la prueba real en el aparato (I04: `pruebas-esp32` + medidas; I05: botones cableados, `juego-esp32` y traza con `compararTraza.py`); despues I06 (fondo) e I07 (herramientas: estante .bin con esptool, elegirYsubir para ESP, SD de la ranura), segun el plan de `F08.tex`: A plataforma (botones/pines del gws.h, evitando GPIO reservados; el táctil fuera), B cartucho en la flash mapeada (tabla de particiones, CRC, volcado por serie; `cartucho.cpp` común), C motor gráfico (ST7789 por SPI, compositor de rectángulos sucios, fondo RGB565, rendimiento), D juego (`juego-esp32`, traza de equivalencia, juego completo con fondo), E herramientas y cierre (SD con la ranura TF, manifiestos, binario con esptool).
2. **F8-I92, sección de análisis** (`sec:F6I91Analisis`) al formato nuevo del Bloque 5: documental.
3. **Fase 9**: selector de cartuchos desde la SD (F9-I01).
4. **Fase 10**: ampliaciones y mejoras (MB/MC de `F10.tex`); las de Bloque B empezando por MB02 (ZIP conjunto GWC + emulador).
5. `sistemas_externos_binarios/`: ver si se hace algo más de lo actual.
