# Estado del proyecto — resumen de conversación

* Actualizado: 2026 12 10 (**DESARROLLO EN EL MEGA CERRADO DEL TODO**: fondo, traza y bats superados, el cartucho va en la SD del shield (I25, mezclado) y los manifiestos GWM estan en el formato nuevo (nombre `D_E_F_C`, claves `descripcion`/`generar`); falta la Fase 7 con el selector real).
* Propósito: referencia para retomar el trabajo en una sesión nueva. Toda la comunicación en español.

## 1. Objetivos y prioridades

El usuario (JoseAntonio, hispanohablante) desarrolla **GW** (`javu61/GW`): el Designer/simulador web
(JavaScript vanilla, sin framework) de máquinas ESP32/Mega con cartuchos GWI/GWB/GWC/GWS y
manifiestos GWM, + los LaTeX de la memoria (directorios `designer/`, `sistemas_externos/` (proyecto
PlatformIO único), `pruebas/`, `GW Iteraciones/capitulos/`, `GW Memoria/capitulos/`).

**GWme RETIRADO (2026 12 02)**: todo el firmware vive en GW; el repositorio queda como historial.
Primero fue `plantillas/` y desde F6-I19 la familia `sistemas_externos*` (`sistemas_externos/`,
`sistemas_externos_fuentes/`, `sistemas_externos_binarios/`).

El usuario trabaja en Windows (2 máquinas), usa VSC + PlatformIO, y **mezcla los PRs de GitHub muy
rápido** (riesgo de carrera: ya ha pasado CINCO veces — #103→#104, #105→#106, #108, #111→#112 —).
Si un PR se mezcla con menos commits de los previstos, recuperar los que faltan con `cherry-pick`
sobre main actualizado en rama nueva + PR; NUNCA empujar a la rama del PR cerrado. Commits propios
estilo «2026 12 08 X». Convención crítica: **AVISAR claramente cuando un PR esté completo**, y
avisar si va a entrar algo más.

## 2. Estado exacto

### GW (main = `eafedb1`, 2026 12 09)

* **Fase 6 hasta I25** (PRs mezclados hasta el #117). Resumen de iteraciones:
  * I01–I15: Mega y ESP32 (estrategia), prueba gráfica, pestaña Generador, primera prueba del Mega,
    lectura del GWC, prueba del paracaidista, base común y capa de plataforma (UN proyecto
    PlatformIO con cuatro entornos), motor gráfico del Mega, director, motor de estados (I/II),
    traducción del JavaScript al C++, pantalla de comprobación, bucle del juego.
  * I16/I17: cierre del Mega — traza de equivalencia simulador/Mega (entorno `traza-mega` +
    `pruebas/compararTraza.py`) y nombre del juego en el GWC (13 bytes en el Bloque 0).
    **El Mega queda CERRADO (PA01–PA05); falta EJECUTAR la traza en el aparato.**
  * I18 «Cambiar imágenes del cartucho» (cerrada): img_f/img_s en caliente (cambiar el fondo o la
    portada NO limpia segmentos ni autoría; cambiar img_s SÍ reconstruye). Cierre del formato del
    Bloque 5 (ver §4).
  * I19 «Los manifiestos de sistemas externos» (cerrada): `sistemas_externos/` con los manifiestos
    *.json en su raíz; pestaña Generador en DOS PARTES (arriba «Manifiestos»: Cargar directorio /
    Generar Programa / Generar .h; abajo «Manifiesto nuevo»: 4 selectores + Generar manifiesto).
    Cada entrada de `ficheros` es un OBJETO `{nombre, opcional?, renombrar?}`; sin `opcional` =
    obligatorio (falta o 0 bytes → error); `renombrar` cambia la ruta en el ZIP; `sinContenido`
    RETIRADO (PRs #108/#109).
  * I20 «Incluir la imagen de fondo» (LaTeX, REVISADA por el usuario): análisis del fondo, tabla de
    formatos, comparativo de tamaños. **Pendiente UNA frase suya del `gwc.h` («conFondo: false»,
    desactualizada) — no tocar sin su visto bueno.**
  * I21 «La imagen de fondo en JavaScript» (cerrada): selector «Fondo» del Generador (destino Mega
    solo Sin fondo o 3), `_montarFondo` (formato nuevo, alfa bloqueante, error bloqueante con el
    color más habitual), `_leerFondoGWC` (formatos 1/2/3/10), formato 10 PNG solo de lectura, grupo
    G4 reescrito.
  * I22 «La conversión del fondo y su vuelta en el Mega» (mezclada en #111/#112): LaTeX que describe
    la ida (PNG → RGB565 + paleta, con el código real de `_montarFondo`) y la vuelta (el Mega), más
    el C++ NUEVO: `FondoCartucho` en `tablas.h`, `procesarBloque_5` en `cartucho.cpp` (leído
    diferido como los bloques 2 y 3) y `pintarFondo` en `grafico_mega.cpp` (ver §4). El banco de
    pruebas del sandbox destapó el salto de fila del formato 3 (cadena continua) y el `presente`
    pegado al re-parsear; ambos corregidos. `FONDO_ANCHO_MAX` es del APARATO (#ifndef en el gws.h,
    respaldo 320).
  * I23 «El gwc.h por trozos» (F6-I23): el compilador AVR rechazaba el `.h` con fondo
    (45.800 B) con el error «variable GWC is too large» (límite de objeto PROGMEM, NO de flash).
    Solución: el Designer (`_textoH` en `baseGenerador.js`) emite el `.h` TROCEADO en arrays
    `GWC_0..N-1` de `GWC_TROZO` (16384, potencia de 2) + tabla `GWC_TROZO_DIR[]` en PROGMEM;
    el esquema existe SIEMPRE (también con 1 trozo). `cargaByte` (carga_h.cpp, el ÚNICO
    include de gwc.h) compone la memoria continua: trozo = `pgm_read_word(&GWC_TROZO_DIR[pos /
    GWC_TROZO])`, byte = `pgm_read_byte(trozo + pos % GWC_TROZO)`; en ESP32 todo es no-op.
    `include/gwc.h` del repo regenerado (7.356 B intactos). Validado en banco con el GWC real
    de 45.800 B: 45.800 lecturas, 0 diferencias; parseo y pintado completos tras el troceo.
    **Tras la I23 hay que regenerar el `.h` desde el Designer antes de compilar.**
  * I24 «El config.h que viaja en el ZIP» (F6-I24): el `_textoConfig` del Designer seguía
    emitiendo el config.h de F6-I03 (Secuencia/TICKS/ID_PANTALLA/ROTACION, SIN guard de
    inclusión) y el ZIP lo lleva SIEMPRE: al descomprimir sobre la plantilla, (a) `pruebas-mega`
    no compilaba («redefinition of ...», config.h incluido dos veces: via tablas.h y directo en
    main.cpp:13) y (b) `juego-mega` se quedaba SIN RAM (sin GWC_SPRITES_N/GWC_SEGMENTOS_N,
    tablas.h cae en el respaldo 255/255, ~3,5 KB extra en 8 KB → basura aleatoria y bloqueo).
    Arreglo: `_textoConfig` emite el config.h de la plantilla (guard + PAUSA_MS 100 + topes
    ajustados al Bloque 0; la Secuencia la manda el GWC y la pantalla el gws.h). Verificado que
    el generado para el Parachute es IDÉNTICO al include/config.h del repo. **Hay que
    REGENERAR el ZIP y descomprimirlo de nuevo antes de recompilar.**
  * **PRUEBA DEL FONDO EN EL MEGA SUPERADA** (tras la I24): el fondo se pinta bien en el
    aparato; la I22/I23/I24 quedan cerradas. El usuario unió los LaTeX I23+I24 en un solo
    capítulo suyo (hoy «F6-I23. Solucionando problemas.tex», con los labels sec:F6I24*
    dentro).
  * **TRAZA PA04 EJECUTADA en el aparato** (el usuario no tiene Python3: pasó el volcado por
    el chat; 44 ticks, Parachute, semilla 6699). Resultado del análisis: la SECUENCIA va
    1 tick detrás del simulador — el `dirTick()` del C++ tiene puerta de reloj
    (`ahora - horaUltimo < pausaVig`) y en el arranque el CLS tarda menos que la pausa, así
    que el primer tick de partida se salta; el BARCO queda en fase directa porque sus pulsos
    aterrizan un tick de juego antes. Desde ahí todo es cascada: el rescate #2 del Mega
    (= muerte #3 del simulador) parte las partidas. Los motores C++ y JS son equivalentes
    (verificados: aplicarEntrada, congelación, decidirColision, barrido en dos fases,
    secuencia, acompañantes). **El usuario lo documentó él mismo en el LaTeX del I16**
    (volcado completo + comentario del desfase). NO se toca main.cpp ni el director.
  * **I24 nueva «Compilar y cargar desde la línea de comandos»** (LaTeX): documenta los
    bats — el PIO Core de la extensión VSC
    (`%USERPROFILE%\.platformio\penv\Scripts\pio.exe` o `PLATFORMIO_CORE_DIR`), los
    genéricos `compilar.bat`/`cargar.bat` que viajan en los 6 ZIP (deducen el entorno por
    `src/`), el `menu.bat` general del repo (NO viaja) y el `prueba.bat` de la traza
    (`traza-mega`, con `monitor` opcional; NO viaja). La numeración I24 quedó libre al
    unir el usuario el I24 viejo al I23.
  * **I25 «El cartucho desde la SD»** (F6-I25): el GWC binario va en la SD del shield
    (`juego.gwc` en la raíz, nombre fijo) y se carga al arrancar — fin del «recompilar
    para cambiar de cartucho». `carga_sd.cpp` implementa el MISMO contrato de `carga.h`
    (apertura perezosa en la primera `cargaTamano()`); SPI por software de **SdFat v2** en
    los pines del shield (CS=10, MOSI=11, MISO=12, SCK=13) — el interruptor es
    `SPI_DRIVER_SELECT=2` (el `ENABLE_SOFTWARE_SPI_CLASS` es de la v1) y
    `SDFAT_FILE_TYPE=1` (FAT16/FAT32, sin exFAT), ambos via `-D` sin editar la librería.
    Dos niveles de memoria: buffer de un sector (512 B) para la carga y el fondo, y la
    **cache de sprites en RAM** (Bloque 2, `GWC_CACHE_TAM` 2048) — en partida la SD NO se
    usa, así que el «no se pueden usar a la vez» de la I08 se cumple por secuencia.
    Nuevo aviso `cargaPrecachear(dir, tam)` en `carga.h` (excepción de UNA línea en el
    núcleo, en `procesarBloque_2`); `carga_h` lo trata como no-op. Entorno nuevo
    `juego-sd-mega` (sin `carga_h`, con SdFat); `juego-mega` queda intacto como respaldo.
    `menu.bat` gana la opción 6.
  * **Manifiestos GWM con formato nuevo** (en PR): nombre de fichero `D_E_F_C` con PALABRA ENTERA y el fondo con su número
    (`mega_prueba_3_h.json`, `esp_juego_0_gwc.json`); «completa» DESAPARECE (solo prueba y juego; juego = lo que era completa,
    `src/juego/main.cpp`); clave `nombre` → `descripcion` (texto «Manifiesto para Mega, Prueba con fondo 3 cartucho h») y clave
    `etapa` → `generar` (prueba/juego); `tipo: "GWM"` igual; con tipo Juego el selector GWC queda LIBRE (fuera la regla
    «completa fijo GWC»), la vía h sigue disponible (para quien no tenga SD); `compilar.bat`/`cargar.bat` van en la BASE común
    de todo manifiesto (BASE_FICHEROS). Lector ESTRICTO sin tolerancia del formato viejo. **Los 8 .json de
    `sistemas_externos/` YA regenerados en el repo** (mega_prueba_0_h, mega_prueba_3_h, mega_prueba_0_gwc, mega_juego_3_gwc,
    mega_juego_3_h, esp_prueba_0_h, esp_prueba_0_gwc, esp_juego_0_gwc; los 7 viejos retirados). `mega_prueba_0_h.json` (sin
    fondo) se añadió porque D13 la necesita como flujo bueno: el cartucho de prueba trae `img_f.png` con 2302 colores y el
    fondo 3 la rechazaría. D12/D13 adaptadas; LaTeX I19 con subsection nueva `sec:F6I19Nombres`.
  * **Automatización compilar/cargar (bats)**, DOS niveles: (a) los GENERICOS que viajan
    en los 6 ZIP (añadidos a los manifiestos): `compilar.bat` y `cargar.bat` SIN parámetros,
    deducen el entorno mirando `src/` (el ZIP solo lleva las fuentes de su combinación);
    `cargar.bat` compila, sube y ofrece el monitor serie (s/n); (b) el GENERAL
    `sistemas_externos/menu.bat` con menú interactivo (puertos, compilar, subir, monitor),
    que se queda en el repo. Todos usan el PIO Core de la extensión VSC
    (`%USERPROFILE%\.platformio\penv\Scripts\pio.exe` o `PLATFORMIO_CORE_DIR`), sin
    instalar nada. CRLF, ASCII (como Lanzar.bat). El LaTeX de la I24 nueva lo documenta.
  * PR #110: la estadística del GWC cierra con «color más habitual #RRGGBB» cuando hay fondo
    (RGB565 dominante expandido) y «código GWC #HHHH#» si no.
  * Retoques del usuario «2026 12 08 A–D»: erratas y secciones didácticas en I20, binarios del
    Parachute, y REGENERACIÓN de los 6 manifiestos (todos con `"fondo": "0"` menos
    `mega_prueba_h.json`, que va con `"fondo": "3"`).
* **CORREGIDOS la vía GWC y los bats (PRs #120/#121 mezclados) y PRUEBA SD SUPERADA en el
  aparato**: SD de 8 GB formateada en FAT32, `juego.gwc` en la raíz; generado/compilado/cargado
  Mega-Juego-3-GWC (entorno `juego-sd-mega`): arranca, lee el cartucho de la SD, la prueba de
  teclas funciona y vuelve a ella. La vía GWC queda CERRADA; el tema del Mega, del todo.
* **Corregidos la vía GWC y los bats**: (a) los manifiestos GWC llevaban
  `src/carga_h/carga_h.cpp` (que incluye `gwc.h`, inexistente en esa vía) y por eso el ZIP
  Mega-Juego-3-GWC no compilaba; ahora la vía GWC lleva `src/carga_sd/carga_sd.cpp` — el
  `_generarManifiesto` lo cambia fijo (sin depender del directorio) y los 4 .json GWC del repo
  están corregidos (defecto que ya arrastraban los *_completa_gwc viejos); (b) `compilar.bat`/
  `cargar.bat` deducían `juego-esp` (el entorno real es `juego-esp32`) y con `src\carga_sd`
  deducían `juego-mega` en vez de `juego-sd-mega`; deducción corregida; (c) ambos .bat hacen
  `pause` al acabar (bien o mal): la ventana ya no se cierra sola al dar error. LaTeX I24
  actualizado (deducción + pause). OJO: los entornos ESP32 con SD no existen aún (pendiente la
  iteración del ESP32); los manifiestos esp_*_gwc son declarativos hasta entonces.
* **Designer**: `baseCartucho.js` (`_montarFondo` ~línea 2381 devuelve `{bloque, color}`;
  `_leerFondoGWC` ~línea 2912; `generarGWC(json, spritesConImagen, pantalla, imgF, formatoFondo)`
  expone `colorFondo`; `estadistica` ~línea 2581), `baseGenerador.js` (Generador GWM),
  `equivalenciaGWC.js`, `baseDirector.js`, `baseSetup.js`, `baseFicha.js`.
* **Pruebas**: 7 suites (`motor`, `director`, `editor`, `generales`, `gwi_gwc`, `teclas` +
  `todas`) con `pruebas/Lanzar.bat` (Playwright) o botón con GW_DEBUG; el usuario las corre en su
  máquina. Fallos conocidos NO regresiones: `editor` (2, necesita interiores); `gwi_gwc` necesita
  Chromium (COMPLETO=1 del usuario). Cambios del usuario «2026 12 10 B/C»: panel de pruebas en
  DOS COLUMNAS con grid+subgrid (`.pruebaGrupoTitulo` a la izquierda y `.pruebaBotones` a la
  derecha) e IDs de las pruebas del director renombrados `d1..d14` → `pd01..pd14` en orden
  numérico. D5 ya NO exige página recién cargada: se limpia sola con `btnLimpiarCarga` si hay
  máquina previa (destructiva: true); mezclar grupos en el arnés jsdom vuelve a funcionar
  (verificado `IDS=generales,director`: 150 OK / 0 fallos).

## 3. Hardware y entorno

* Mega 2560 + ESP32 DevKit clásico (módulo ESP32-WROOM-32, sin USB-JTAG; debug por breakpoints
  requeriría ESP-PROG ~10 €, decisión futura).
* VSC + PlatformIO clásico para el Mega (`atmelavr`) y pioarduino para el ESP32 (core 3.x), como
  dice la Memoria C4. Monitor serie: 115200. El COM depende del chip USB-serial, no del conector.
* El código del firmware NO se convierte a .ino: vive en `src/*.cpp`.
* **PlatformIO NO está disponible en el sandbox**: el C++ se revisa aquí a mano/banco; compila y
  sube el usuario (`pio run -e <entorno> -t upload`).

## 4. Decisiones técnicas clave (vigentes)

* **Formato GWC**: cabecera 14 bytes = "GWC" + '1' + `#HHHH#` (CRC-16/CCITT-FALSE del cuerpo, hex
  MAYÚSCULAS en bytes 5-8) + u32 LE del tamaño total. Bloques tipo(1)+u32 LE tamaño+contenido.
  Tipos: 0 Datos Generales (49), 1 Configuración (16), 2 Sprites, 3 Segmentos (32), 4 Secuencias
  (6, SOLO 5 segmentos), 5 Fondo. NULO = 0xFF/0xFFFF/0xFFFFFFFF. Todo LE.
* **Bloque 5 formato NUEVO (F6-I18/I20)**: bloque = tipo(1)=5 + tamaño total(4) + contenido =
  formato(1) + tamaño de datos(4, SOLO la imagen) + [Colores(2) + Paleta(2×n) solo en 2 y 3] +
  Imagen. SIN ancho/alto (los manda el Bloque 0). Códigos: 1 RGB565 crudo (2 bytes/px, BYTE ALTO
  PRIMERO), 2 paleta 8 bits, 3 paleta 4 bits (2 px/byte, nibble ALTO primero, CADENA CONTINUA sin
  rellenar filas), 10 PNG solo simulador (el aparato lo rechaza). Fórmula RGB565:
  `((R8 & 0xF8) << 8) | ((G8 & 0xFC) << 3) | (B8 >> 3)`. Cuenta de colores sobre RGB565 YA
  escalado; canal alfa bloqueante; `imageSmoothingEnabled=false`. Los GWC con fondo del formato
  viejo hay que regenerarlos.
* **Fondo en el Mega (F6-I22, C++ nuevo)**: `procesarBloque_5` (núcleo común, diferida) valida
  tamaños contra la pantalla del Bloque 0 y rellena `FondoCartucho {presente, formato, dirDatos,
  tamDatos, numColores, paleta[256]}`: la IMAGEN no se copia (queda en la flash del GWC, se lee con
  `byteEn`/`pgm_read_byte` vía `dirDatos`); la paleta SÍ se copia a RAM ya montada en words.
  `pintarFondo` (grafico_mega.cpp) pinta por filas con un buffer de una fila y
  `setAddrWindow`+`pushColors`; `grafIniciar` lo llama tras el `fillScreen` y ANTES de la primera
  marca (la guarda `escenaLista`), y saca los ms de pintado por el Serial. `FONDO_ANCHO_MAX` es del
  aparato (#ifndef, respaldo 320).
* **Límite del Mega (dos límites distintos)**: (a) `pgm_read_byte` direcciona 16 bits → 64 KB;
  fondo formato 3 + GWC ≈ 46 KB: cabe. (b) el `avr-gcc` rechaza un OBJETO PROGMEM grande
  («variable GWC is too large», I23): resuelto TROCENADO el `.h` en arrays de `GWC_TROZO`
  (16384 B) + tabla `GWC_TROZO_DIR`; `cargaByte` compone la memoria continua. El `.h` es TEXTO
  (~6 caracteres/byte): lo que ocupa en flash es `GWC_TAM`, no el tamaño del fichero.
* **`cartucho/parachute_f.png`** (320×240, truecolor): tiene EXACTAMENTE 16 colores RGB565, sirve
  para el formato 3 sin reducirla más; su dominante (81,3%) es `#809890` = el mismo RGB565 que el
  `#869995` del I20 (solo cambia la expansión 5-6-5 → 8 bits).
* **GWC con datos y fondo YA ESCALADOS**; el GWI mantiene el origen sin escalar; el emulador
  reescala al vuelo.
* **El manifiesto GWM es la única fuente** del Generador: a los manifiestos no los toca el
  JavaScript. El fondo es SIEMPRE explícito (0–3). Formato: `{tipo:'GWM', version:1, descripcion,
  destino, generar:'prueba'|'juego', gwc:'h'|'GWC', fondo:'0'..'3', formatoGWC:'GWC1',
  ficheros:[{nombre, opcional?, renombrar?}]}`; nombre `destino_generar_fondo_gwc.json`; el lector
  exige `generar` válido y NO admite el formato anterior.
* **Contrato del motor gráfico (I15)**: `grafIniciar` rellena la pantalla con el color de fondo SIN
  tocar las marcas; nada que limpie marcas después de `meIniciar`. El `grafIniciar` del ESP32
  (fondo + compositor) debe cumplir el mismo contrato.
* **Núcleo sin `#if` de placa**: la elección de placa/programa/carga vive en el `platformio.ini`
  (cuatro entornos).

## 5. Lecciones y convenciones de trabajo

* **Edición de ficheros**: `search_replace` puede fallar con —, «», Ú, ñ → usar Python vía bash
  heredoc (`<<'PYEOF'`) con `io.open(..., encoding='utf-8', newline='')` y asserts `count==1`,
  acentos UTF-8 LITERALES (un `\u00e1` en el heredoc inyecta el escape). Verificar SIEMPRE después
  con `grep -n 'u00[0-9a-f]'` (rc=1) y `grep -c $'\r'` (= 0). Ficheros LF siempre.
* **LaTeX**: el preámbulo de `iteraciones.tex` NO tiene `\usepackage[T1]{fontenc}` → un `>` literal
  en `\texttt` renderiza mal; usar `\textgreater{}`. `\#` para #. Labels `sec:F6Ixx*` sin
  duplicados. Los capítulos llevan listados con `lstlisting` (frame=single, breaklines,
  basicstyle=\ttfamily\small) y el usuario los reindenta a tabuladores en sus pasadas.
* **Arnés jsdom del sandbox**: `/tmp/suites_jsdom.js` + `/tmp/pw/node_modules` (jsdom,
  @napi-rs/canvas); /tmp SE BORRA entre sesiones: recrear con `npm i jsdom @napi-rs/canvas` en
  /tmp/pw. Ejecutar: `cd /tmp && NODE_PATH=/tmp/pw/node_modules IDS=director node
  /tmp/suites_jsdom.js`. Desde la D5 autocontenida se pueden MEZCLAR grupos en una sola
  invocación (p. ej. `IDS=generales,director`); antes D5 exigía página recién cargada.
* **Banco de pruebas C++ del sandbox** (sin pio): stubs de `Arduino.h` (PROGMEM, F(), Serial,
  millis, `pgm_read_word` como cast a unsigned long), `avr/pgmspace.h`, `Adafruit_GFX.h`,
  `MCUFRIEND_kbv.h` (con `pushColors` que apile en un vector) y `config.h` (¡sprites 64!);
  compilar `cartucho.cpp` y `grafico_mega.cpp` con `g++ -std=c++11 -fsyntax-only` y,
  mejor, un main de prueba con un GWC SINTÉTICO en memoria (parseo, paleta, barrido de píxeles,
  rechazos). Fue así como se destapó el salto de fila del formato 3.
* **Patrón espía de descargas**: sustituir `basePack.guardarPACK` (construir con `construirPACK` y
  capturar el Blob) o `basePack.descargarBlob`, restaurar en `finally`. D13 simula el directorio
  con Files reales + `webkitRelativePath` y `U.cargarEn('carpetaGenerador', ficheros, 2500)`.
* **Convención de entrega GW**: ramas `vibe/<slug>-ecacd2`, PRs borrador, título/cuerpo con HEREDOC
  (`--title "$(cat /tmp/pr-title.txt)" --body-file /tmp/pr-body.md`, delimitadores
  `__PR_TITLE_ecacd2__`/`__PR_BODY_ecacd2__`), commits en español sin acentos estilo
  «Fase 6: ... (F6-Ixx)», `git -c commit.gpgsign=false commit`. `gh` CLI autenticado.
* **Carrera de mezcla (5 veces)**: si el usuario mezcla un PR antes de que se suban todos los
  commits, NO empujar a la rama del PR cerrado: cherry-pick de los que faltan sobre main actualizado
  en rama nueva + PR nuevo, y avisar siempre «PR COMPLETO».

## 6. Temas pendientes (en orden propuesto)
1. **`sistemas_externos_binarios/`** vacío: llenarlo es tarea de una iteración futura (compilado
   directo al aparato).
2. **I91, sección de análisis** (`sec:F6I91Analisis`) al formato nuevo del Bloque 5 (ítem 7 de la
   I20): documental; encaja con la iteración ESP32.
3. **Numero de build en el Serial** (propuesta hecha, a decidir): `GW build N via h|sd` al
   arrancar, para confirmar por puerto serie que la version del aparato es la correcta. N es
   MANUAL (se sube al cambiar el programa); la via la expone el propio modulo de carga
   (`carga_h`/`carga_sd`), no se escribe a mano. El historial de builds (que se hizo en cada
   uno) va en un sitio aparte, p. ej. `sistemas_externos/Builds.md`.
4. **ESP32 (siguiente frente grande)**: `grafIniciar` con fondo + compositor (I91) + carga desde
   la partición de datos (`carga_sd` de la placa; el modelo del Mega es la I25). El contrato
   ya está servido: `procesarBloque_5` y `cargaPrecachear` son núcleo común. Después,
   Etapa Completa y cartuchos en la SD (I99 lo lleva el usuario).

