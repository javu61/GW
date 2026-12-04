# GW
Game &amp; Watch: Proyecto de creación de un sistema para juegos del tipo WG en un ESP32

NOTA: El fichero cartucho_GWC.gwc es el único binario y no se debe tocar, igual que los empaquetados 
      y los de imágenes *.png, pero para el resto todos los ficheros de texto y de fuentes deben usar
      convención de fin de línea de Windows CR+LF. Los nombres de ficheros deben ir en camelCase.

# Tipos de Cartucho:
GWS: Setup, el de la máquina final (pantalla y botones)
GWB: Base, imágenes de partida y botones a usar
GWI: Intermedio, todo lo necesario para el juego, en formato legible + imágenes
GWC: Compacto, el único binario preparado para la carga en el ESP32

# Estructura de ficheros
Directorio  GW Memoria        : Memoria del proyecto
Directorio  GW Iteraciones    : Diario del desarrollo

Fichero     index.html        : Carga del entorno
Directorio  designer          : Módulos javaScript
  Ficheros    base*           : Editor de cartuchos
  Ficheros    juego*          : Emulador para ejecutar el juego
  Fichero     comunListas.js  : Enlace entre módulos Base y Juego
  Fichero     estilos.css     : CSS del sistema
  Fichero     jszip.min.js    : módulo de manejo de ZIP estándar
Ficheros    setup*.js         : Configuración de la máquina base
Directorio  cartucho          : Cartucho GWB sin comprimir
Ficheros    cartucho*         : Datos de los cartuchos creados
Directorio  pruebas           : Pruebas (ver PRUEBAS más abajo)

# PRUEBAS:
  Una prueba, un sitio: la lógica de cada prueba está en un solo fichero y se lanza
  de dos formas con el MISMO código: el botón de la pestaña «Pruebas» (visible solo con
  GW_DEBUG) o un comando de consola. index.html debe abrirse por servidor local (http).

  Ficheros de pruebas (directorio pruebas):
    pruebas.js           Ejecutor: catálogo, botones y panel «Desde consola»
    lanzador.js          Lanzador de Node + Playwright (lo usan los de abajo)
    pruebasMotor.js      Motor de estados                         (botón + comando)
    pruebasDirector.js   Carga de cartuchos; sustituye el cartucho cargado (botón + comando)
    pruebasEditor.js     Editor E1-E9                              (SOLO comando)
    pruebasGenerales.js  GWC (CRC, lector) y ColorFondo            (botón + comando)
    pruebasGWI_GWC.js    Equivalencia GWI-GWC, datos y partidas    (botón + comando)
    cartuchos            Cartuchos propios de las pruebas (setup2/4, GWI, GWB)
    lanzar.bat           Lanza una prueba por su nombre
    *.ps1                Scripts de PowerShell que llama lanzar.bat; _preparar.ps1
                         instala Playwright (npm i -g playwright) y el navegador si faltan

  Comandos (copiar una línea y pegarla en CMD o PowerShell, parado en la carpeta
  pruebas del proyecto, donde está este lanzar.bat; la primera vez instala
  Playwright, necesita Node.js):
    lanzar.bat motor
    lanzar.bat director
    lanzar.bat editor
    lanzar.bat generales
    lanzar.bat gwi_gwc
    lanzar.bat todas
  Cada una termina con «RESULTADO: OK» o «RESULTADO: ERROR (detalle)» y código de salida
  0 o 1. Las pruebas de juego (gwi_gwc) tardan; «todas» tarda unos minutos.

  Opciones de gwi_gwc (variables de entorno, en PowerShell: $env:SEMILLAS="1,6699"):
    SEMILLAS=1,6699  TICKS=400  SIN_PULSAR=1
    GRABAR=fichero   guarda las partidas jugadas
    COMPARAR=fichero las compara con las guardadas (red de seguridad del motor)


# ORDEN DE CARGA DE LOS MÓDULOS:
  <script src="designer/jszip.min.js"></script>
  <script src="designer/comunListas.js"></script>
  <script src="designer/baseExtractor.js"></script>
  <script src="designer/baseGraficos.js"></script>
  <script src="designer/baseDescomponer.js"></script>
  <script src="designer/basePack.js"></script>            <!-- Manejo de ficheros comprimidos -->
  <script src="designer/baseCartucho.js"></script>        <!-- Manejo de Cartuchos -->
  <script src="designer/baseFicha.js"></script>           <!-- La ficha de la pestaña Cartucho (no depende de nadie). --> 
  <script src="designer/baseDirector.js"></script>
  <script src="designer/juegoMotorEstados.js"></script>
  <script src="designer/juegoMotorGrafico.js"></script>
  <script src="designer/juegoDirector.js"></script>

# Resumen del estado al 28/11/2026, tras las pruebnas de que Mega y ESP funcionan con un main.cpp mínimo
# Proyectos GW (github/javu61/GW) y GWme (github/javu61/GWme)

## 1. Objetivos y Prioridades  

Se desarrollan dos repositorios, TODA la comunicación en español:

- **GW** (`javu61/GW`): el Designer/simulador web (JavaScript vanilla, sin framework) de máquinas ESP32/Mega con cartuchos GWI/GWB/GWC/GWS, + los LaTeX de la memoria (directorios `designer/`, `pruebas/`, `GW Iteraciones/capitulos/`, `GW Memoria/capitulos/`). 
- **GWme** (`javu61/GWme`): el repositorio del firmware Arduino (Mega 2560 + ESP32) creado en otro ordenador para NO mezclar proyectos. Tiene `platformio.ini` con dos entornos (`megaatmega2560`, `esp32dev`).

Se usa VSC en ambos proyectos

## 2. Estado actual

### GW

- **F6-I03**: completado. Pestaña «Generador» nueva (tras Simulador), con selectores Destino (Mega/ESP) y Etapa (Prueba/Completa) y botón **Generar** (`btnGeneradorGenerar` en `index.html`, dentro de `#vistaGenerador` en un `div.barraBotones`; la ficha `#fichaGenerador` solo trae selectores + nota `#genNota`).
- **F6-I04**: incluye el contenido del botón Generar:
  - **Mega + Prueba**: descarga `<id>_gwc.h` (GWC completo como `const uint8_t GWC[] PROGMEM` + `#define GWC_TAM`, 12 bytes/línea, SIN Bloque 5 — la prueba va con fondo liso) y `<id>_prueba_mega.ino` (programa de la prueba F6-I02: valida cabecera GWC1/CRC/tamaño, parsea bloques 0/2/3, `pantallaTira` = `fillRect(...,1,color)`, pintado por tiras de la máscara, `visible[]`/`cambio[]` + `mgFijarSegmento`/`mgPresentar`, `SECUENCIA[]` constante + `TICKS`, director con `micros()`/`freeRam()`/resumen cada 20 iter/`delay(PAUSA_MS=500)`, MCUFRIEND_kbv, `readID()` con fallback 0x9486, rotación según ancho>alto, `Serial.begin(9600)`).
  - **Otras combinaciones**: producen ya "Nada que generar en este momento: solo Mega + Prueba tiene contenido"
  - `baseDescomponer.prepararGWC({conFondo:false})` reutiliza TODAS las comprobaciones del par del Editor (cambios sin aplicar, ficha, verificarCartucho, topes, pantallaDeSetup) pero NO estampa nada (ni codigoGWC, ni ultimoGWC, ni memoria). La Secuencia del .ino sale del GWI completo (viajanEnGWC → mapa id→índice; el Bloque 4 del GWC solo lleva 5). `baseCartucho.viajanEnGWC` exportada.
  - `baseDirector._actualizarPestanas`: `btnGeneradorGenerar.disabled = enJuego || !setupGWS || !editable || soloSimulador`; id en `_comprobarSalud`.
  - Pruebas: **D12 ajustada** (ESP+Completa y ESP+Prueba → aviso "Nada que generar", sin clic en Mega+Prueba) y **D13 nueva** (espía sobre `basePack.descargarBlob`, 2 descargas, .h reconstruido y revalidado con `baseCartucho.leerGWC` → código `#HHHH#`, CRC del comentario coincide, `fondoImagen === null`, contenido del .ino). Todas las 6 suites OK.
  - LaTeX: `F6-I04. La primera prueba del Mega.tex` NUEVO (labels `sec:F6I04*`), `\input` en `F6.tex` tras I03. El cambio de posición del botón NO se comenta en LaTeX (acordado).
- **Fase 5 cerrada y validada** a falta de algún ajuste menor que se deja para mas adelante y que no afecta al sistema (modelo simple: GWI mantiene origen sin escalar; GWC guarda datos+fondo escalados; emulador reescala al vuelo). Fondo en el GWC = PNG provisional en Bloque 5 (A02), se cambiará en F6.

### GWme
- El `platformio.ini` de main con:
  - `[env:esp32dev]`: `platform = https://github.com/pioarduino/platform-espressif32/releases/download/54.03.20/platform-espressif32.zip` (core Arduino-ESP32 3.x; la plataforma clásica está descontinuada para v3).
  - `[env:megaatmega2560]` `lib_deps`: `adafruit/Adafruit GFX Library`, `adafruit/Adafruit BusIO`, `prenticedavid/MCUFRIEND_kbv` (las del .ino del Generador).

## 3. Contexto de Hardware y Entorno del Usuario (2ª máquina, ya operativa)

- **Mega 2560** + **ESP32 DevKit clásico**: módulo `ESP32-WROOM-32` (NO S3/C3 → sin USB-JTAG; debug por breakpoints requeriría ESP-PROG ~10 €, decidir más adelante), 2 botones (EN+BOOT). 
- VSC + **PlatformIO** instalado; test de LED+serie OK en ambas placas. Decisión: **PlatformIO clásico para el Mega** (`atmelavr`) y **pioarduino para el ESP32** (core 3.x), como ya dice la Memoria C4.
- El `.ino` del Generador funciona en PlatformIO tal cual (copiar .ino y .h a `src/`); NO convertirlo a .cpp. Monitor serie: Mega 9600 (lo que trae el sketch), ESP32 115200. El COM depende del chip USB-serial de cada placa, no del conector.

## 4. Decisiones Técnicas Clave (vigentes)

- **Formato GWC**: cabecera 14 bytes = "GWC" + '1' + `#HHHH#` (CRC-16/CCITT-FALSE del cuerpo, hex MAYÚSCULAS en bytes 5-8) + u32 LE del tamaño total. Bloques tipo(1)+u32 LE tamaño+contenido. Tipos: 0 Datos Generales (36 bytes: estilo u8@0, ancho u16@1, alto u16@3, nSprites u8@5, nSegmentos u8@6, tieneSecuencia u8@7, RGB ColorFondo@8-10, reglas u8@11, dirs u32 LE bloques 0-5 @12/16/20/24/28/32), 1 Configuración (16 = 8×u16), 2 Sprites (tabla de direcciones + ancho/alto/filas de bits MSB-first), 3 Segmentos (registros fijos de 32 bytes), 4 Secuencias (registro 6 bytes, SOLO 5 segmentos), 5 Fondo (PNG provisional). NULO = 0xFF/0xFFFF/0xFFFFFFFF. Todo LE.
- **Memoria/informativos (F5 final)**: GWB sin memoria; GWS solo RAM/FLASH (helper `memoriaSinUltimos`); GWI memoria + `ultimoGWC`/`ultimoGWCimg` (informativos; 0 explícito si no hay fondo); GWC sin memoria; Setup memoria editable + ocupación; ficha de Cartucho: «Último GWC» con CRC + tamaños datos/fondo.
- **El GWC debe guardar datos y fondo YA ESCALADOS** (evitar trabajo en el ESP32); el GWI mantiene el origen sin escalar; el emulador reescala al vuelo. La img_s NO se reescala nunca (es mayor, para marcar sprites con ratón).
- **F6-I92 (LaTeX reescrito)**: movimiento por POSICIÓN DISCRETA (no píxeles): columna de segmentos, sprite «F» 20×30 cada 10px, `mgFijarSegmento(i, visible)` sin x/y, `meIniciar(const Cartucho*, secuencia, largo)`, PAUSA_MS 200ms en el LaTeX (el .ino del Generador usa 500ms).
- **Pendiente F6**: ESP del Generador (Bloque 5 formato definitivo RGB565/paleta, F6-I91) y Etapa Completa, iteraciones siguientes; la prueba del Mega NO lleva imagen de fondo.

## 5. Temas Pendientes

1. **GWme: revisar el platformio.ini final** (pioarduino + librerías Mega) 
2. **A03 (F5, aparcado)**: análisis del uso del botón **Aplicar** de las pestañas Setup y Cartucho, pues parece que "ya no tiene mucho sentido".
3. **F6 siguientes iteraciones**: ESP del Generador (formato Bloque 5 RGB565/paleta, F6-I91) y Etapa Completa; el diseñador tendrá que generar el Bloque 5 del ESP.
5. Fase 7: notas de mejoras ya subidas por el usuario en LaTeX — NO tocarlas de momento.
6. Debug del ESP32: sin USB-JTAG (WROOM-32); si hace falta, ESP-PROG (~10 €) — decisión futura.

## 7. Siguiente Paso Inmediato

1. Confirmar el estado de ambos mains (GW y GWme).




# Marcas para pasar contenido a la memoria

El diario (GW Iteraciones) es el historial; la memoria final recoge el qué y el
porqué del resultado. Para no olvidar nada, los LaTeX llevarán marcas en
comentarios, con un prefijo único, de lo que sea importante y deba estar en 
la memoria, literalmente o resumido según se vea. 
El prefijo `%%` a secas NO sirve: los preámbulos ya lo usan en sus comentarios, 
se añaden campos separados por |


## Las cuatro marcas

    %%REVISADO|Fecha                            -> fichero ya revisado en que fecha (primera línea)
    %%MEMORIA|TIPO|etiqueta|destino|nota        -> Pasar a la memoria
    %%DIARIO|nota breve                         -> falta escribir algo aquí

- TIPO (lista cerrada): 
  `CODIGO`      (algoritmo, pseudocódigo o función principal importante),
  `PROBLEMA`    (problema con su solución y lección), 
  `DECISION`    (con las alternativas descartadas), 
  `IMPORTANTE`  (resultado o idea clave), 
  `PRUEBA`      (resultado medido) y 
  `FUTURO`      (limitaciones y trabajo futuro, para C7).
- destino: capítulo de la memoria: `C4`, `C5-F1`, `C6`, `C7`, `A1`, `A2`, o `?`.
- etiqueta: En cual se ha incluir en en la memoria, si no se ha incluido todavía queda vacío.


## Alcance y colocación

- La marca se aplica a lo que sigue inmediatamente: un entorno (`\begin...\end`),
  un párrafo (hasta la línea en blanco) o, si va justo debajo de un `\subsection`,
  toda la subsección.
- Para tramos que no encajan: `%%MEMORIA|INI|...` y `%%MEMORIA|FIN`.
- Siempre FUERA de `lstlisting`, `verbatim` y `algorithm` (dentro, el `%` es literal).

## Procedimiento al revisar cada fichero

1. Leerlo entero sin editar contenido.
2. Marcar lo que cumpla algún criterio: algoritmo o función principal, problema
   con solución, decisión con alternativas, cifra o resultado medido, figura o
   tabla clave, limitación o trabajo futuro.
3. Si falta contenido que debería existir (por ejemplo, pseudocódigo), poner
   `%%DIARIO` y seguir; no escribirlo durante la revisión.
4. Cerrar el fichero con `%%REVISADO|fecha`.
5. Segundo pase: escribir lo marcado con `%%DIARIO`.
6. Tercer pase: pasar a la memoria cada `%%MEMORIA|` y cambiarla a `%%MEMORIA-OK|`.

## Pseudocódigo

- Con `algorithm2e` (spanish, onelanguage, ruled, vlined, linesnumbered), como
  F5-I09 y F6-I06, para que pase a la memoria sin reescribirlo.
- `GW Memoria/main.tex` no lo carga todavía: añadirlo al pasar el primer algoritmo.

## Búsquedas en VS Code (Ctrl+Mayús+F)

Sin expresiones regulares:

    MEMORIA|CODIGO||        pendientes de un tipo (repetir para cada tipo)
    MEMORIA|                todas las marcas
    DIARIO|                 pendientes de escribir en el diario
    REVISADO                ficheros ya revisados

Con expresiones regulares (Alt+R):

    %%MEMORIA\|[^|]*\|\|    pendientes de cualquier tipo






    --- Terminal on COM5 | 115200 8-N-1
--- Available filters and text transformations: debug, default, direct, hexlify, log2file, nocontrol, printable, send_on_enter, time
--- More details at https://bit.ly/pio-monitor-filters
--- Quit: Ctrl+C | Menu: Ctrl+T | Help: Ctrl+T followed by Ctrl+H
000100000000000001000000000010010000000000000000
9 000000000100000000000110000000000010100000000000000000
0000000000
8 000000000100000000000001000000000010010000000000000000
9 000000000100000000000110000000000010100000000000000000
TRAZA INICIO
Cartucho: Parachute
Segmentos: 54
Motor grafico del Mega: sin fondo ni compositor (F6-I09).
0 000000000100000010000000000000000010010000000000000000
1 000000000100000100000000000000000000101000000000000000
2 000000000100000000000000000000000000011000000001000000
3 000000000100000000000000000000000010100000100000000000
Colision NEGATIVA (muerte)
4 000000000100000000000000000000000010010000000000000100
5 000000000100000000010000000000000010100000000000001000
6 000000000100000000001000000000000010010000000000010000
7 000000000100000000000000101000000010100000000000000000
8 000000000100000000000001000000000010010000000000000000
9 000000000100000000000110000000000010100000000000000000
10 000000000100000000000000000001000010010000000000000000
11 000000000100000010000000000001000000101000000000000000
12 000000000100000100010000000001000000011000000000000000
13 000000000100000000001000000001000010100000000001000000
14 000000000100000000000000001001000010010000100000000000
Colision NEGATIVA (muerte)
15 000000000100000000000000000001000010100000000000000100
16 000000000100000000010000000001000010010000000000001000
17 000000000100000000001000000001000010100000000000010000
18 000000000100000000000000101001000010010000000000000000
19 000000000100000000000001000001000010100000000000000000
20 000000000100000000000110000001000010010000000000000000
21 000000000100000001000000000001000010100000000000000000
22 000000000100001001000000000001000010010000000000000000
23 000000000100010001000000000001000010100000000000000000
24 000000000100000001000000000001000010010000000000100000
25 000000000100000001000000000001000010100000001000000000
26 000000000100000001000000000001000000011000010000000000
Colision POSITIVA (rescate)
27 000000000110000001010000000001000000101000000000000000
28 000000000101000001001000000001000010010000000000000000
29 000000000100000001000000001001100010100000000000000000
30 000000000100000001000000010001010010010000000000000000
31 000000000100000001000100000001000001101000000000000000
32 000000000100000001000000000001001000011000000000000000
Colision POSITIVA (rescate), contador 1: 1
33 000001000100000011000000000001000010100000000000000000
34 000001000100000101000000000001000010010000000000000000
35 000001000100000001000000000001000010100000000001000000
36 000001000100000001000000000001000000011000100000000000
Colision NEGATIVA (muerte)
37 000001000100000001000000000001000000101000000000000100
38 000001000100000001010000000001000000011000000000001000
39 000001000100000001001000000001000000101000000000010000
40 000001000100000001000000101001000000011000000000000000
41 000001000100000001000001000001000000101000000000000000
42 000001000100000001000110000001000000011000000000000000
Partida terminada (mecanismo muerte)
43 0000010001