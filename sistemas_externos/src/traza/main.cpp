// La traza de equivalencia (F6-I16): misma partida en el simulador y en el
// SE USA EN: los entornos traza-mega y traza-esp32.
// Mega, para cerrar PA04 con datos. El programa no pinta en la pantalla mas
// que lo imprescindible: reproduce el flujo de jugar() (dirIniciar,
// grafIniciar, meIniciar, mgPresentar, un tick sin pulsaciones) y despues
// ejecuta TICKS ticks con un guion de pulsaciones determinista (el mismo
// del generador de la referencia: r = (t * 7 + 6699) % 5; r = 0 encola
// izquierda y r = 1 derecha). Tras cada tick vuelca por la serie una linea
// "t <bits>" con el estado visible[] de los segmentos del cartucho, en el
// mismo orden que el simulador (el de los registros del Bloque 3).
// La comparacion la hace pruebas/compararTraza.py contra
// pruebas/traza_parachute.json. La semilla es la del propio C++ (0x1A2B,
// sin API para cambiarla): el director ya la repone en dirIniciar.

#include <Arduino.h>
#include <carga.h>
#include <version.h>
#include <plataforma.h>
#include <grafico.h>
#include <comprobacion.h>
#include <tablas.h>
#include <director.h>

#define TRAZA_TICKS 300

/**
 * El guion de pulsaciones de la referencia: determinista y el mismo en
 * ambos lados. Devuelve el mapa de botonesLeer del tick t (0 = sin pulsar).
 */
static uint16_t guion(uint16_t t) {
  uint16_t r = (uint16_t)((t * 7UL + 6699UL) % 5UL);
  if (r == 0) return (uint16_t)(1 << 0);   // izquierda
  if (r == 1) return (uint16_t)(1 << 4);   // derecha
  return 0;
}

/**
 * Valida e interpreta el cartucho, arranca la partida con el orden fijo del CLS y ejecuta el tick
 * inicial, que la referencia no graba.
 */
void setup() {
  Serial.begin(115200);
  Serial.print(F("GW build "));
  Serial.print(GW_BUILD);
  Serial.print(F(" via "));
  Serial.println(cargaVia());
  pantallaIniciar();

  bool ok = validarCartucho();
  if (ok) ok = parsearCartucho();
  if (!ok) {
    Serial.println(F("TRAZA ERROR: cartucho no valido"));
    for (;;) yield();
  }

  Serial.println(F("TRAZA INICIO"));
  Serial.print(F("Cartucho: "));
  Serial.println(nombreCartucho);
  Serial.print(F("Segmentos: "));
  Serial.println(nSegmentos);

  // El arranque de la partida, el orden fijo del CLS (F6-I15), y el tick
  // inicial del simulador: arrancar() ejecuta un _tick inmediato y sin
  // pulsaciones que la referencia no graba.
  dirIniciar(0, 0);
  grafIniciar();
  meIniciar();
  mgPresentar();
  grafPresentar();
  dirTick();
}

/**
 * Un tick de la traza: aplica el guion de pulsaciones determinista y vuelca por el serie el estado
 * de los segmentos; al acabar los ticks o la partida anuncia TRAZA FIN y se detiene.
 */
void loop() {
  static uint16_t t = 0;
  if (t >= TRAZA_TICKS || meTerminada()) {
    Serial.println(F("TRAZA FIN"));
    for (;;) yield();                    // la traza es de una sola partida
  }
  delay(dirPausaVigente() + 2);          // el tick del simulador ya espera su pausa
  dirPulsar(guion(t));
  dirTick();
  Serial.print(t);
  Serial.print(' ');
  for (uint8_t i = 0; i < nSegmentos; i++) Serial.print(visible[i] ? '1' : '0');
  Serial.println();
  t++;
}
