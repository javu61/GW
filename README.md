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

# Estado (diciembre de 2026)

## Fase 6, hasta I19 cerrada (iteraciones mezcladas)

- **Mega CERRADO** (PA01-PA05): lectura del GWC, motor gráfico, director, motor de
  estados, traducción del JavaScript al C++, pantalla de comprobación, bucle del
  juego, traza de equivalencia (entorno `traza-mega` + `compararTraza.py`) y el
  nombre del juego en el Bloque 0 del GWC. Solo queda EJECUTAR la traza en el aparato.
- **I18 - Cambiar imágenes del cartucho**: img_f e img_s en caliente (los segmentos
  y su autoría sobreviven; cambiar img_s sí reconstruye). Formato del Bloque 5
  definitivo: 1 RGB565 crudo (byte alto primero), 2 paleta de 8 bits, 3 paleta de
  4 bits, 10 PNG (solo simulador); SIN ancho/alto (los manda el Bloque 0).
- **I19 - Los manifiestos de sistemas externos**: `plantillas/` pasa a
  `sistemas_externos/` (proyecto PlatformIO completo con los manifiestos *.json en
  su raíz), más `sistemas_externos_fuentes/` y `sistemas_externos_binarios/`.
  Pestaña Generador en DOS PARTES INDEPENDIENTES:
  - Arriba, *Manifiestos*: **Cargar directorio** lee los .json del directorio (solo
    tipo GWM y version 1) y llena el selector; **Generar Programa** empaqueta los
    ficheros del manifiesto elegido + los datos del cartucho (include/gwc.h o
    data/gwc.gwc, según el manifiesto) en UN ZIP; **Generar .h** solo el gwc.h.
  - Abajo, *Manifiesto nuevo*: cuatro selectores (Destino, Etapa, GWC y Fondo) y
    **Generar manifiesto**, que NO necesita directorio (listas fijas; con directorio
    comprueba la existencia y descubre src/carga_sd/; todas sus entradas obligatorias).
  - El fondo es SIEMPRE explícito en el manifiesto (0-3, sin comodines) y es el que
    manda al generar el ZIP. Cada entrada de `ficheros` es un objeto con los atributos
    JUNTO al fichero: `nombre` (la ruta), `opcional: true` (puede faltar: aviso y no
    viaja) y `renombrar` (otra ruta dentro del ZIP); sin `opcional`, obligatorio (si
    falta o está vacío, error). `sinContenido` queda RETIRADO.
- **Orden vigente del capítulo F06**: I18 imágenes, I19 manifiestos, I20 fondo
  (LaTeX) y I21 fondo (JavaScript), pendientes.
- **GWme RETIRADO** (2026 12 02): todo el firmware vive en `sistemas_externos/`.

## Flujo de trabajo con el sistema externo

1. Generar manifiesto (si falta) y colocarlo en `sistemas_externos/`.
2. **Cargar directorio** con `sistemas_externos/` y elegir el manifiesto.
3. **Generar Programa** baja UN ZIP con todo lo necesario.
4. Descomprimirlo en `sistemas_externos_fuentes/` y compilar/cargar:
   `pio run -e <entorno> -t upload`.
5. La vía definitiva para llevar el cartucho al aparato será la tarjeta SD.

## Pendiente

- I20/I21: la imagen de fondo (LaTeX y JavaScript).
- Ajustar el `"fondo"` de los manifiestos del repositorio (ahora van con "0").
- Ejecutar la traza de equivalencia en el Mega (cierra PA04 y el Mega del todo).
- `sistemas_externos_binarios/` vacío: llenarlo es tarea de una iteración futura.
- ESP32: circuito, `grafIniciar` con fondo y compositor, Etapa Completa (I99).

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