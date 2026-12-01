// comprobacion.cpp (F6-I14): la pantalla previa al juego. Comprueba el
// aparato contra el cartucho y prueba los botones por la misma ruta que
// el juego (la cola del director, F6-I10), de modo que verifica tambien
// el antirrebote y no solo el pin. Sin #if: el nucleo no sabe en que
// placa corre (F6-I08).
//
// El orden de la pantalla manda: el CRC primero (F6-I14). Si el cartucho
// no valida, se muestra el motivo y no se avanza: nada de lo que depende
// de el (resolucion, estilo, nombre) merece confianza todavia. Solo
// cuando el CRC pasa se muestran los datos del cartucho y se sigue con
// la prueba de botones y el ajuste de velocidad.
//
// Repintado: cada linea se escribe con anchura fija (se tapa a si misma
// con espacios), asi que no hacen falta borrados ni recordar lo que habia.
// Los textos van como literales normales (RAM, poco mas de 150 bytes en
// total): la fuente propia de bitmap que pida el selector de F7-I01 los
// llevara a PROGMEM cuando llegue el momento.

#include <Arduino.h>
#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#include <comprobacion.h>
#include <plataforma.h>
#include <director.h>
#include <tablas.h>

// ---------- Las fases del flujo (F6-I14) ----------
static const uint8_t FASE_COMPROB = 0;   // CRC y comprobaciones
static const uint8_t FASE_PRUEBA = 1;    // los botones, uno a uno
static const uint8_t FASE_AJUSTE = 2;    // la velocidad y el Start

static uint8_t fase = FASE_COMPROB;
static bool crcOk = false;               // la validacion entera (F6-I06)
static bool resOk = false;               // resolucion, con la rotacion aplicada
static bool botonesOk = false;           // botones de juego contra el estilo
static bool startOk = false;             // el boton 6, obligatorio
static bool mandoOk = false;             // los botones 0 y 4, para el ajuste
static bool errorFatal = false;          // comprobacion fallida: no se avanza
static bool listo = false;               // Start pulsado en la zona de ajuste
static int8_t ajuste = 0;                // el porcentaje de velocidad
static uint8_t nJuego = 0;               // botones de juego definidos (0 a 5)
static uint8_t listaBotones[9];          // los definidos, en orden de numero
static uint8_t nLista = 0, pruebaIdx = 0;
static bool errorPrueba = false;         // llego un boton equivocado
static uint8_t botonLlego = 0;           // el que llego, para el mensaje
static bool sucio = false;               // hay que repintar la zona

static uint16_t COL_TEXTO, COL_ERROR;

// Las tres zonas de la pantalla, definidas al final del fichero.
static void dibujarComprobacion();
static void dibujarPrueba();
static void dibujarAjuste();

// ---------- Las posiciones de las lineas (fuente base: 8 por linea) ----------
static const uint8_t Y_CRC = 8, Y_TITULO = 20, Y_PANTALLA = 32, Y_BOTONES = 44;
static const uint8_t Y_PUERTOS = 56;
static const uint8_t Y_PRUEBA1 = 80, Y_PRUEBA2 = 92;
static const uint8_t Y_VEL1 = 132, Y_VEL2 = 144, Y_START = 168;

// El ancho fijo de las lineas, en caracteres de la fuente base (5x7 mas
// espacio: 6 por caracter, 44 caben en los 320 del Mega de sobra).
static const uint8_t ANCHO_LINEA = 44;

// Escribe una linea completa, con relleno de espacios hasta el ancho fijo:
// repintar encima tapa lo que habia, sin borrados.
static void linea(uint16_t y, uint16_t color, const char *fmt, ...) {
  char buf[ANCHO_LINEA + 1];
  va_list args;
  va_start(args, fmt);
  vsnprintf(buf, sizeof(buf), fmt, args);
  va_end(args);
  for (int8_t i = strlen(buf); i < ANCHO_LINEA; i++) buf[i] = ' ';
  buf[ANCHO_LINEA] = 0;
  pantallaTexto(4, y, buf, color);
}

void compIniciar() {
  COL_TEXTO = pantallaColor(0, 0, 0);
  COL_ERROR = pantallaColor(255, 0, 0);

  // El CRC primero (F6-I14): lo puso validarCartucho al arrancar (F6-I06).
  crcOk = cartuchoValidado;
  resOk = (pantallaAncho() == anchoPantalla) &&
          (pantallaAlto() == altoPantalla);

  uint16_t definidos = botonesDefinidos();
  nJuego = 0;                              // los de juego: numeros 0 a 5
  for (uint8_t b = 0; b <= 5; b++)
    if (definidos & ((uint16_t)1 << b)) nJuego++;
  botonesOk = (nJuego >= estiloCartucho);  // "menor o igual" es correcto
  mandoOk = ((definidos & ((uint16_t)1 << 0)) != 0) &&
            ((definidos & ((uint16_t)1 << 4)) != 0);
  startOk = ((definidos & ((uint16_t)1 << 6)) != 0);

  nLista = 0;                              // la lista de la prueba, en orden
  for (uint8_t b = 0; b <= 8 && nLista < sizeof(listaBotones); b++)
    if (definidos & ((uint16_t)1 << b)) listaBotones[nLista++] = b;

  ajuste = 0;                              // se parte siempre de 0% (F6-I14)
  pruebaIdx = 0;
  errorPrueba = false;
  listo = false;
  fase = FASE_COMPROB;
  errorFatal = !(crcOk && resOk && botonesOk && startOk);
  sucio = true;
}

void compTick() {
  if (errorFatal) {                        // no se avanza (el flujo, F6-I14)
    if (sucio) { dibujarComprobacion(); sucio = false; }
    return;
  }
  if (fase == FASE_COMPROB) {
    if (!sucio) return;
    dibujarComprobacion();
    sucio = false;
    fase = FASE_PRUEBA;                    // superada: a la prueba de botones
    pruebaIdx = 0;
    sucio = true;
    return;
  }

  // La entrada, por la misma ruta que el juego: la cola del director
  // (F6-I10). Un boton ya apretado al empezar no cuenta: hace falta el
  // borde de bajada, que es lo que encola dirPulsar.
  while (dirHayPulsacion()) {
    uint8_t b = dirDesencolar();
    if (fase == FASE_PRUEBA) {
      if (b == listaBotones[pruebaIdx]) {
        errorPrueba = false;
        pruebaIdx++;
        if (pruebaIdx >= nLista) fase = FASE_AJUSTE;
      } else {
        errorPrueba = true;                // se sigue esperando el correcto
        botonLlego = b;
      }
      sucio = true;
    } else {                               // FASE_AJUSTE
      if (mandoOk) {
        if (b == 0 && ajuste > -50) { ajuste -= 10; sucio = true; }
        else if (b == 4 && ajuste < 50) { ajuste += 10; sucio = true; }
      }
      if (b == 6) { listo = true; sucio = false; return; }   // a jugar
    }
  }

  if (sucio) {
    if (fase == FASE_PRUEBA) dibujarPrueba(); else dibujarAjuste();
    sucio = false;
  }
}

bool compListo() { return listo; }
int8_t compAjuste() { return ajuste; }

// ---------- Las tres zonas de la pantalla ----------

static void dibujarComprobacion() {
  if (crcOk) linea(Y_CRC, COL_TEXTO, "CRC        OK");
  else linea(Y_CRC, COL_ERROR, "CRC        MAL (cartucho no valido)");
  linea(Y_TITULO, COL_TEXTO, "GAME & WATCH %s", CARTUCHO_NOMBRE);
  if (errorFatal) return;                  // las zonas siguientes no aparecen
  if (resOk)
    linea(Y_PANTALLA, COL_TEXTO, "Pantalla   %dx%d  OK  (cartucho %dx%d)",
          (int)pantallaAncho(), (int)pantallaAlto(),
          (int)anchoPantalla, (int)altoPantalla);
  else
    linea(Y_PANTALLA, COL_ERROR, "Pantalla   %dx%d  MAL (cartucho %dx%d)",
          (int)pantallaAncho(), (int)pantallaAlto(),
          (int)anchoPantalla, (int)altoPantalla);
  if (botonesOk)
    linea(Y_BOTONES, COL_TEXTO, "Botones    %d  OK  (cartucho estilo %d)",
          (int)nJuego, (int)estiloCartucho);
  else
    linea(Y_BOTONES, COL_ERROR, "Botones    %d  MAL (cartucho estilo %d)",
          (int)nJuego, (int)estiloCartucho);
  // Los puertos, a modo informativo (la prueba de botones es la que decide)
  char buf[ANCHO_LINEA + 1];
  uint16_t definidos = botonesDefinidos();
  int n = snprintf(buf, sizeof(buf), "Puertos");
  for (uint8_t b = 0; b <= 8 && n < (int)sizeof(buf) - 8; b++)
    if (definidos & ((uint16_t)1 << b))
      n += snprintf(buf + n, sizeof(buf) - n, "  %d:%d",
                    (int)b, (int)botonPuerto(b));
  for (int8_t i = n; i < ANCHO_LINEA; i++) buf[i] = ' ';
  buf[ANCHO_LINEA] = 0;
  pantallaTexto(4, Y_PUERTOS, buf, COL_TEXTO);
  if (!startOk)
    linea(Y_PUERTOS + 12, COL_ERROR, "Falta el boton 6 (Start) en el GWS");
}

static void dibujarPrueba() {
  linea(Y_PRUEBA1, COL_TEXTO, "Prueba de botones (%d de %d)",
        (int)(pruebaIdx + 1), (int)nLista);
  for (uint8_t k = 0; k < nLista; k++) {
    uint8_t b = listaBotones[k];
    if (k < pruebaIdx)                     // los superados, marcados
      linea(Y_PRUEBA2 + 12 * k, COL_TEXTO, "Pulsa boton %d (%s): OK",
            (int)b, botonTexto(b));
    else if (k == pruebaIdx)               // el que se espera ahora
      linea(Y_PRUEBA2 + 12 * k, COL_TEXTO, "Pulsa boton %d (%s): pin %d",
            (int)b, botonTexto(b), (int)botonPuerto(b));
  }
  if (errorPrueba && pruebaIdx < nLista)
    linea(Y_PRUEBA2 + 12 * nLista, COL_ERROR,
          "esperaba el %d (%s), llego el %d (%s)",
          (int)listaBotones[pruebaIdx], botonTexto(listaBotones[pruebaIdx]),
          (int)botonLlego, botonTexto(botonLlego));
}

static void dibujarAjuste() {
  if (mandoOk) {
    linea(Y_VEL1, COL_TEXTO, "Velocidad (se ajusta con botones [0] y [4])");
    // La pausa resultante, en milisegundos: lo que de verdad se nota
    // (F6-I14). La misma cuenta que hara dirIniciar, en 32 bits.
    uint16_t pausa = (uint16_t)(((uint32_t)dirPausaBase() *
                                 (uint32_t)(100 - ajuste)) / 100);
    linea(Y_VEL2, COL_TEXTO, "< %+d%% >   pausa %d ms", (int)ajuste, (int)pausa);
  } else {
    linea(Y_VEL1, COL_TEXTO, "Velocidad: sin botones 0 y 4, se lanza con 0%%");
  }
  linea(Y_START, COL_TEXTO, "Pulsa [6] Start para jugar");
}
