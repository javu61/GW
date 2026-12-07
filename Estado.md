# Estado del proyecto — resumen de conversación

* Actualizado: 2026 12 07 (main de GW = `ea63433`, mezclado el PR #106).
* Propósito: referencia para retomar el trabajo en una sesión nueva. Toda la comunicación en español.

## 1. Objetivos y prioridades

El usuario (JoseAntonio, hispanohablante) desarrolla **GW** (`javu61/GW`): el Designer/simulador web (JavaScript vanilla, sin framework) de máquinas ESP32/Mega con cartuchos GWI/GWB/GWC/GWS y manifiestos GWM, + los LaTeX de la memoria (directorios `designer/`, `sistemas_externos/` (proyecto PlatformIO único), `pruebas/`, `GW Iteraciones/capitulos/`, `GW Memoria/capitulos/`).

**GWme RETIRADO (2026 12 02)**: todo el firmware vive en GW; el repositorio queda como historial. Primero fue `plantillas/` y desde F6-I19 la familia `sistemas_externos*`.

El usuario trabaja en Windows (2 máquinas), usa VSC + PlatformIO, y **mezcla los PRs de GitHub muy rápido** (riesgo de carrera: si un PR se mezcla con menos commits de los previstos, recuperar los que faltan con `cherry-pick` en un PR nuevo; ya pasó con #103→#104 y #105→#106). Commits propios estilo «2026 12 07 X». Convención crítica: **AVISAR claramente cuando un PR esté completo**, y avisar si va a entrar algo más.

## 2. Estado exacto

### GW (main = `ea63433`, 2026 12 07)

* **Fase 6 avanzada hasta I19** (PRs mezclados hasta el #106). Iteraciones cerradas:
  * I01–I15: Mega y ESP32 (estrategia), prueba gráfica, pestaña Generador, primera prueba del Mega, lectura del GWC, prueba del paracaidista, base común y capa de plataforma (UN proyecto PlatformIO con cuatro entornos), motor gráfico del Mega, director, motor de estados (I/II), traducción del JavaScript al C++, pantalla de comprobación, bucle del juego.
  * I16/I17: cierre del Mega — traza de equivalencia simulador/Mega (entorno `traza-mega` + `pruebas/compararTraza.py`) y nombre del juego en el GWC (13 bytes en el Bloque 0; función estricta `_bytesDeNombre` del usuario). **El Mega queda CERRADO (PA01–PA05); solo falta EJECUTAR la traza en el aparato** (`pio run -e traza-mega -t upload`, guardar la serie y lanzar `compararTraza.py`).
  * I18 «Cambiar imágenes del cartucho» (cerrada y probada): img_f/img_s en caliente — cambiar el fondo o la portada NO limpia segmentos ni autoría; cambiar img_s SÍ reconstruye el cartucho. Cierre del formato del Bloque 5 (ver §4).
  * I19 «Los manifiestos de sistemas externos» (mezclada en #104/#105/#106):
    * `plantillas/` → **`sistemas_externos/`** (proyecto PlatformIO completo; los manifiestos *.json viven en su raíz) + `sistemas_externos_fuentes/` (destino de los ZIP) y `sistemas_externos_binarios/` (creado y vacío, pendiente).
    * Manifiestos con `tipo: "GWM"`, `version: 1`; campos destino (mega/esp), etapa (prueba/completa), gwc (h/GWC), fondo (SIEMPRE explícito 0–3, SIN `*`), formatoGWC (GWC1), ficheros (rutas relativas CON atributos junto al nombre: `+` antes = obligatorio, `origen >> destino` renombra en el ZIP; sin `+` = opcional).
    * Pestaña Generador en DOS PARTES INDEPENDIENTES: arriba «Manifiestos» (**Cargar directorio** lee los .json del directorio, solo GWM/1, aviso informativo si no hay ninguno; **Generar Programa** empaqueta ficheros del manifiesto + datos en UN ZIP; **Generar .h** solo el gwc.h) y abajo «Manifiesto nuevo» (4 selectores + **Generar manifiesto**, que NO necesita directorio: listas fijas; con directorio comprueba existencia y descubre `src/carga_sd/`; todas las entradas derivadas con `+`).
    * Al generar el ZIP manda el fondo del manifiesto; el selector «Fondo» queda libre para Generar .h y para el manifiesto nuevo (que graba el valor del selector).
  * **Orden vigente del capítulo F06**: I18 imágenes, I19 manifiestos, I20 «Incluir la imagen de fondo» (LaTeX, pendiente), I21 «La imagen de fondo en JavaScript» (pendiente). I91/I92: fondo y sprites en el ESP32 (LaTeX).
* **Designer**: `baseGenerador.js` (Generador GWM), `equivalenciaGWC.js` (cotejo/traza), `baseDirector.js` (hub, `_comprobarSalud` con `btnGeneradorLista`/`carpetaGenerador`), `baseSetup.js`, `baseFicha.js`.
* **Pruebas**: 7 suites (`motor`, `director`, `editor`, `generales`, `gwi_gwc`, `teclas` + `todas`) lanzables con `pruebas/Lanzar.bat` (Playwright) o botón con GW_DEBUG. El usuario las corre en su máquina.

## 3. Hardware y entorno

* Mega 2560 + ESP32 DevKit clásico (módulo ESP32-WROOM-32, sin USB-JTAG; debug por breakpoints requeriría ESP-PROG ~10 €, decisión futura).
* VSC + PlatformIO clásico para el Mega (`atmelavr`) y pioarduino para el ESP32 (core 3.x), como dice la Memoria C4. Monitor serie: 115200.
* El código del firmware NO se convierte a .ino: vive en `src/*.cpp`. El COM depende del chip USB-serial de la placa, no del conector.

## 4. Decisiones técnicas clave (vigentes)

* **Formato GWC**: cabecera 14 bytes = "GWC" + '1' + `#HHHH#` (CRC-16/CCITT-FALSE del cuerpo, hex MAYÚSCULAS en bytes 5-8) + u32 LE del tamaño total. Bloques tipo(1)+u32 LE tamaño+contenido. Tipos: 0 Datos Generales (36 bytes), 1 Configuración (16 = 8×u16), 2 Sprites, 3 Segmentos (32 bytes), 4 Secuencias (6 bytes, SOLO 5 segmentos), 5 Fondo. NULO = 0xFF/0xFFFF/0xFFFFFFFF. Todo LE.
* **Bloque 5 formato NUEVO (F6-I18)**: bloque = tipo(1)=5 + tamaño total(4) + contenido = formato(1) + tamaño de datos(4) + [Colores(2) + Paleta(2×n), solo en 2 y 3] + Imagen. SIN ancho/alto (los manda el Bloque 0). Códigos: 1 RGB565 crudo (2 bytes/px, BYTE ALTO PRIMERO), 2 paleta 8 bits, 3 paleta 4 bits (nibble alto primero), 10 PNG solo simulador. Cuenta de colores sobre RGB565 YA escalado; canal alfa bloqueante; `imageSmoothingEnabled=false`. Los GWC con fondo del formato viejo hay que regenerarlos.
* **GWC con datos y fondo YA ESCALADOS**; el GWI mantiene el origen sin escalar; el emulador reescala al vuelo.
* **El manifiesto GWM es la única fuente** del Generador: a los manifiestos no los toca el JavaScript.
* **Contrato del motor gráfico (I15)**: `grafIniciar` rellena la pantalla con el color de fondo SIN tocar las marcas de los segmentos; nada que limpie marcas después de `meIniciar`. El `grafIniciar` del ESP32 (fondo + compositor) debe cumplir el mismo contrato.
* **Núcleo sin `#if` de placa**: la elección de placa/programa/carga vive en el `platformio.ini` (cuatro entornos).

## 5. Lecciones y convenciones de trabajo

* **Edición de ficheros**: `search_replace` puede fallar con —, «», Ú, ñ → usar Python vía bash heredoc (`<<'PYEOF'`) con `io.open(..., encoding='utf-8', newline='')` y asserts `count==1`. **Verificar SIEMPRE después con** `grep -n 'u00[0-9a-f]'` (escapes literales) y `grep -c $'\r'` (= 0). Ficheros LF siempre.
* **LaTeX**: el preámbulo de `iteraciones.tex` NO tiene `\usepackage[T1]{fontenc}` → un `>` literal en `\texttt` renderiza mal en OT1; usar `\textgreater{}`. `\#` para #. Labels `sec:F6Ixx*` sin duplicados.
* **Arnés jsdom del sandbox**: `/tmp/suites_jsdom.js` + `/tmp/pw/node_modules` (jsdom, @napi-rs/canvas); se pierde al reiniciar el sandbox y se recrea con `npm i jsdom @napi-rs/canvas` en /tmp/pw. Ejecutar: `cd /tmp && NODE_PATH=/tmp/pw/node_modules IDS=director node /tmp/suites_jsdom.js`. Fallos conocidos NO regresiones: `editor` (necesita interiores) y `gwi_gwc/equivalencia`+`equivalenciaVariante` «sin datos» (necesitan Chromium; los corre el usuario con COMPLETO=1).
* **Patrón espía de descargas**: sustituir `basePack.guardarPACK` (construir con `construirPACK` y capturar el Blob) o `basePack.descargarBlob`, restaurar en `finally`. D13 simula el directorio con Files reales + `webkitRelativePath` y `U.cargarEn('carpetaGenerador', ficheros, 2500)`.
* **Convención de entrega GW**: ramas `vibe/<slug>-ecacd2`, PRs borrador, título/cuerpo con HEREDOC (`--title "$(cat /tmp/pr-title.txt)" --body-file /tmp/pr-body.md`, delimitadores `__PR_TITLE_ecacd2__`/`__PR_BODY_ecacd2__`), commits en español sin acentos estilo «Fase 6: ... (F6-Ixx)», `git -c commit.gpgsign=false commit`. `gh` CLI autenticado.
* **Carrera de mezcla**: si el usuario mezcla un PR antes de que se suban todos los commits, NO empujar a la rama del PR cerrado: cherry-pick de los que faltan sobre main en rama nueva + PR.

## 6. Temas pendientes

1. **I20/I21**: la imagen de fondo (LaTeX y JavaScript) — el usuario dijo que quiere cambiar cosas en ellas; esperar su revisión.
2. **Los 6 manifiestos de `sistemas_externos/`** llevan `"fondo": "0"` provisional: regenerarlos con «Generar manifiesto» o editarlos (el de Mega con paleta de 4 colores querrá `"fondo": "3"`).
3. **Traza PA04 en el aparato** (cierra el Mega del todo).
4. **`sistemas_externos_binarios/`** vacío: llenarlo es tarea de una iteración futura (compilado directo al aparato).
5. **ESP32 (PB02+ de I99)**: circuito, `grafIniciar` con fondo y compositor, Etapa Completa, cartuchos en la SD. I99-Temas Pendientes.tex lo lleva el usuario.