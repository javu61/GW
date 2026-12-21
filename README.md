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

Fichero     GeneradorGW.html        : Carga del entorno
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
Directorio  sistemas_externos/binarios    : El estante de binarios compilados
                              (menu.bat lo llena tras cada compilación y
                              elegirYsubir.bat sube de él sin recompilar;
                              no se versiona: ver .gitignore)

# PRUEBAS:
-  Una prueba, un sitio: la lógica de cada prueba está en un solo fichero y se lanza
  de dos formas con el MISMO código: el botón de la pestaña «Pruebas» (visible solo con
  GW_DEBUG) o un comando de consola. GeneradorGW.html debe abrirse por servidor local (http).
- La pestaña Generador solo se muestra en `GeneradorGW.html?gen`; sin `?gen`, el editor de cartuchos no la muestra.

-  Ficheros de pruebas (directorio pruebas):
    pruebas.js           Ejecutor: catálogo, botones y panel «Desde consola»
    lanzador.js          Lanzador de Node + Playwright (lo usan los de abajo)
    pruebasMotor.js      Motor de estados                         (botón + comando)
    pruebasDirector.js   Carga de cartuchos; sustituye el cartucho cargado (botón + comando)
    pruebasEditor.js     Editor E1-E9                              (SOLO comando)
    pruebasGenerales.js  GWC (CRC, lector) y ColorFondo            (botón + comando)
    pruebasGWI_GWC.js    Equivalencia GWI-GWC, datos y partidas    (botón + comando)
    pruebasTeclas.js     Teclas del cartucho y por defecto         (botón + comando)
    pruebasTiempo.js     Periodo real del simulador (F8-I08)       (botón + comando)
    metricasTiempo.js    Métricas del periodo desde el volcado del serie (F8-I08, solo comando)
    metricasTiempo.bat   Llama a metricasTiempo.js
    cartuchos            Cartuchos propios de las pruebas (setup2/4, GWI, GWB)
    servidor.js          Servidor http del proyecto (ver Servidor.bat)
    compararTraza.js     Compara la traza del aparato (Mega o ESP32) con la del simulador (Node)
    compararTraza.bat    Llama a compararTraza.js (la referencia por defecto es traza_parachute.json)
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
    Lanzar.bat tiempos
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



## NOTAS. Código para convertir una imagen en B/N

const c = document.createElement('canvas');
c.width = img.width; c.height = img.height;
const g = c.getContext('2d');
g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); // fondo blanco antes de dibujar
g.drawImage(img, 0, 0);

const d = g.getImageData(0, 0, c.width, c.height);
const p = d.data;
for (let i = 0; i < p.length; i += 4) {
  //Calcula la luminosidad del punto a partir de su RGB
  const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];

  //Calcula según umbral: si es 250 «cualquier punto que no sea blanco es negro». Con 128 se obtiene el borde «medio» del antialias.
  //Bordes limpios: los bordes suavizados de una imagen tienen grises intermedios. 
  //                Con el umbral alto (250) las figuras salen un píxel más gruesas; con el bajo, más finas. 
  //                Ajústar con un deslizador y dejar que se vea el resultado antes de extraer.
  const v = lum < 128 ? 0 : 255;          
  p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255;
}
g.putImageData(d, 0, 0);
c.toBlob(b => { /* descargar o guardar */ }, 'image/png');

## NOTAS. Reducir a 16 colores
Se ejecuta en 4 pasos:
1- Compatibilidad con el dispositivo: convertir primero cada color a RGB565 (5-6-5 bits) y asigna los píxeles a esos valores. 
   Así lo que se ve en el navegador es lo que saldrá en la pantalla del sistema externo.
2- Calcular la paleta de 16 colores (la parte que más cuesta): el método habitual es median cut, unas 60–80 líneas.
   - Cuenta los colores con 5 bits por canal (32 768 casillas).
   - Parte la «caja» de colores por el canal más ancho, por la mediana, hasta tener 16 cajas.
   - El color medio de cada caja es una entrada de la paleta.
3- Asignar cada píxel al color más cercano de la paleta: son 16 comparaciones por píxel. 
   Basta con la distancia en RGB (mejor con pesos 2, 4, 3 para R, G y B).
4- Tramado opcional (Floyd–Steinberg): ~15 líneas. Reparte el error de cada píxel a los vecinos. 
   Sin él, los degradados salen en bandas; con él, se ven más suaves y más «granulados».





