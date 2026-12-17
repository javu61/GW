// El juego (F6-I15): la estructura del bucle, un nivel por responsabilidad.
// SE USA EN: los entornos juego-mega, juego-esp32 y juego-sd-mega.
// setup() inicia la pantalla y prueba los botones del aparato (una vez);
// loop() repite selector() y juego(): el selector provisional carga el
// cartucho de gwc.h (el real, F7-I01, sustituira solo esta funcion) y
// presenta la pantalla de selector (F6-I16), que espera una tecla;
// juego() encadena las partidas de ese cartucho: pantalla de arranque,
// partida y pantalla de fin. jugar() es la UNICA entrada a una partida,
// con el orden fijo que exige el CLS: nada que limpie las marcas de los
// segmentos puede ejecutarse despues de meIniciar, asi que el CLS
// (grafIniciar) va antes; el director ya no toca la pantalla. Los bucles
// internos bloquean la funcion pero no el programa: en cada vuelta atienden
// la entrada (dirPulsar) y el reloj (dirTick), y el yield deja respirar al
// ESP32 (F6-I15). Por la serie se anuncia cada fase (F6-I26): "Inicio",
// "Prueba teclas", "Selector" y "Comienza el juego"; si la serie repite una
// fase, el aparato se ha reiniciado, y la ultima fase dice donde fallo.

#include <Arduino.h>
#include <string.h>
#include <carga.h>
#include <version.h>
#include <plataforma.h>
#include <grafico.h>
#include <comprobacion.h>
#include <tablas.h>
#include <director.h>

/**
 * El fin de partida (F6-I15): la escena queda congelada, se escribe FIN y
 * se espera por la cola del director: A (6) reinicia la partida y R (8)
 * sale al selector (F6-I16). Devuelve true si toca salir. Cuando haya una
 * pantalla de fin real, solo cambia esta funcion.
 */
static bool pantallaFin() {
  pantallaTexto((int16_t)((pantallaAncho() - 3 * 6 * PANTALLA_TAM_TEXTO) / 2),
                (int16_t)(pantallaAlto() - 8 * PANTALLA_TAM_TEXTO - 8),
                "FIN", pantallaColor(0, 0, 0));
  for (;;) {
    dirPulsar(botonesLeer());
    while (dirHayPulsacion()) {
      uint8_t b = dirDesencolar();
      if (b == 8) return true;           // R: al selector (F6-I16)
      if (b == 6) return false;          // A: otra partida
    }
    yield();
  }
}

/**
 * La partida (F6-I15): el orden fijo del CLS. dirIniciar no toca la
 * pantalla; grafIniciar rellena con el fondo SIN tocar marcas; meIniciar
 * deja la escena inicial MARCADA (y mgIniciar dentro); mgPresentar la
 * pinta ya, sin esperar a la primera pausa; grafPresentar la vuelca a la
 * placa (en el Mega no hace nada; el ESP32 lo necesitara, F6-I91).
 */
static void jugar() {
  Serial.println(F("Comienza el juego"));
  dirIniciar(0, ajusteVigente());
  grafIniciar();
  meIniciar();
  mgPresentar();
  grafPresentar();
  Serial.print(F("Pausa del cartucho: "));
  Serial.print(dirPausaVigente());
  Serial.println(F(" ms"));
  while (!meTerminada()) {
    dirPulsar(botonesLeer());          // la entrada, entre ticks
    dirTick();                         // el reloj: decide si toca, no bloquea
    yield();
  }
}

/**
 * El bucle de las partidas de un cartucho (F6-I15): de pantallaArranque a
 * pantallaFin; al terminar, A (6) encadena otra partida y R (8) devuelve el
 * control al selector, que recarga el cartucho (F6-I16).
 */
static void juego() {
  for (;;) {
    if (pantallaArranque() == SALIR) return;
    jugar();
    if (pantallaFin()) return;
  }
}

/**
 * La pantalla del selector provisional (F6-I16): para distinguir en el
 * aparato el momento de elegir del de jugar. Muestra SELECTOR y debajo el
 * nombre del juego, que viaja en el Bloque 0 del GWC (F6-I16), y espera
 * cualquier tecla. Con el selector real (F7-I01) cambiara por la lista de
 * cartuchos.
 */
static void pantallaSelector() {
  grafIniciar();                       // el CLS: limpia la partida anterior
  const uint8_t ANCHO_CAR = 6 * PANTALLA_TAM_TEXTO;
  uint16_t y = (uint16_t)(pantallaAlto() / 2 - 8 * PANTALLA_TAM_TEXTO * 2);
  pantallaTexto((int16_t)((pantallaAncho() - 8 * ANCHO_CAR) / 2), (int16_t)y,
                "SELECTOR", pantallaColor(0, 0, 0));
  pantallaTexto((int16_t)((pantallaAncho() - strlen(nombreCartucho) * ANCHO_CAR) / 2),
                (int16_t)(y + 8 * PANTALLA_TAM_TEXTO * 2), nombreCartucho,
                pantallaColor(0, 0, 0));
  for (;;) {
    dirPulsar(botonesLeer());
    if (dirHayPulsacion()) {           // cualquier tecla sigue adelante
      while (dirHayPulsacion()) dirDesencolar();
      return;
    }
    yield();
  }
}

/**
 * El selector provisional (F6-I15): carga el cartucho de gwc.h y presenta
 * la pantalla de selector. Cuando llegue el selector real (F7-I01) la
 * carga y la eleccion seran suyas y juego() no cambia.
 */
static void selector() {
  Serial.println(F("Selector"));       // la fase por la serie (F6-I26):
                                       // localiza un bucle o un reinicio
  bool ok = validarCartucho();         // deja cartuchoValidado (F6-I14)
  if (ok) ok = parsearCartucho();
  if (!ok) Serial.println(F("Cartucho no valido o no interpretable"));
                                       // en pantalla lo dice el CRC (F6-I14)
  pantallaSelector();
}

/**
 * Inicia el serie y la pantalla, prueba los botones del aparato (una vez) e imprime la serie del
 * PRNG para compararla con el simulador.
 */
void setup() {
  Serial.begin(115200);
  Serial.print(F("GW build "));
  Serial.print(GW_BUILD);
  Serial.print(F(" via "));
  Serial.println(cargaVia());
  Serial.println(F("Inicio"));
  pantallaIniciar();                 // primero la pantalla
  Serial.println(F("Prueba teclas"));
  pruebaBotones();                   // los botones del aparato, solo al
                                     // arrancar y sin obligar (F6-I15)

  // La serie del PRNG con la semilla estatica: la comparacion con el
  // simulador es el criterio de equivalencia de la pieza (F6-I10).
  // Despues, dirIniciar repone la semilla para la partida.
  Serial.print(F("PRNG aleatorio(10): "));
  for (uint8_t i = 0; i < 10; i++) {
    Serial.print(dirAleatorio(10));
    Serial.print(' ');
  }
  Serial.println();
}

/**
 * Repite el selector y el juego del cartucho elegido.
 */
void loop() {
  selector();                        // elige y carga el cartucho
  juego();                           // las partidas de ese cartucho
}
