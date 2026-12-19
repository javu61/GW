// El director (F6-I10): el reloj de la partida, la entrada y el azar, la
// SE USA EN: todos los entornos que llevan nucleo (pruebas, juego y traza
// en ambas placas, y los de la via SD).
// traduccion de juegoDirector.js. Comun a las dos placas: llama a los
// motores (tablas.h) y a la entrada (botonesLeer, plataforma.h) y no sabe
// nada de hardware. La regla de la casa (F6-I10): lo que declara el GWC
// (Bloque 1, configCartucho) siempre se respeta; las constantes de aqui
// son solo el respaldo para cuando el cartucho calla.

#include <Arduino.h>
#include <director.h>
#include <plataforma.h>
#include <grafico.h>
#include <tablas.h>

// ---------- El azar (F3-I4): LCG de 16 bits ----------
static const uint16_t SEMILLA = 0x1A2B;      // misma semilla = misma partida
static const uint16_t LCG_A = 25173, LCG_C = 13849;
static uint16_t estadoLCG = SEMILLA;

uint16_t dirAleatorio(uint16_t max) {
  if (max == 0) return 0;
  // La aritmetica se hace en 32 bits y se corta a 16: el corte ES el
  // modulo del uint16 (y en el Mega, int de 16 bits con signo, no puede
  // hacer la multiplicacion directamente). Se usan los bits ALTOS: con a
  // y c impares el bit 0 alterna 0,1,0,1 y un modulo 2 daria siempre lo
  // mismo (REVISION #3 del simulador).
  estadoLCG = (uint16_t)((uint32_t)estadoLCG * LCG_A + LCG_C);
  return (uint16_t)((estadoLCG >> 8) % max);
}

// ---------- La cola de pulsaciones (F3-I2): FIFO con tapa ----------
// La llena la maquina (via dirPulsar), la vacia el motor de estados al
// empezar cada tick. Con tapa llena se descarta: mas de 8 pulsaciones sin
// consumir es un martilleo, no un jugador.
static const uint8_t TAPA = 8;
static uint8_t cola[TAPA];
static uint8_t colaInicio = 0, colaTamano = 0;

// El mapa de la plataforma trae un bit por numero fisico del GWS (bit n =
// boton n). Bordes de bajada con antirrebote: una pulsacion por apretada
// (la maquina real no repite manteniendo apretado). La ventana de 30 ms se
// mide desde el ULTIMO borde visto, aceptado o no (Fase 8, prueba real):
// si se midiera desde la pulsacion aceptada, un contacto que rebota mas
// de 30 ms (un cable tocado a masa, un boton malo) entra varias veces,
// porque cada rebote cae fuera de la ventana del PRIMERO.
static uint16_t mapaPrevio = 0;
static unsigned long ultimaPulsacion[16];

void dirPulsar(uint16_t mapa) {
  unsigned long ahora = millis();
  uint16_t nuevos = mapa & (uint16_t)~mapaPrevio;    // de no apretado a apretado
  mapaPrevio = mapa;
  for (uint8_t n = 0; n < 16; n++) {
    uint16_t bit = (uint16_t)1 << n;
    if (!(nuevos & bit)) continue;
    unsigned long desde = ahora - ultimaPulsacion[n];
    ultimaPulsacion[n] = ahora;      // todo borde cuenta: corre la ventana
    if (desde < 30) continue;        // rebote: se ignora
    if (colaTamano >= TAPA) continue;                // la tapa: descartada
    cola[(colaInicio + colaTamano) % TAPA] = n;
    colaTamano++;
  }
}

bool dirHayPulsacion() { return colaTamano > 0; }

uint8_t dirDesencolar() {
  if (colaTamano == 0) return 0;
  uint8_t n = cola[colaInicio];
  colaInicio = (colaInicio + 1) % TAPA;
  colaTamano--;
  return n;
}

uint8_t dirPendientes() { return colaTamano; }

// ---------- El reloj (F5-I10): el tick, sin setTimeout ----------
// El contrato del simulador: el reloj nunca se corta y entre tick y tick
// se atiende la entrada. Aqui: dirTick no bloquea (millis decide) y el
// loop queda libre para leer los botones.
static unsigned long horaUltimo = 0;
static uint16_t pausaBase = 500, pausaVig = 500;
static uint16_t minimoVigente = 0;    // el minimo de la aceleracion, ya
                                      // escalado por el ajuste (F6-I14)
static uint16_t ticksPartida = 0;

/**
 * La pausa que declara el cartucho, sin el ajuste de usuario (F6-I14):
 * la pantalla de comprobacion la muestra escalada al valor elegido.
 */
uint16_t dirPausaBase() {
  return (configCartucho.pausaSimulador > 0)
    ? configCartucho.pausaSimulador : 500;   // el respaldo historico (F4-I2)
}

// ---------- La politica de rutas (F4-I2) ----------
// El TOTAL de rutas lanzadas sube con cada lanzamiento y NUNCA baja (es
// la progresion de la partida); el MAXIMO de simultaneas nace en 1 y sube
// cada vez que el total alcanza un multiplo de rutas.aumentarCada. Sin
// campo en el cartucho (el Parachute), la regla historica: maximo 1.
static uint16_t rutasLanzadas = 0, maxSimultaneas = 1;

void dirIniciar(uint8_t tipo, int8_t ajustePct) {
  // El director no toca la pantalla ni los segmentos (F6-I15): el CLS lo
  // hace jugar() con grafIniciar ANTES de meIniciar, de modo que nada
  // limpia las marcas de los segmentos despues de meIniciar.
  (void)tipo;                            // 0,1,2: Game A/B/R (de momento igual)
  ticksPartida = 0;
  // El ajuste de usuario va ENCIMA de lo que declara el cartucho (F6-I14),
  // la primera excepcion acotada a la regla "el GWC manda". Un porcentaje
  // sobre la base y sobre el minimo de la aceleracion; la cuenta en 32
  // bits, porque el int del Mega es de 16 y base*150 desborda.
  pausaBase = (uint16_t)(((uint32_t)dirPausaBase() *
                          (uint32_t)(100 - ajustePct)) / 100);
  minimoVigente = (configCartucho.acelMinimo > 0)
    ? (uint16_t)(((uint32_t)configCartucho.acelMinimo *
                  (uint32_t)(100 - ajustePct)) / 100)
    : 0;
  pausaVig = pausaBase;
  rutasLanzadas = 0;                     // la progresion, a cero (F4-I2)
  maxSimultaneas = 1;
  estadoLCG = SEMILLA;                   // la partida arranca con la semilla
  colaInicio = 0; colaTamano = 0;        // cola limpia
  mapaPrevio = 0;
  horaUltimo = millis();
}

/**
 * La aceleracion (F4-I2): cada N ticks de PARTIDA la pausa vigente baja
 * "resta" ms, sin bajar de "minimo" ni subir jamas de la base. Cuenta
 * ticks de partida, no de reloj: el motor es determinista. El cartucho
 * que no la declara (el Parachute) no acelera.
 */
static void acelerar() {
  if (configCartucho.acelCada == 0) return;
  if (ticksPartida % configCartucho.acelCada != 0) return;
  uint16_t nueva = (pausaVig > configCartucho.acelResta)
    ? pausaVig - configCartucho.acelResta : 0;
  if (nueva < minimoVigente) nueva = minimoVigente;   // ya viene escalado
                                                      // por el ajuste (F6-I14)
  if (nueva > pausaBase) nueva = pausaBase;
  pausaVig = nueva;
}

void dirTick() {
  unsigned long ahora = millis();
  if (ahora - horaUltimo < pausaVig) return;   // aun no toca
  horaUltimo = ahora;
#ifdef GW_MEDIR_TIEMPOS
  // F8-I08: medida del periodo real (de inicio a inicio) y del trabajo del
  // tick. Sin esta opcion el codigo es el de produccion: medir no cambia
  // lo que se mide. El entorno tiempos-mega / tiempos-esp32 la activa.
  const unsigned long tInicio = micros();
#endif
  if (meTerminada()) return;             // partida acabada (F6-I15): el reloj
                                         // se detiene; jugar() sale del bucle y
                                         // el rearranque pasa por pantallaArranque
  meTick();                                    // motor de estados
  mgPresentar();                               // motor grafico: las marcas
  grafPresentar();                             // el vuelco de la placa
  ticksPartida++;
  acelerar();
#ifdef GW_MEDIR_TIEMPOS
  // Una linea por tick: "p <inicio_us> <trabajo_us> <pausa_ms>". La pausa es
  // la VIGENTE ya acelerada: la que regira el periodo que viene, asi la
  // medida dice tambien que pausa aplica de verdad el aparato. micros() da
  // la resolucion que millis() no tiene para el jitter.
  Serial.print(F("p "));
  Serial.print(tInicio);
  Serial.print(' ');
  Serial.print(micros() - tInicio);
  Serial.print(' ');
  Serial.println(pausaVig);
#endif
}

uint16_t dirRutaLanzada() {
  rutasLanzadas++;
  if (configCartucho.rutasCada > 0 &&
    rutasLanzadas % configCartucho.rutasCada == 0) maxSimultaneas++;
  return maxSimultaneas;
}

uint16_t dirMaxRutas() { return maxSimultaneas; }
uint16_t dirPausaVigente() { return pausaVig; }
