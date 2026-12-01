// El motor de estados minimo de la prueba (F6-I02), ya en el nucleo comun
// (F6-I08): recorre la Secuencia del cartucho encendiendo y apagando
// segmentos con mgFijarSegmento. Es el andamiaje sobre el que se traducira
// el motor de estados del emulador (las rutas, el jugador, F6-I08).

#include <Arduino.h>
#include <tablas.h>
#include <config.h>

uint8_t cursor = 0;
uint8_t esperando = 0;

void meIniciar() {
  cursor = 0;
  esperando = 0;
  if (SECUENCIA_N == 0) {
    Serial.println(F("Sin Secuencia en el cartucho: no hay recorrido."));
    return;
  }
  mgFijarSegmento(SECUENCIA[0], true);
  mgPresentar();
}

void meTick() {
  if (SECUENCIA_N < 2) return;
  if (++esperando < TICKS) return;           // TICKS iteraciones por paso
  esperando = 0;
  mgFijarSegmento(SECUENCIA[cursor], false);
  cursor = (cursor + 1) % SECUENCIA_N;       // al llegar al final, vuelve a empezar
  mgFijarSegmento(SECUENCIA[cursor], true);
}
