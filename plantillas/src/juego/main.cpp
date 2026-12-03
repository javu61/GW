// El juego (F6-I15): la estructura del bucle, un nivel por responsabilidad.
// setup() inicia la pantalla y prueba los botones del aparato (una vez);
// loop() repite selector() y juego(): el selector provisional carga el
// cartucho de gwc.h (el real, F7-I01, sustituira solo esta funcion) y
// juego() encadena las partidas de ese cartucho: pantalla de arranque,
// partida y pantalla de fin. jugar() es la UNICA entrada a una partida,
// con el orden fijo que exige el CLS: nada que limpie las marcas de los
// segmentos puede ejecutarse despues de meIniciar, asi que el CLS
// (grafIniciar) va antes; el director ya no toca la pantalla. Los bucles
// internos bloquean la funcion pero no el programa: en cada vuelta atienden
// la entrada (dirPulsar) y el reloj (dirTick), y el yield deja respirar al
// ESP32 (F6-I15).

#include <Arduino.h>
#include <plataforma.h>
#include <grafico.h>
#include <comprobacion.h>
#include <tablas.h>
#include <director.h>

// El fin de partida (F6-I15): la escena queda congelada, se escribe FIN y
// se espera por la cola del director: A (6) reinicia la partida y R (8)
// sale al selector (F6-I16). Devuelve true si toca salir. Cuando haya una
// pantalla de fin real, solo cambia esta funcion.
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

// La partida (F6-I15): el orden fijo del CLS. dirIniciar no toca la
// pantalla; grafIniciar rellena con el fondo SIN tocar marcas; meIniciar
// deja la escena inicial MARCADA (y mgIniciar dentro); mgPresentar la
// pinta ya, sin esperar a la primera pausa; grafPresentar la vuelca a la
// placa (en el Mega no hace nada; el ESP32 lo necesitara, F6-I91).
static void jugar() {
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

// El bucle de las partidas de un cartucho (F6-I15): de pantallaArranque a
// pantallaFin; al terminar, A (6) encadena otra partida y R (8) devuelve el
// control al selector, que recarga el cartucho (F6-I16).
static void juego() {
  for (;;) {
    if (pantallaArranque() == SALIR) return;
    jugar();
    if (pantallaFin()) return;
  }
}

// El selector provisional (F6-I15): carga el cartucho de gwc.h. Cuando
// llegue el selector real (F7-I01) esta carga sera suya y juego() no cambia.
static void selector() {
  bool ok = validarCartucho();         // deja cartuchoValidado (F6-I14)
  if (ok) ok = parsearCartucho();
  if (!ok) Serial.println(F("Cartucho no valido o no interpretable"));
                                       // en pantalla lo dice el CRC (F6-I14)
}

void setup() {
  Serial.begin(115200);
  pantallaIniciar();                 // primero la pantalla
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

void loop() {
  selector();                        // elige y carga el cartucho
  juego();                           // las partidas de ese cartucho
}
