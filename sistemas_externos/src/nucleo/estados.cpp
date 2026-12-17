// El motor de estados (F6-I11 + F6-I12): la traduccion de juegoMotorEstados.js
// SE USA EN: todos los entornos que llevan nucleo (pruebas, juego y traza
// en ambas placas, y los de la via SD).
// completa. La parte I trajo el jugador y las rutas (el paso 1 ENTRADA y el 2
// RUTAS del tick, F5-I15); la parte II cierra el tick con los pasos que
// faltaban, en el orden del simulador (duodecima iteracion): ADICIONALES,
// FIN DEL DESENLACE, SECUENCIA, CONTADORES EN PANTALLA, ACOMPANANTES y FIN
// DE PARTIDA. En C++ la limpieza la hace mgPresentar al consumir las banderas
// cambio y la presentacion la cierra el director tras el tick (dirTick:
// meTick, mgPresentar, grafPresentar, F6-I10), asi que el motor no repite
// esos pasos.
//
// El GWC manda (F6-I10): los enlaces y las rutas vienen del Bloque 3, la
// politica de lanzamiento y el fin de partida del Bloque 1 (via director y
// configCartucho), la Secuencia del Bloque 4; las constantes de aqui son la
// tabla MOVER y la tabla del siete segmentos, que en el simulador tambien
// viven en el codigo (F3-I3, F4-I9).

#include <Arduino.h>
#if defined(__AVR__)                 // en el ESP32 la cabecera es <pgmspace.h>
#include <avr/pgmspace.h>
#else
#include <pgmspace.h>
#endif
#include <tablas.h>
#include <director.h>

static const uint8_t SIN_ENLACE = 255;             // el nulo del formato GWC
static const uint8_t MAX_REPETICIONES_RUTA = 2;    // la variedad (F3-I8)

// Tipos del Bloque 3: 0 jugador, 1 juego, 2 inicio, 3 vida, 4 muerte,
// 5 digito, 6 contador, 7 cartucho, 8 adicional, 9 inicioAdicional.
//
// _esDeRuta (politica de lanzamiento, F3-I5) y _esCadena (barrido, F3-I8)
// coinciden en el GWC: solo los tipos 1 y 2, fuera las barras de un digito
// (las enciende su presentacion, F4-I9) y los secundarios de un
// "mostrar junto a" (los sincroniza su principal, F5-I15 A1). Los iconos de
// familia (3/4) quedan fuera por tipo: son PRESENTACION de sus contadores,
// nunca arte que el barrido recorra (correccion del 21-10-2026).

// ---------- El estado de la partida (declarado una vez, arriba) ----------
static uint8_t compDe[GWC_SEGMENTOS_N];            // principal -> acompanante
static bool idsBarras[GWC_SEGMENTOS_N];            // barras de un digito
static bool idsSecundarios[GWC_SEGMENTOS_N];       // secundarios de mostrarJunto
static bool congelada = false;                     // desenlace en marcha
static bool desenlaceMuerte = false;               // y es ciclo de MUERTE
static bool marcaDesenlace[GWC_SEGMENTOS_N];       // eslabones del desenlace
static bool animados[GWC_SEGMENTOS_N];             // encendidos por la Secuencia
static uint8_t secContador = 0;                    // ticks desde el ultimo
static int8_t secIdx = -1;                         // -1: inactiva

/**
 * Indica si un segmento es de ruta: de tipo 1 o 2, y que no sea de barra ni secundario.
 * @param i Índice del segmento.
 * @return true si es de ruta.
 */
static bool esDeRuta(uint8_t i) {
  uint8_t t = segmentos[i].tipo;
  if (t != 1 && t != 2) return false;
  if (idsBarras[i]) return false;
  if (idsSecundarios[i]) return false;
  return true;
}

/**
 * Enciende o apaga un segmento y marca el cambio solo si el estado es distinto.
 * @param i Índice del segmento.
 * @param v true para encenderlo.
 */
static void setVis(uint8_t i, bool v) {            // enciende/apaga si cambia
  if (visible[i] != v) { visible[i] = v; cambio[i] = true; }
}

// ---------- El jugador (F3-I3) ----------

static uint8_t jugador = SIN_ENLACE;               // indice al Bloque 3

/**
 * Los cuatro pasos de _buscarJugador: la marca del disenador, el primero de
 * tipo jugador (0), el primero con red de enlaces (la red del jugador) y el
 * primero de la lista (el salvavidas).
 */
static uint8_t buscarJugador() {
  for (uint8_t i = 0; i < nSegmentos; i++)
    if (segmentos[i].primero) return i;
  for (uint8_t i = 0; i < nSegmentos; i++)
    if (segmentos[i].tipo == 0) return i;
  for (uint8_t i = 0; i < nSegmentos; i++)
    if (segmentos[i].izquierda != SIN_ENLACE ||
        segmentos[i].derecha != SIN_ENLACE ||
        segmentos[i].arriba != SIN_ENLACE ||
        segmentos[i].abajo != SIN_ENLACE) return i;
  return (nSegmentos > 0) ? 0 : SIN_ENLACE;
}

/**
 * Mover es cambiar de segmento, no desplazarlo (F3-I3): se sigue el enlace
 * que la autoria dibujo desde el segmento ACTUAL; sin enlace (el borde de
 * la red: el bote ya esta en el ultimo hueco), la pulsacion se consume y el
 * jugador se queda donde esta. Nunca se tocan coordenadas.
 * enlace: 0 izquierda, 1 derecha, 2 arriba, 3 abajo.
 */
static void moverJugador(uint8_t enlace) {
  if (jugador >= nSegmentos) return;
  uint8_t destino = SIN_ENLACE;
  if (enlace == 0) destino = segmentos[jugador].izquierda;
  else if (enlace == 1) destino = segmentos[jugador].derecha;
  else if (enlace == 2) destino = segmentos[jugador].arriba;
  else if (enlace == 3) destino = segmentos[jugador].abajo;
  if (destino >= nSegmentos) return;               // 255 (nulo) o fuera de lista
  mgFijarSegmento(jugador, false);                 // el hueco que se deja...
  mgFijarSegmento(destino, true);                  // ...y el que se ocupa
  jugador = destino;                               // el nuevo es el jugador
}

/**
 * La tabla MOVER (F3-I3): boton fisico -> enlace. Constante del programa,
 * como en el simulador. Los numeros que no estan aqui (6/7/8...) no mueven
 * al jugador: sus pulsaciones se consumen y no hacen nada.
 */
static uint8_t enlaceDeBoton(uint8_t boton) {
  switch (boton) {
    case 0: return 0;                              // IZQ
    case 4: return 1;                              // DER
    default: return SIN_ENLACE;                    // Start y demas: sin efecto
  }
}

/**
 * El paso 1 del tick (F3-I2): vacia la cola del director, FIFO, una
 * pulsacion = un paso en orden de llegada. La reduccion a ejes ("combinar")
 * no se traduce de momento: el Parachute no la declara.
 * CONGELACION (duodecima iteracion): con un desenlace en marcha el jugador
 * NO responde; las pulsaciones se consumen sin efecto (como en la maquina
 * real, que ignora los botones durante la animacion de muerte).
 */
static void aplicarEntrada() {
  if (congelada) {
    while (dirHayPulsacion()) dirDesencolar();
    return;
  }
  while (dirHayPulsacion()) {
    uint8_t enlace = enlaceDeBoton(dirDesencolar());
    if (enlace != SIN_ENLACE) moverJugador(enlace);
  }
}

// ---------- Contadores internos (F4-I9) y fin de partida (F3-I11) ----------

static int16_t contadoresInternos[4];              // cuatro por partida
static int16_t inicialesInternos[4];               // para la muerte direccional
static bool dirAscendente[4];                      // la direccion de cada interno

// Una presentacion numerica (F4-I9 v3): un contador tipo 6 bien formado,
// con su interno, su "presentar el cero" y las posiciones de digito reales
// (cada una es un "8" del arte; las barras las enciende presentaContadores).
struct Presentacion {
  uint8_t nContador;                               // 0..3: el interno
  uint8_t nPos;                                    // 1..4 posiciones
  uint8_t digito[4];                               // indice de cada posicion
  bool presentarCero;
};
static const uint8_t MAX_PRESENTACIONES = 4;
static Presentacion presentaciones[MAX_PRESENTACIONES];
static uint8_t nPresentaciones = 0;

static bool contadoresSucios = false;              // hubo ajuste desde el ultimo
                                                   // refresco (nada periodico)

// La tabla del siete segmentos (F4-I9): que barras (a-g) enciende cada
// digito. La trae el sistema; el autor solo dibuja el "8". En PROGMEM.
static const char TABLA_SIETE[10][8] PROGMEM = {
  "abcdef", "bc", "abged", "abgcd", "fgbc",
  "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"
};

/**
 * Traduce salvadoContador/muerteContador (1..4) al indice del interno (0..3);
 * nulo o fuera de rango, -1 (no se toca nada).
 */
static int8_t numeroDeContador(uint8_t v) {
  if (v == SIN_ENLACE || v == 0 || v > 4) return -1;
  return (int8_t)(v - 1);
}

/**
 * Ajusta un contador interno (F4-I9): sube o baja una unidad segun la
 * DIRECCION que declara el segmento de contador que usa ese interno (el
 * primero que se encuentre); sin contador en pantalla, decide el mecanismo
 * de fin por iconos (F3-I11): vidas descendente, muertes ascendente. El
 * descendente no baja de cero; el ascendente no se corta por arriba: la
 * presentacion puede quedarse sin digitos, pero el valor sigue (F6-I12).
 */
static void ajustarContador(uint8_t n) {
  bool ascendente = true;
  bool declarada = false;
  for (uint8_t i = 0; i < nSegmentos && !declarada; i++) {
    if (segmentos[i].tipo == 6 && segmentos[i].contadorInterno == n + 1) {
      ascendente = segmentos[i].ascendente;
      declarada = true;
    }
  }
  if (!declarada) {
    ascendente = !(configCartucho.finMecanismo == 1 && n == 0);
  }
  if (ascendente) contadoresInternos[n]++;
  else if (contadoresInternos[n] > 0) contadoresInternos[n]--;   // no baja de 0
}

/**
 * PREPARA los contadores (F4-I9 v3): por cada contador tipo 6 bien formado
 * levanta su presentacion jerarquica. El contador es un ficticio del editor:
 * sus posiciones son TODAS digitos enlazados (digito_1, unidades,
 * OBLIGATORIO, a digito_4) y cada digito tipo 5 resuelve sus SIETE barras
 * por barra_a..barra_g. Las barras quedan marcadas en idsBarras (fuera del
 * barrido de rutas). Incompleto, avisa por el serie y se salta, sin romper
 * la partida.
 */
static void prepararContadores() {
  for (uint8_t i = 0; i < nSegmentos; i++) idsBarras[i] = false;
  nPresentaciones = 0;
  for (uint8_t i = 0; i < nSegmentos; i++) {
    if (segmentos[i].tipo != 6) continue;
    uint8_t d0 = segmentos[i].digito[0];
    if (d0 >= nSegmentos || segmentos[d0].tipo != 5) {
      Serial.println(F("motor: un contador no enlaza su digito de unidades; no se presenta"));
      continue;
    }
    uint8_t posiciones[4];
    uint8_t nPos = 0;
    bool completa = true;
    for (uint8_t k = 0; k < 4 && completa; k++) {
      uint8_t d = segmentos[i].digito[k];
      if (d == SIN_ENLACE) break;                  // sin mas digitos: fin
      if (d >= nSegmentos || segmentos[d].tipo != 5) {
        Serial.println(F("motor: un enlace de digito no es un digito; se presentan las posiciones que hay"));
        break;
      }
      for (uint8_t b = 0; b < 7 && completa; b++)  // las SIETE barras, o nada
        if (segmentos[d].barra[b] >= nSegmentos) {
          Serial.println(F("motor: a un digito le faltan barras; se presentan las posiciones que hay"));
          completa = false;
        }
      if (completa) posiciones[nPos++] = d;
    }
    if (nPos == 0) continue;
    if (nPresentaciones >= MAX_PRESENTACIONES) {
      Serial.println(F("motor: demasiados contadores en el cartucho; los ultimos no se presentan"));
      continue;
    }
    for (uint8_t p = 0; p < nPos; p++)             // TODAS las barras de todas
      for (uint8_t b = 0; b < 7; b++)              // las posiciones, fuera del
        idsBarras[segmentos[posiciones[p]].barra[b]] = true;  // barrido
    uint8_t n = segmentos[i].contadorInterno;      // el interno (1..4 -> 0..3)
    Presentacion &pr = presentaciones[nPresentaciones++];
    pr.nContador = (n == 0) ? 0 : (uint8_t)((n - 1) & 0x03);
    pr.nPos = nPos;
    for (uint8_t k = 0; k < nPos; k++) pr.digito[k] = posiciones[k];
    pr.presentarCero = segmentos[i].presentarCero;
  }
}

/**
 * PRESENTA los contadores en pantalla (F4-I9): parte el valor del interno en
 * digitos y enciende en cada posicion las barras reales que la tabla marca.
 * Blancos a la izquierda mientras el valor cabe; cuenta kilometrica (99, 00,
 * 01...) al pasarse de 10^n; y "presentar el cero": si no, el valor cero
 * deja la zona vacia. Solo se llama al iniciar y tras un ajuste (nada
 * periodico); solo marca cambio lo que cambia.
 */
static void presentaContadores() {
  for (uint8_t p = 0; p < nPresentaciones; p++) {
    Presentacion &pr = presentaciones[p];
    uint8_t n = pr.nPos;
    int32_t valor = contadoresInternos[pr.nContador];
    char texto[4];                                 // n <= 4
    if (valor == 0 && !pr.presentarCero) {
      texto[0] = 0;                                // todo en blanco
    } else {
      int32_t pot = 1;                             // 10^n
      for (uint8_t k = 0; k < n; k++) pot *= 10;
      int32_t v = (valor >= pot) ? (valor % pot) : valor;  // kilometrico
      for (uint8_t k = 0; k < n; k++) texto[k] = ' ';      // blancos a la izq.
      texto[n] = 0;
      uint8_t k = n;
      if (v == 0) texto[n - 1] = '0';
      else while (k > 0 && v > 0) { k--; texto[k] = (char)('0' + (v % 10)); v /= 10; }
    }
    for (uint8_t k = 0; k < n; k++) {
      // la posicion k=0 es la de las UNIDADES; el texto se lee de izquierda
      // a derecha, asi que esta posicion lee el ULTIMO caracter
      char ch = texto[n - 1 - k];
      for (uint8_t q = 0; q < 7; q++) {            // las barras a..g
        bool debe = false;
        if (ch >= '0' && ch <= '9') {
          const char *fila = TABLA_SIETE[ch - '0'];
          for (uint8_t e = 0; e < 7; e++) {
            char c = (char)pgm_read_byte(&fila[e]);
            if (c == 0) break;
            if (c == (char)('a' + q)) { debe = true; break; }
          }
        }
        setVis(segmentos[pr.digito[k]].barra[q], debe);
      }
    }
  }
}

// ---------- Las familias de iconos (F3-I11) ----------

static uint8_t famV[GWC_SEGMENTOS_N], nFamV = 0;   // vida, en su orden
static uint8_t famM[GWC_SEGMENTOS_N], nFamM = 0;   // muerte, en su orden

// La familia de vida o de muerte (F3-I11), ordenada por su CADENA de
// "siguiente" (correccion del 21-10-2026): la cabeza es el icono al que
// NADIE de la familia apunta (debe ser una sola); recorrido con guarda de
// ciclos. Si no forma UNA cadena completa (sin cabeza unica, rota o con
// ciclo), respaldo: la numeracion del disenador (valorInicial, el campo
// "contador" del GWI). Se calcula UNA vez por partida (meIniciar).
static uint8_t ordenF[GWC_SEGMENTOS_N];
static bool vistoF[GWC_SEGMENTOS_N];

/**
 * Construye la lista de segmentos de un tipo, ordenada por su valor inicial.
 * @param tipo Tipo de segmento de la familia.
 * @param fam Tabla donde se deja la lista de índices.
 * @param nFam Número de segmentos de la familia (salida).
 */
static void construirFamilia(uint8_t tipo, uint8_t *fam, uint8_t &nFam) {
  nFam = 0;
  for (uint8_t i = 0; i < nSegmentos; i++)
    if (segmentos[i].tipo == tipo) fam[nFam++] = i;
  for (uint8_t a = 1; a < nFam; a++) {             // respaldo: por valorInicial
    uint8_t v = fam[a];
    int8_t b = (int8_t)(a - 1);
    while (b >= 0 && segmentos[fam[b]].valorInicial > segmentos[v].valorInicial) {
      fam[b + 1] = fam[b];
      b--;
    }
    fam[b + 1] = v;
  }
  if (nFam < 2) return;
  uint8_t cabeza = SIN_ENLACE, nCabezas = 0;
  for (uint8_t a = 0; a < nFam; a++) {
    bool apuntado = false;
    for (uint8_t b = 0; b < nFam && !apuntado; b++)
      if (segmentos[fam[b]].siguiente == fam[a] && fam[b] != fam[a])
        apuntado = true;
    if (!apuntado) { cabeza = fam[a]; nCabezas++; }
  }
  if (nCabezas != 1) return;                       // respaldo: numeracion
  for (uint8_t i = 0; i < nSegmentos; i++) vistoF[i] = false;
  uint8_t nOrden = 0, actual = cabeza;
  while (actual < nSegmentos && !vistoF[actual] && nOrden < nFam) {
    vistoF[actual] = true;
    ordenF[nOrden++] = actual;
    actual = segmentos[actual].siguiente;
  }
  if (nOrden != nFam) return;                      // rota o con ciclo: respaldo
  for (uint8_t k = 0; k < nFam; k++) fam[k] = ordenF[k];
}

/**
 * SINCRONIZA las familias con sus contadores internos (F3-I11; correccion
 * del 21-10-2026): SIN puerta de mecanismo, toda familia presente se
 * sincroniza con su contador. VIDA: encendidos los PRIMEROS n (interno 1).
 * MUERTE: encendidos los ULTIMOS n, donde n es el numero de muertes segun la
 * direccion del interno 2: ascendente, su valor directo; descendente (un
 * digito de vidas 3->0), lo RESTADO desde el inicial; asi cada muerte
 * enciende UNO nuevo y ninguno se apaga nunca. Ocurre junto a la
 * presentacion numerica, nada periodico.
 */
static void sincronizarIconos() {
  if (nFamV > 0) {
    int16_t nV = contadoresInternos[0];
    if (nV < 0) nV = 0;
    if (nV > (int16_t)nFamV) nV = nFamV;
    for (uint8_t k = 0; k < nFamV; k++)
      setVis(famV[k], (uint16_t)(k + 1) <= (uint16_t)nV);   // primeros n
  }
  if (nFamM > 0) {
    int16_t muertes = dirAscendente[1]
      ? contadoresInternos[1]
      : (int16_t)(inicialesInternos[1] - contadoresInternos[1]);
    if (muertes < 0) muertes = 0;
    if (muertes > (int16_t)nFamM) muertes = nFamM;
    for (uint8_t k = 0; k < nFamM; k++)
      setVis(famM[k], (uint16_t)(k + 1) > (uint16_t)(nFamM - muertes)); // ultimos n
  }
}

// ---------- La colision: el punto que decide (F3-I8) ----------

/**
 * El aterrizaje (correccion del 21-10-2026): la cadena llega a un icono de
 * familia y TERMINA ahi; el icono NO se enciende ni la cadena lo recorre.
 * Cuenta el desenlace UNA vez en el contador de su familia (muerte ->
 * interno 2, vida -> interno 1, respetando la direccion) y la
 * sincronizacion presenta el que toque.
 */
static void contarAterrizaje(uint8_t icono) {
  ajustarContador(segmentos[icono].tipo == 4 ? 1 : 0);
  contadoresSucios = true;
}

/**
 * La DECISION (F3-I8): el punto de colision visible NO avanza por
 * siguiente; decide. Lee la bandera visible del segmento del jugador
 * senalado: encendido, colision POSITIVA (cadena salvado); sin iluminar,
 * NEGATIVA (cadena muerte). El contador marcado se ajusta UNA sola vez,
 * salvo que la cadena aterrice en la familia con el MISMO contador. Sin
 * cadena en el enlace, el elemento desaparece.
 */
static void decidirColision(uint8_t i) {
  uint8_t j = segmentos[i].colision;
  bool positiva = (j < nSegmentos) && visible[j];
  uint8_t enlace = positiva ? segmentos[i].salvado : segmentos[i].muerte;
  int8_t nCont = numeroDeContador(positiva ? segmentos[i].salvadoContador
                                           : segmentos[i].muerteContador);
  bool aterriza = (enlace < nSegmentos) &&
    (segmentos[enlace].tipo == 3 || segmentos[enlace].tipo == 4);
  int8_t nFamilia = aterriza ? (segmentos[enlace].tipo == 4 ? 1 : 0) : -1;
  if (nCont >= 0 && nCont != nFamilia) {           // la cuenta, UNA sola vez
    ajustarContador((uint8_t)nCont);
    contadoresSucios = true;
  }
  if (aterriza) contarAterrizaje(enlace);
  setVis(i, false);                                // el punto decide y se apaga
  Serial.print(F("Colision "));
  if (positiva) Serial.print(F("POSITIVA (rescate)"));
  else Serial.print(F("NEGATIVA (muerte)"));
  if (nCont >= 0) {
    Serial.print(F(", contador "));
    Serial.print((int)nCont + 1);
    Serial.print(F(": "));
    Serial.print((int)contadoresInternos[nCont]);
  }
  Serial.println();
  if (enlace >= nSegmentos) return;                // sin cadena o enlace roto
  if (aterriza) return;                            // el icono lo presenta el sync
  setVis(enlace, true);                            // la cadena de desenlace nace
  if (esDeRuta(enlace)) {                          // un eslabon de juego: congela
    congelada = true;
    marcaDesenlace[enlace] = true;
    if (!positiva) desenlaceMuerte = true;         // SOLO el ciclo de muerte
    if (desenlaceMuerte && secIdx >= 0) {
      // al NACER el ciclo de muerte, la Secuencia se INTERRUMPE
      // COMPLETAMENTE (23-10): el activo desaparece, sin marca de animado y
      // contador a cero; no reanuda por donde iba, se lanza DE NUEVO.
      uint8_t s = secuenciaCartucho.segmentos[secIdx];
      if (s < nSegmentos && animados[s]) { setVis(s, false); animados[s] = false; }
      secIdx = -1;
      secContador = 0;
    }
  }
}

// ---------- Las rutas (F3-I5, F4-I2, F5-I15) ----------

static uint8_t nVivas = 0;                         // contadas MIRANDO la pantalla
static uint8_t ultimasRutas[MAX_REPETICIONES_RUTA];   // la memoria de variedad
static uint8_t nUltimas = 0;
static bool foto[GWC_SEGMENTOS_N];                 // la foto previa del barrido
static uint8_t inicios[GWC_SEGMENTOS_N];           // los inicios, por su ruta

/**
 * Deciden esta pasada los puntos de colision y las rutas que llegan a uno
 * (la decision ocurre EL MISMO tick en que el punto se enciende, F3-I8).
 */
static bool esDecisor(uint8_t i) {
  if (segmentos[i].colision != SIN_ENLACE) return true;
  uint8_t sig = segmentos[i].siguiente;
  return sig < nSegmentos && segmentos[sig].colision != SIN_ENLACE;
}

/**
 * La accion de un eslabon de la foto en la fase 2.
 */
static void actuarRuta(uint8_t i) {
  if (congelada && !marcaDesenlace[i]) {
    setVis(i, true);                               // espera: sigue donde estaba
    return;
  }
  if (segmentos[i].colision != SIN_ENLACE) {       // punto de colision: decide
    decidirColision(i);
    return;
  }
  uint8_t sig = segmentos[i].siguiente;
  if (sig >= nSegmentos) return;                   // final sin colision: muere
  uint8_t t = segmentos[sig].tipo;
  if (t == 3 || t == 4) {                          // aterriza en la familia
    contarAterrizaje(sig);                         // (correccion del 21-10-2026)
    return;
  }
  setVis(sig, true);                               // el hueco ya quedo libre
  if (marcaDesenlace[i]) marcaDesenlace[sig] = true;   // la marca se propaga
  if (segmentos[sig].colision != SIN_ENLACE)       // decide el mismo tick
    decidirColision(sig);
}

/**
 * El paso 2: BARRIDO EN DOS FASES (F5-I15). Foto previa de los encendidos de
 * cadena; fase 1: TODOS dejan su casilla a la vez; fase 2: cada uno actua
 * (enciende su siguiente, decide o muere). Asi el resultado no depende del
 * orden de la lista. Exclusiones de la foto (duodecima iteracion): los
 * encendidos por la SECUENCIA no los avanza el barrido (salvo que la cadena
 * del desenlace los haya tomado: bug del 23-10) y, con el juego CONGELADO,
 * solo avanza la cadena marcada.
 */
static void barridoRutas() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    foto[i] = visible[i] && esDeRuta(i) &&
      (!animados[i] || marcaDesenlace[i]) &&
      (!congelada || marcaDesenlace[i]);
  }
  for (uint8_t i = 0; i < nSegmentos; i++)         // fase 1: todos se mueven,
    if (foto[i]) mgFijarSegmento(i, false);        // ninguno sigue encendido
  for (uint8_t i = 0; i < nSegmentos; i++)         // fase 2: primero los que
    if (foto[i] && esDecisor(i)) actuarRuta(i);    // DECIDEN (F5-I15: si una
  for (uint8_t i = 0; i < nSegmentos; i++)         // decision congela, esperan
    if (foto[i] && !esDecisor(i)) actuarRuta(i);   // todas las demas)
}

/**
 * Contar las vivas MIRANDO LA PANTALLA (F5-I15): fuera las barras y los
 * secundarios (esDeRuta), los eslabones del desenlace (su cuenta no es de
 * la politica) y los encendidos por la Secuencia.
 */
static void contarVivas() {
  nVivas = 0;
  for (uint8_t i = 0; i < nSegmentos; i++)
    if (visible[i] && esDeRuta(i) && !marcaDesenlace[i] && !animados[i])
      nVivas++;
}

/**
 * Lanza una ruta nueva (F3-I5/F4-I2): mientras las vivas sean menos que el
 * maximo de simultaneas del director (con el tope de seguridad del numero
 * de inicios), elige entre los inicios ordenados por su numero de ruta, con
 * la regla de variedad (F3-I8). CONGELACION: con un desenlace en curso no
 * se lanza nada.
 */
static void lanzarRuta() {
  if (congelada) return;
  uint8_t nInicios = 0;
  for (uint8_t i = 0; i < nSegmentos; i++) {       // insercion por ruta: el
    if (segmentos[i].tipo != 2) continue;          // orden del simulador
    uint8_t j = nInicios++;
    while (j > 0 && segmentos[inicios[j - 1]].ruta > segmentos[i].ruta) {
      inicios[j] = inicios[j - 1];
      j--;
    }
    inicios[j] = i;
  }
  if (nInicios == 0) return;                       // sin inicios, no nace nada
  uint16_t maxSim = dirMaxRutas();
  if (maxSim > nInicios) maxSim = nInicios;        // tope de seguridad (F4-I2)
  if (nVivas >= maxSim) return;
  bool excluir = false;                            // la variedad (F3-I8)
  uint8_t saturada = 0;
  if (nUltimas == MAX_REPETICIONES_RUTA && nInicios > 1) {
    saturada = ultimasRutas[0];
    if (ultimasRutas[1] == saturada) {
      for (uint8_t j = 0; j < nInicios && !excluir; j++)
        if (segmentos[inicios[j]].ruta != saturada) excluir = true;
    }
  }
  uint8_t nCandidatos = excluir ? (uint8_t)(nInicios - 1) : nInicios;
  uint8_t elegido = (uint8_t)dirAleatorio(nCandidatos);
  uint8_t visto = 0, elegidoIdx = inicios[0];
  for (uint8_t j = 0; j < nInicios; j++) {         // los candidatos, en orden:
    uint8_t idx = inicios[j];                      // sin la saturada si toca
    if (excluir && segmentos[idx].ruta == saturada) continue;
    if (visto == elegido) { elegidoIdx = idx; break; }
    visto++;
  }
  mgFijarSegmento(elegidoIdx, true);               // la ruta nace encendida
  if (nUltimas == MAX_REPETICIONES_RUTA) {         // la memoria corta, al dia
    ultimasRutas[0] = ultimasRutas[1];
    nUltimas = 1;
  }
  ultimasRutas[nUltimas++] = segmentos[elegidoIdx].ruta;
  nVivas++;                                        // nace una viva mas
  dirRutaLanzada();                                // el director cuenta el
}                                                  // lanzamiento (F4-I2)

// ---------- Adicionales, Secuencia y acompanantes (duodecima/13.a) ----------

/**
 * ADICIONALES (tipos 8 y 9): viven en bucles PROPIOS, independientes de las
 * rutas y de las colisiones; avanzan SIEMPRE (la congelacion para el juego,
 * no la decoracion) y se salta lo que la Secuencia tenga encendido.
 */
static void avanzarAdicionales() {
  for (uint8_t i = 0; i < nSegmentos; i++) {       // la foto previa (criterio
    uint8_t t = segmentos[i].tipo;                 // del barrido de rutas)
    foto[i] = visible[i] && (t == 8 || t == 9) && !animados[i];
  }
  for (uint8_t i = 0; i < nSegmentos; i++) {
    if (!foto[i]) continue;
    uint8_t sig = segmentos[i].siguiente;
    if (sig == SIN_ENLACE) continue;               // fijo: no hay bucle
    if (sig >= nSegmentos) { setVis(i, false); continue; }  // roto: muere
    setVis(i, false);
    setVis(sig, true);
  }
}

/**
 * SECUENCIA del cartucho (Bloque 4, F6-I12): animacion periodica de hasta
 * cinco segmentos encendidos EN ORDEN, uno por tick; relanzada cada "ticks".
 * Sus encendidos llevan la marca de animados. Suspendida SOLO mientras corre
 * un CICLO DE MUERTE (23-10): ni las colisiones ni un desenlace salvado la
 * paran; y si fue interrumpida, espera y se lanza desde su primer segmento.
 */
static void avanzarSecuencia() {
  if (secuenciaCartucho.n == 0) return;
  if (desenlaceMuerte) return;
  if (secIdx >= 0) {                               // animando: apagar el
    uint8_t actual = secuenciaCartucho.segmentos[secIdx];   // actual y seguir
    if (actual < nSegmentos && animados[actual]) {
      setVis(actual, false);
      animados[actual] = false;
    }
    secIdx++;
    if (secIdx >= (int8_t)secuenciaCartucho.n) {
      secIdx = -1;                                 // animacion terminada
      secContador = 0;                             // relanza tras n + m ticks
      return;
    }
  } else {
    secContador++;
    uint8_t cadencia = secuenciaCartucho.ticks;
    if (cadencia == 0) cadencia = 1;
    if (secContador < cadencia) return;
    secContador = 0;
    secIdx = 0;                                    // lanzamiento
  }
  uint8_t s = secuenciaCartucho.segmentos[secIdx];
  if (s >= nSegmentos) { secIdx = -1; secContador = 0; return; }
  animados[s] = true;
  setVis(s, true);
}

/**
 * ACOMPANANTES ("mostrar junto a", 13.a iteracion): el pase final del tick
 * copia al secundario el encendido de su principal, en CUALQUIER contexto.
 * EXCEPCION: el secundario encendido por la SECUENCIA sola, que ella manda.
 * Asimetrico: el secundario nunca altera al principal.
 */
static void sincronizarAcompanantes() {
  for (uint8_t i = 0; i < nSegmentos; i++) {
    uint8_t j = compDe[i];
    if (j >= nSegmentos) continue;                 // sin acompanante
    if (animados[j] && visible[j]) continue;       // la Secuencia lo maneja
    if (visible[j] != visible[i]) setVis(j, visible[i]);
  }
}

// ---------- El fin de partida (F3-I11) ----------

static bool terminada = false;

bool meTerminada() { return terminada; }

/**
 * Por iconos (vida: ninguno visible; muerte: la familia completa); el fin
 * por CONTADOR lo detecta el tick con su foto previa (transicion >0 -> 0).
 * Sin mecanismo declarado (Bloque 1), la partida nunca termina.
 */
static void comprobarFin() {
  if (terminada) return;
  if (configCartucho.finMecanismo == 1) {
    // F9-I11: la familia de vida debe EXISTIR (como en la muerte); con
    // nFamV == 0 la partida terminaria en el primer tick.
    if (nFamV > 0) {
      bool ninguno = true;
      for (uint8_t k = 0; k < nFamV && ninguno; k++)
        if (visible[famV[k]]) ninguno = false;
      if (ninguno) { terminada = true; Serial.println(F("Partida terminada (mecanismo vida)")); }
    }
  } else if (configCartucho.finMecanismo == 2) {
    if (nFamM > 0) {
      bool todos = true;
      for (uint8_t k = 0; k < nFamM && todos; k++)
        if (!visible[famM[k]]) todos = false;
      if (todos) { terminada = true; Serial.println(F("Partida terminada (mecanismo muerte)")); }
    }
  }
}

// ---------- El tick del motor ----------

void meIniciar() {
  mgIniciar();                                     // todo apagado, como el JS
  jugador = buscarJugador();                       // la partida empieza por el
  nVivas = 0;                                      // jugador (F3-I3)
  nUltimas = 0;
  terminada = false;
  congelada = false;
  desenlaceMuerte = false;
  contadoresSucios = false;
  secContador = 0;
  secIdx = -1;
  for (uint8_t i = 0; i < nSegmentos; i++) {
    marcaDesenlace[i] = false;
    animados[i] = false;
    idsBarras[i] = false;
    idsSecundarios[i] = false;
    compDe[i] = SIN_ENLACE;
  }
  for (uint8_t i = 0; i < nSegmentos; i++) {       // acompanantes: el mapa
    uint8_t j = segmentos[i].mostrarJunto;         // principal -> secundario
    if (j < nSegmentos) {                          // (el motor solo lee el lado
      compDe[i] = j;                               // del principal, 13.a iter.)
      idsSecundarios[j] = true;
    }
  }
  for (uint8_t n = 0; n < 4; n++) {                // los internos nacen al valor
    contadoresInternos[n] = 0;                     // inicial declarado (F4-I9);
    inicialesInternos[n] = 0;                      // la direccion, la del
    dirAscendente[n] = true;                       // segmento tipo 6 (o nula)
  }
  for (uint8_t i = 0; i < nSegmentos; i++) {
    if (segmentos[i].tipo != 6) continue;
    uint8_t n = segmentos[i].contadorInterno;
    if (n == 0 || n > 4) continue;
    n--;
    contadoresInternos[n] = segmentos[i].valorInicial;
    inicialesInternos[n] = segmentos[i].valorInicial;
    dirAscendente[n] = segmentos[i].ascendente;
  }
  // Nacimiento de los ADICIONALES: sin siguiente = FIJO encendido (el
  // helicoptero); con siguiente = APAGADO, lo enciende su bucle; un
  // inicioAdicional nace ENCENDIDO (duodecima iteracion).
  for (uint8_t i = 0; i < nSegmentos; i++) {
    uint8_t t = segmentos[i].tipo;
    if (t == 8 && segmentos[i].siguiente == SIN_ENLACE) mgFijarSegmento(i, true);
    else if (t == 9) mgFijarSegmento(i, true);
  }
  construirFamilia(3, famV, nFamV);                // las familias, UNA vez
  construirFamilia(4, famM, nFamM);
  if (configCartucho.finMecanismo == 1)            // fin por iconos de vida:
    contadoresInternos[0] = nFamV;                 // las vidas iniciales salen
                                                   // de contarla (F3-I11)
  prepararContadores();                            // las presentaciones nacen
  presentaContadores();                            // el valor inicial, en pantalla
  sincronizarIconos();                             // las familias, en pantalla
  sincronizarAcompanantes();                       // y sus secundarios (A2)
  contadoresSucios = false;
  if (jugador < nSegmentos) mgFijarSegmento(jugador, true);
}

void meTick() {
  if (terminada) return;                 // doble seguridad (F3-I11); el
                                         // rearranque con Start lo hace el
                                         // director (F6-I12)
  // Foto PREVIA del contador de fin (F3-I11): la partida termina en la
  // TRANSICION de >0 a 0, no estando en 0.
  int16_t prevFin = -1;
  if (configCartucho.finMecanismo == 3 && configCartucho.finContador >= 1)
    prevFin = contadoresInternos[configCartucho.finContador - 1];
  aplicarEntrada();                                // 1. ENTRADA: la cola
  barridoRutas();                                  // 2. RUTAS: el barrido
  contarVivas();                                   //    el recuento de la pantalla
  lanzarRuta();                                    //    y el lanzamiento, si toca
  avanzarAdicionales();                            // 3b. ADICIONALES: siempre
  if (congelada) {                                 // 3c. FIN DEL DESENLACE:
    bool queda = false;                            //    muerto el ultimo eslabon
    for (uint8_t i = 0; i < nSegmentos && !queda; i++)     // marcado, la bandera
      if (visible[i] && marcaDesenlace[i]) queda = true;   // cae y la Secuencia,
    if (!queda) {                                          // ya interrumpida al
      congelada = false;                                   // nacer el ciclo de
      desenlaceMuerte = false;                             // muerte, cuenta de nuevo
      for (uint8_t i = 0; i < nSegmentos; i++) marcaDesenlace[i] = false;
    }
  }
  avanzarSecuencia();                              // 3d. SECUENCIA
  if (contadoresSucios) {                          // 4. CONTADORES EN PANTALLA:
    presentaContadores();                          //    solo si una decision (o
    sincronizarIconos();                           //    un aterrizaje) toco alguno
    contadoresSucios = false;
  }
  sincronizarAcompanantes();                       // 4b. ACOMPANANTES
  comprobarFin();                                  // 5. FIN DE PARTIDA
  if (!terminada && prevFin > 0 && configCartucho.finContador >= 1 &&
    contadoresInternos[configCartucho.finContador - 1] == 0) {
    terminada = true;                              // la transicion >0 -> 0
    Serial.println(F("Partida terminada (mecanismo contador)"));
  }
}
