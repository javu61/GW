// El juego (F6-I08/I10): el esqueleto real, el que ya no cambiara de forma
// cuando lleguen los motores, solo de contenido. El director manda el
// reloj (dirTick, sin bloquear el loop) y la entrada se atiende entre tick
// y tick (dirPulsar): el contrato del simulador (F6-I10). La pausa, la
// aceleracion y las rutas vienen del cartucho (Bloque 1); el GWC manda.
// El motor de estados sigue siendo el andamiaje de la Secuencia (F6-I02,
// hasta I11).

#include <Arduino.h>
#include <plataforma.h>
#include <grafico.h>
#include <tablas.h>
#include <director.h>

void setup() {
  Serial.begin(115200);
  if (!validarCartucho() || !parsearCartucho()) {
    Serial.println(F("Cartucho no valido o no interpretable"));
    while (1) {}
  }
  pantallaIniciar();
  mgIniciar();
  grafIniciar();
  meIniciar();

  // La serie del PRNG con la semilla estatica: la comparacion con el
  // simulador es el criterio de equivalencia de la pieza (F6-I10).
  // Despues, dirIniciar repone la semilla para la partida.
  Serial.print(F("PRNG aleatorio(10): "));
  for (uint8_t i = 0; i < 10; i++) {
    Serial.print(dirAleatorio(10));
    Serial.print(' ');
  }
  Serial.println();

  dirIniciar(0);                     // pausa del cartucho, semilla, cola limpia
  Serial.print(F("Pausa del cartucho: "));
  Serial.print(dirPausaVigente());
  Serial.println(F(" ms"));
}

void loop() {
  dirPulsar(botonesLeer());          // la entrada, entre tick y tick
  dirTick();                         // el reloj: decide si toca, no bloquea

  // Hasta I11 (el motor de estados es el consumidor de la cola):
  // diagnostico de las pulsaciones pendientes; con la tapa de 8 llena,
  // lo que llega se descarta y el contador se queda en 8.
  static uint8_t antes = 255;
  uint8_t pendientes = dirPendientes();
  if (pendientes != antes) {
    antes = pendientes;
    Serial.print(F("Pulsaciones en cola: "));
    Serial.println(pendientes);
  }
}
