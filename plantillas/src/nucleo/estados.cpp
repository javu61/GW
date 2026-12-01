// El motor de estados (F6-I11): la traduccion de juegoMotorEstados.js,
// parte I, el jugador y las rutas (los contadores, la Secuencia del
// Bloque 4, la colision, la congelacion y el fin de partida, con I12).
// El tick conserva el orden del simulador (F5-I15): 0) LIMPIEZA, 1) ENTRADA,
// 2) RUTAS y 3) PRESENTACION. En C++ la limpieza la hace mgPresentar al
// consumir las banderas cambio y la presentacion la cierra el director tras
// el tick (dirTick: meTick, mgPresentar, grafPresentar, F6-I10), asi que el
// motor solo ejecuta los pasos 1 y 2.
//
// El GWC manda (F6-I10): los enlaces y las rutas vienen del Bloque 3, la
// politica de lanzamiento del Bloque 1 via director (F6-I10); las constantes
// de aqui son solo la tabla MOVER, que en el simulador tambien vive en el
// codigo (F3-I3): el dia que las reglas vengan del cartucho, viaja en el GWC.

#include <Arduino.h>
#include <tablas.h>
#include <director.h>

static const uint8_t SIN_ENLACE = 255;             // el nulo del formato GWC
static const uint8_t MAX_REPETICIONES_RUTA = 2;    // la variedad (F3-I8)

// Tipos del Bloque 3 que la parte I trata: las rutas de juego (1) y sus
// inicios (2). Los demas (vida/muerte 3/4, digitos, contadores,
// adicionales 8/9) llegan con I12 con sus consumidores.
static bool esDeRuta(uint8_t i) {
  return segmentos[i].tipo == 1 || segmentos[i].tipo == 2;
}

// ---------- El jugador (F3-I3) ----------

static uint8_t jugador = SIN_ENLACE;               // indice al Bloque 3

// Los cuatro pasos de _buscarJugador: la marca del disenador, el primero de
// tipo jugador (0), el primero con red de enlaces (la red del jugador) y el
// primero de la lista (el salvavidas).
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

// Mover es cambiar de segmento, no desplazarlo (F3-I3): se sigue el enlace
// que la autoria dibujo desde el segmento ACTUAL; sin enlace (el borde de
// la red: el bote ya esta en el ultimo hueco), la pulsacion se consume y el
// jugador se queda donde esta. Nunca se tocan coordenadas.
// enlace: 0 izquierda, 1 derecha, 2 arriba, 3 abajo.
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

// La tabla MOVER (F3-I3): boton fisico -> enlace. Constante del programa,
// como en el simulador. Los numeros que no estan aqui (6/7/8...) no mueven
// al jugador: sus pulsaciones se consumen y no hacen nada.
static uint8_t enlaceDeBoton(uint8_t boton) {
  switch (boton) {
    case 0: return 0;                              // IZQ
    case 4: return 1;                              // DER
    default: return SIN_ENLACE;                    // Start y demas: sin efecto
  }
}

// El paso 1 del tick (F3-I2): vacia la cola del director, FIFO, una
// pulsacion = un paso en orden de llegada. La reduccion a ejes ("combinar")
// no se traduce de momento: el Parachute no la declara.
static void aplicarEntrada() {
  while (dirHayPulsacion()) {
    uint8_t enlace = enlaceDeBoton(dirDesencolar());
    if (enlace != SIN_ENLACE) moverJugador(enlace);
  }
}

// ---------- Las rutas (F3-I5, F4-I2, F5-I15) ----------

static uint8_t nVivas = 0;                         // contadas MIRANDO la pantalla
static uint8_t ultimasRutas[MAX_REPETICIONES_RUTA];   // la memoria de variedad
static uint8_t nUltimas = 0;
static bool foto[GWC_SEGMENTOS_N];                 // la foto previa del barrido
static uint8_t inicios[GWC_SEGMENTOS_N];           // los inicios, por su ruta

// El paso 2: BARRIDO EN DOS FASES (F5-I15). Foto previa de los encendidos de
// cadena; fase 1: TODOS dejan su casilla a la vez; fase 2: cada uno actua
// (enciende su siguiente) o muere al final sin siguiente. Asi el resultado
// no depende del orden de la lista: dos rutas seguidas en la misma cadena
// avanzan las dos, y la que llega a un final donde otra muere sobrevive.
static void barridoRutas() {
  for (uint8_t i = 0; i < nSegmentos; i++)
    foto[i] = visible[i] && esDeRuta(i);
  for (uint8_t i = 0; i < nSegmentos; i++)         // fase 1: todos se mueven,
    if (foto[i]) mgFijarSegmento(i, false);        // ninguno sigue encendido
  for (uint8_t i = 0; i < nSegmentos; i++) {       // fase 2: cada uno actua
    if (!foto[i]) continue;
    uint8_t sig = segmentos[i].siguiente;
    if (sig < nSegmentos) mgFijarSegmento(sig, true);
    // sin siguiente: la ruta muere (su casilla ya quedo libre en la fase 1);
    // la colision y los puntos de decision llegan con I12
  }
}

// Contar las vivas MIRANDO LA PANTALLA, no apuntando nacimientos y muertes
// (F5-I15); se recalcula tras el barrido, antes de decidir el lanzamiento.
static void contarVivas() {
  nVivas = 0;
  for (uint8_t i = 0; i < nSegmentos; i++)
    if (visible[i] && esDeRuta(i)) nVivas++;
}

// Lanza una ruta nueva (F3-I5/F4-I2): mientras las vivas sean menos que el
// maximo de simultaneas del director (con el tope de seguridad del numero
// de inicios), elige entre los inicios ordenados por su numero de ruta, con
// la regla de variedad (F3-I8): si las ultimas lanzadas son la misma ruta y
// hay mas de un inicio, esa ruta queda fuera de los candidatos.
static void lanzarRuta() {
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

// ---------- El tick del motor ----------

void meIniciar() {
  mgIniciar();                                     // todo apagado, como el JS
  jugador = buscarJugador();                       // la partida empieza por el
  nVivas = 0;                                      // jugador (F3-I3)
  nUltimas = 0;
  if (jugador < nSegmentos) mgFijarSegmento(jugador, true);
  // encendido: la referencia visual de que el juego esta vivo (iniciar del
  // simulador)
}

void meTick() {
  // 0. LIMPIEZA (F5-I15): las banderas del tick anterior ya las consumio
  //    mgPresentar, que las apaga al presentarlas.
  aplicarEntrada();                                // 1. ENTRADA: la cola
  barridoRutas();                                  // 2. RUTAS: el barrido
  contarVivas();                                   //    el recuento de la pantalla
  lanzarRuta();                                    //    y el lanzamiento, si toca
  // 3. PRESENTACION: el director llama a mgPresentar tras meTick (F6-I10)
}
