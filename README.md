# GW
Game &amp; Watch: Proyecto de creación de un sistema para juegos del tipo WG en un ESP32

NOTA: Los ficheros binarios no se deben tocar a mano: los *.gwc (cartuchos compactos), los
      empaquetados (*.zip) y los de imágenes (*.png). Para el resto, los ficheros de texto y de
      fuentes deben usar convención de fin de línea de Windows CR+LF. Los nombres de ficheros
      deben ir en camelCase.

# Tipos de Cartucho:
- GWS: Setup, el de la máquina final (pantalla y botones)
- GWB: Base, imágenes de partida y botones a usar
- GWI: Intermedio, todo lo necesario para el juego, en formato legible + imágenes
- GWC: Compacto, el único binario preparado para la carga en el ESP32
- GWM: Manifiesto, declara qué ficheros viajan a cada sistema externo (sistemas_externos/)

# Estructura de ficheros
Directorio  GW Memoria        : Memoria del proyecto
Directorio  GW Iteraciones    : Diario del desarrollo

Fichero     index.html        : Carga del entorno
Directorio  designer          : Módulos javaScript
  Ficheros    base*           : Editor de cartuchos (baseGenerador: pestaña Generador)
  Ficheros    juego*          : Emulador para ejecutar el juego
  Fichero     equivalenciaGWC.js : Cotejo del GWC con el simulador (traza de equivalencia)
  Fichero     comunListas.js  : Enlace entre módulos Base y Juego
  Fichero     estilos.css     : CSS del sistema
  Fichero     jszip.min.js    : módulo de manejo de ZIP estándar
Ficheros    setup*.json       : Configuración de la máquina base (GWS)
Directorio  cartucho          : Cartucho GWB sin comprimir
Ficheros    cartucho*         : Datos de los cartuchos creados
Directorio  firmware          : Utilidades del aparato (lectura del ID de pantalla)
Directorio  pruebas           : Pruebas (ver PRUEBAS más abajo)
Directorio  sistemas_externos           : Proyecto PlatformIO del sistema externo
                              (platformio.ini, src/, include/) con los manifiestos
                              GWM (*.json) en su raíz; compila donde está
Directorio  sistemas_externos_fuentes   : Donde se descomprimen los ZIP del Generador
                              para compilarlos tal cual (pio run -t upload)
Directorio  sistemas_externos_binarios  : Reservado para el compilado que se suba
                              directo al aparato (pendiente de iteración futura)

# PRUEBAS:
-  Una prueba, un sitio: la lógica de cada prueba está en un solo fichero y se lanza
  de dos formas con el MISMO código: el botón de la pestaña «Pruebas» (visible solo con
  GW_DEBUG) o un comando de consola. index.html debe abrirse por servidor local (http).

-  Ficheros de pruebas (directorio pruebas):
    pruebas.js           Ejecutor: catálogo, botones y panel «Desde consola»
    lanzador.js          Lanzador de Node + Playwright (lo usan los de abajo)
    pruebasMotor.js      Motor de estados                         (botón + comando)
    pruebasDirector.js   Carga de cartuchos; sustituye el cartucho cargado (botón + comando)
    pruebasEditor.js     Editor E1-E9                              (SOLO comando)
    pruebasGenerales.js  GWC (CRC, lector) y ColorFondo            (botón + comando)
    pruebasGWI_GWC.js    Equivalencia GWI-GWC, datos y partidas    (botón + comando)
    pruebasTeclas.js     Teclas del cartucho y por defecto         (botón + comando)
    cartuchos            Cartuchos propios de las pruebas (setup2/4, GWI, GWB)
    servidor.js          Servidor http del proyecto (ver Servidor.bat)
    compararTraza.py     Compara la traza del Mega con la del simulador
    Lanzar.bat           Lanza una prueba por su nombre
    *.ps1                Scripts de PowerShell que llama lanzar.bat; _preparar.ps1
                         instala Playwright (npm i -g playwright) y el navegador si faltan

-  Comandos (copiar una línea y pegarla en CMD o PowerShell, parado en la carpeta
  pruebas del proyecto, donde está este lanzar.bat; la primera vez instala
  Playwright, necesita Node.js):
    Lanzar.bat motor
    Lanzar.bat director
    Lanzar.bat editor
    Lanzar.bat generales
    Lanzar.bat gwi_gwc
    Lanzar.bat teclas
    Lanzar.bat todas
  Cada una termina con «RESULTADO: OK» o «RESULTADO: ERROR (detalle)» y código de salida
  0 o 1. Las pruebas de juego (gwi_gwc) tardan; «todas» tarda unos minutos.

-  Opciones de gwi_gwc (variables de entorno, en PowerShell: $env:SEMILLAS="1,6699"):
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
  <script src="designer/baseSetup.js"></script>           <!-- La ficha de la pestaña Setup (no depende de nadie). -->
  <script src="designer/baseFicha.js"></script>           <!-- La ficha de la pestaña Cartucho (no depende de nadie). -->
  <script src="designer/baseGenerador.js"></script>       <!-- La pestaña Generador (manifiestos GWM) -->
  <script src="designer/baseDirector.js"></script>
  <script src="designer/juegoMotorEstados.js"></script>
  <script src="designer/juegoMotorGrafico.js"></script>
  <script src="designer/juegoDirector.js"></script>

# Flujo de trabajo con el sistema externo

1. Generar manifiesto (si falta) y colocarlo en `sistemas_externos/`.
2. **Cargar directorio** con `sistemas_externos/` y elegir el manifiesto.
3. **Generar Programa** baja UN ZIP con todo lo necesario.
4. Descomprimirlo en `sistemas_externos_fuentes/` y compilar/cargar sin
   abrir VSC, con los `.bat` genéricos que viajan en el ZIP (usan el PIO
   Core que ya trae la extensión PlatformIO, nada que instalar):
   - `compilar.bat` deduce el entorno por las carpetas de `src/` (el ZIP
     solo lleva las fuentes de su combinación) y compila.
   - `cargar.bat` compila, sube al aparato y ofrece abrir el monitor serie
     (Ctrl+C para salir).
   Los dos aceptan un entorno concreto como parámetro si se quiere forzar.
   En el repo hay además `sistemas_externos/menu.bat`, un menú general
   (puertos, compilar, subir, monitor).
5. La vía definitiva para llevar el cartucho al aparato será la tarjeta SD.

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



Compressed 339520 bytes to 193124...

[KWriting at 0x0001c92a [██░░░░░░░░░░░░░░░░░░░░░░░░░░░░]   8.5% 16.00kB/188.60kB [0s]

[KWriting at 0x00028534 [█████░░░░░░░░░░░░░░░░░░░░░░░░░]  17.0% 32.00kB/188.60kB [0s]

[KWriting at 0x0002dbf1 [███████░░░░░░░░░░░░░░░░░░░░░░░]  25.5% 48.00kB/188.60kB [1s]

[KWriting at 0x0003367d [██████████░░░░░░░░░░░░░░░░░░░░]  33.9% 64.00kB/188.60kB [1s]

[KWriting at 0x0003953e [████████████░░░░░░░░░░░░░░░░░░]  42.4% 80.00kB/188.60kB [1s]

[KWriting at 0x0003ec30 [███████████████░░░░░░░░░░░░░░░]  50.9% 96.00kB/188.60kB [2s]

[KWriting at 0x0004413e [█████████████████░░░░░░░░░░░░░]  59.4% 112.00kB/188.60kB [2s]

[KWriting at 0x00049742 [████████████████████░░░░░░░░░░]  67.9% 128.00kB/188.60kB [2s]

[KWriting at 0x0004f0e4 [██████████████████████░░░░░░░░]  76.4% 144.00kB/188.60kB [2s]

[KWriting at 0x00058073 [█████████████████████████░░░░░]  84.8% 160.00kB/188.60kB [3s]

[KWriting at 0x0005e14b [███████████████████████████░░░]  93.3% 176.00kB/188.60kB [3s]

[KWriting at 0x00062e40 [██████████████████████████████] 100.0% 188.60kB/188.60kB [3s]
Wrote 339520 bytes (193124 compressed) at 0x00010000 in 3.9 seconds (701.0 kbit/s).
Verifying written data...
Hash of data verified.

Hard resetting via RTS pin...
============================================= [SUCCESS] Took 41.87 seconds =============================================

Environment    Status    Duration
-------------  --------  ------------
pantid-esp32   SUCCESS   00:00:41.874
============================================= 1 succeeded in 00:00:41.874 =============================================

Abriendo el monitor serie de pantid-esp32 a 115200 baudios (Ctrl+C para salir)...

--- Terminal on COM6 | 115200 8-N-1
--- Available filters and text transformations: debug, default, direct, esp32_exception_decoder, hexlify, log2file, nocontrol, printable, send_on_enter, time
--- More details at https://bit.ly/pio-monitor-filters
--- Quit: Ctrl+C | Menu: Ctrl+T | Help: Ctrl+T followed by Ctrl+H
ts Ju␀
=== La prueba de la pantalla del ESP32 (F8-I01) ===
Chip: ESP32-D0WDQ6, rev 100, nucleos: 2
Flash: 4 MB.
ID del controlador: 0x000E0
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45820 us
Una linea de 320 pixeles (drawFastHLine): 237 us
Un rectangulo de 20x30 (fillRect): 391 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us
Rotacion 0: 240 x 320
Rotacion 1: 320 x 240
Rotacion 2: 240 x 320
Rotacion 3: 320 x 240
Relleno: ROJO
Relleno: VERDE
Relleno: AZUL
Relleno: NEGRO
Relleno: BLANCO
Velocidad (rotacion apaisada, 320x240):
Pantalla completa (fillScreen): 45819 us
Una linea de 320 pixeles (drawFastHLine): 213 us
Un rectangulo de 20x30 (fillRect): 383 us