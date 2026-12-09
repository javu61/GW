# GW
Game &amp; Watch: Proyecto de creación de un sistema para juegos del tipo WG en un ESP32

NOTA: Los ficheros binarios no se deben tocar a mano: los *.gwc (cartuchos compactos), los
      empaquetados (*.zip) y los de imágenes (*.png). Para el resto, los ficheros de texto y de
      fuentes deben usar convención de fin de línea de Windows CR+LF. Los nombres de ficheros
      deben ir en camelCase.

# Tipos de Cartucho:
GWS: Setup, el de la máquina final (pantalla y botones)
GWB: Base, imágenes de partida y botones a usar
GWI: Intermedio, todo lo necesario para el juego, en formato legible + imágenes
GWC: Compacto, el único binario preparado para la carga en el ESP32
GWM: Manifiesto, declara qué ficheros viajan a cada sistema externo (sistemas_externos/)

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
    pruebasTeclas.js     Teclas del cartucho y por defecto         (botón + comando)
    cartuchos            Cartuchos propios de las pruebas (setup2/4, GWI, GWB)
    servidor.js          Servidor http del proyecto (ver Servidor.bat)
    compararTraza.py     Compara la traza del Mega con la del simulador
    Lanzar.bat           Lanza una prueba por su nombre
    *.ps1                Scripts de PowerShell que llama lanzar.bat; _preparar.ps1
                         instala Playwright (npm i -g playwright) y el navegador si faltan

  Comandos (copiar una línea y pegarla en CMD o PowerShell, parado en la carpeta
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



    TRAZA INICIO
Cartucho: Parachute
Segmentos: 54
Motor grafico del Mega: fondo y tiras de la mascara (F6-I09/I22).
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
43 000001000100000001100000000001000000101000000000000000
TRAZA FIN