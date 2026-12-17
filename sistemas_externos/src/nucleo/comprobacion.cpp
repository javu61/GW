// comprobacion.cpp (F6-I15): las pantallas de texto. La prueba de botones
// SE USA EN: todos los entornos que llevan nucleo (pruebas, juego y traza
// en ambas placas, y los de la via SD).
// depende solo del aparato: se hace una vez, al arrancar, y es
// informativa (los botones del gws.h en cualquier orden; Start dos veces
// se sale sin acabar). La pantalla de arranque depende del cartucho:
// nombre y CRC, resolucion y botones, ajuste de velocidad y Start; con un
// error de comprobacion Start no hace nada, pero la maquina no se bloquea
// (con el selector la salida sera volver a el, F6-I15). Ambas van por la
// misma ruta que el juego (botonesLeer, bordes de bajada y la cola del
// director, F6-I10), de modo que verifican tambien el antirrebote.
//
// La pantalla de arranque empieza con un CLS (grafIniciar, que no toca
// las marcas de los segmentos): al volver de una partida, la escena no
// puede quedar detras del texto (F6-I15). El ajuste de velocidad es una
// variable del programa: se conserva entre partidas y vuelve a 0% al
// apagar (F6-I15).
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
#include <carga.h>
#include <version.h>
#include <plataforma.h>
#include <grafico.h>
#include <director.h>
#include <tablas.h>

// La escala del texto la pone la plataforma (PANTALLA_TAM_TEXTO,
// plataforma.h): la fuente base mide 6x8 por caracter, multiplicado por
// ella. Las lineas se cuentan desde arriba, con su alto mas un respiro.
static const uint8_t ALTO_LINEA = 8 * PANTALLA_TAM_TEXTO + 4;   // 20 con 2
static const uint8_t ANCHO_CAR = 6 * PANTALLA_TAM_TEXTO;        // 12 con 2

static const uint8_t L_CRC = 0, L_TITULO = 1, L_PANTALLA = 2, L_BOTONES = 3;
static const uint8_t L_PUERTOS = 4, L_BUILD = 5;
static const uint8_t L_VEL1 = 7, L_VEL2 = 8, L_START = 10;

static uint16_t COL_TEXTO, COL_ERROR;

/**
 * Fila en píxeles de una línea de texto de las pantallas de comprobación.
 * @param n Número de línea (desde 0).
 * @return Coordenada Y de la línea.
 */
static uint16_t yLinea(uint8_t n) { return (uint16_t)n * ALTO_LINEA + 4; }

/**
 * El ancho que cabe, en caracteres, dentro de la pantalla (y del buffer).
 */
static uint8_t anchoLinea() {
  uint16_t ancho = (uint16_t)(pantallaAncho() - 4) / ANCHO_CAR;
  if (ancho > 44) ancho = 44;
  return (uint8_t)ancho;
}

/**
 * Escribe una linea completa, con relleno de espacios hasta el ancho fijo:
 * repintar encima tapa lo que habia, sin borrados.
 */
static void linea(uint16_t y, uint16_t color, const char *fmt, ...) {
  char buf[45];
  va_list args;
  va_start(args, fmt);
  vsnprintf(buf, sizeof(buf), fmt, args);
  va_end(args);
  uint8_t ancho = anchoLinea();
  for (uint8_t i = strlen(buf); i < ancho; i++) buf[i] = ' ';
  buf[ancho] = 0;
  pantallaTexto(4, y, buf, color);
}

/**
 * El resultado de las comprobaciones contra el cartucho (F6-I14), lo que
 * muestra pantallaArranque. El ajuste NO se toca aqui: es del programa y
 * se conserva entre partidas (F6-I15).
 */
static void dibujarAjuste();           // la zona del ajuste, definida al final

static bool crcOk, resOk, botonesOk, mandoOk, startOk, errorFatal;
static int8_t ajuste = 0;
static uint8_t nJuego = 0;

/**
 * Calcula las comprobaciones de la pantalla de arranque (CRC, resolución, botones de juego, mando y
 * Start) y si hay un error fatal que impide jugar.
 */
static void calcular() {
  crcOk = cartuchoValidado;              // lo dejo validarCartucho (F6-I06)
  resOk = (pantallaAncho() == anchoPantalla) &&
          (pantallaAlto() == altoPantalla);
  uint16_t definidos = botonesDefinidos();
  nJuego = 0;                            // los de juego: numeros 0 a 5
  for (uint8_t b = 0; b <= 5; b++)
    if (definidos & ((uint16_t)1 << b)) nJuego++;
  botonesOk = (nJuego >= estiloCartucho);  // "menor o igual" es correcto
  mandoOk = ((definidos & ((uint16_t)1 << 0)) != 0) &&
            ((definidos & ((uint16_t)1 << 4)) != 0);
  startOk = ((definidos & ((uint16_t)1 << 6)) != 0);
  errorFatal = !(crcOk && resOk && botonesOk && startOk);
}

/**
 * Una linea de la lista de botones: el hueco (o el OK) al principio, y
 * detras el numero, el pin y el nombre corto del gws.h.
 */
static void pintaBoton(uint16_t y, uint8_t b, bool hecho) {
  linea(y, COL_TEXTO, "%s B%d Pin %d (%s)",
        hecho ? "OK" : "__", (int)b, (int)botonPuerto(b), botonTexto(b));
}

// ---------- La prueba de botones (al arrancar el aparato, F6-I15) ----------
/**
 * Informativa y sin bloquear: se presenta cada boton del gws.h con su pin,
 * se marca su OK al pulsarlo (en cualquier orden) y se sale cuando estan
 * todos en OK o al pulsar A (el boton 6) por segunda vez, ya marcado.
 */
void pruebaBotones() {
  COL_TEXTO = pantallaColor(0, 0, 0);
  COL_ERROR = pantallaColor(255, 0, 0);
  grafIniciar();                         // la pantalla, limpia
  uint8_t lista[9], nLista = 0;
  bool ok[9] = {};
  uint16_t definidos = botonesDefinidos();
  for (uint8_t b = 0; b <= 8 && nLista < sizeof(lista); b++)
    if (definidos & ((uint16_t)1 << b)) lista[nLista++] = b;
  linea(yLinea(0), COL_TEXTO, "Prueba botones.");
  linea(yLinea(1), COL_TEXTO, "Pulsa para verificarlos,");
  linea(yLinea(2), COL_TEXTO, "A dos veces = fin");
  for (uint8_t k = 0; k < nLista; k++)
    pintaBoton(yLinea(3 + k), lista[k], false);
  uint8_t quedan = nLista;
  for (;;) {
    dirPulsar(botonesLeer());
    while (dirHayPulsacion()) {
      uint8_t b = dirDesencolar();
      uint8_t k = 0;
      while (k < nLista && lista[k] != b) k++;
      if (k == nLista) continue;         // un boton fuera del gws.h: nada
      if (!ok[k]) {
        ok[k] = true;
        quedan--;
        pintaBoton(yLinea(3 + k), lista[k], true);   // el OK, al principio
      } else if (b == 6) {
        return;                          // A por segunda vez: se sale sin
      }                                  // mas, acabada o no (F6-I15)
    }
    if (quedan == 0) return;             // todos en OK
    yield();
  }
}

// ---------- La pantalla de arranque del cartucho (F6-I15) ----------
/**
 * Por partida: el CLS, las comprobaciones y el ajuste; Start (6) devuelve
 * JUGAR. Con un error de comprobacion solo se muestra el CRC y el nombre
 * (nada de lo que depende del cartucho merece confianza, F6-I14) y Start
 * no hace nada: la salida sera volver al selector cuando exista SALIR.
 */
Arranque pantallaArranque() {
  COL_TEXTO = pantallaColor(0, 0, 0);
  COL_ERROR = pantallaColor(255, 0, 0);
  calcular();
  grafIniciar();                         // el CLS: sin la escena de la partida
  if (crcOk) linea(yLinea(L_CRC), COL_TEXTO, "CRC  OK");
  else linea(yLinea(L_CRC), COL_ERROR, "CRC  MAL (no valida)");
  linea(yLinea(L_TITULO), COL_TEXTO, "GAME & WATCH %s", nombreCartucho);
  // La version del programa (F6-I26), tambien con el cartucho en error:
  // se pinta antes del bloque de error fatal para que siempre se vea.
  linea(yLinea(L_BUILD), COL_TEXTO, "GW build %d via %s", GW_BUILD, cargaVia());
  if (errorFatal) {
    for (;;) {                           // Start sin efecto: no se juega
      dirPulsar(botonesLeer());
      yield();
    }
  }
  linea(yLinea(L_PANTALLA), COL_TEXTO, "Pantalla %dx%d OK",
        (int)pantallaAncho(), (int)pantallaAlto());
  linea(yLinea(L_BOTONES), COL_TEXTO, "Botones %d OK (est %d)",
        (int)nJuego, (int)estiloCartucho);
  char buf[45];                          // los puertos, informativos: la
  uint16_t definidos = botonesDefinidos();   // prueba de botones es la que
  int n = snprintf(buf, sizeof(buf), "Puertos");  // decide (F6-I14)
  for (uint8_t b = 0; b <= 8 && n < (int)sizeof(buf) - 4; b++)
    if (definidos & ((uint16_t)1 << b))
      n += snprintf(buf + n, sizeof(buf) - n, " %d", (int)botonPuerto(b));
  for (uint8_t i = n; i < anchoLinea(); i++) buf[i] = ' ';
  buf[anchoLinea()] = 0;
  pantallaTexto(4, yLinea(L_PUERTOS), buf, COL_TEXTO);
  dibujarAjuste();
  for (;;) {
    dirPulsar(botonesLeer());
    while (dirHayPulsacion()) {
      uint8_t b = dirDesencolar();
      if (mandoOk) {
        if (b == 0 && ajuste > -50) { ajuste -= 10; dibujarAjuste(); }
        else if (b == 4 && ajuste < 50) { ajuste += 10; dibujarAjuste(); }
      }
      if (b == 6) return JUGAR;
    }
    yield();
  }
}

static void dibujarAjuste() {
  if (mandoOk) {
    linea(yLinea(L_VEL1), COL_TEXTO, "Velocidad [0] y [4]");
    // La pausa resultante, en milisegundos: lo que de verdad se nota
    // (F6-I14). La misma cuenta que hara dirIniciar, en 32 bits.
    uint16_t pausa = (uint16_t)(((uint32_t)dirPausaBase() *
                                 (uint32_t)(100 - ajuste)) / 100);
    linea(yLinea(L_VEL2), COL_TEXTO, "< %+d%% >  pausa %d ms",
          (int)ajuste, (int)pausa);
  } else {
    linea(yLinea(L_VEL1), COL_TEXTO, "Sin botones 0 y 4: 0%");
  }
  linea(yLinea(L_START), COL_TEXTO, "Pulsa [6] Start para jugar");
}

/**
 * El ajuste conservado: jugar() se lo pasa a dirIniciar en cada partida.
 */
int8_t ajusteVigente() { return ajuste; }
