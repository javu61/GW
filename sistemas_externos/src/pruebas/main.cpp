// La prueba del paracaidista (F6-I07) reconstruida sobre la base comun
// SE USA EN: los entornos pruebas-mega, pruebas-esp32 y pruebas-sd-mega.
// (F6-I08/I09): este main no sabe en que placa corre. La pantalla se le
// inicia con pantallaIniciar, el motor grafico le responde tras
// grafSegmento/grafPresentar y los bytes del cartucho llegan del modulo
// de carga (carga.h); cada entorno de platformio.ini elige los suyos.
// Medidas y pausa: F6-I02. La lectura del GWC y el montaje de las tablas:
// F6-I06 (y su algoritmo).

#include <Arduino.h>
#include <carga.h>
#include <version.h>
#include <plataforma.h>
#include <grafico.h>
#include <tablas.h>
#include <config.h>

// ---------- Director: bucle, medidas y pausa (F6-I02) ----------
unsigned long minimo = 0, acumulado = 0, maximo = 0;
unsigned long iteraciones = 0;
unsigned long ramMinima = ~0L;               // minimo historico de RAM (F6-I06)

/**
 * Valida e interpreta el cartucho de gwc.h, inicia la pantalla, dibuja la escena inicial y coloca
 * al jugador.
 */
void setup() {
  Serial.begin(115200);
  Serial.print(F("GW build "));
  Serial.print(GW_BUILD);
  Serial.print(F(" via "));
  Serial.println(cargaVia());
  if (!validarCartucho()) {
    Serial.println(F("GWC no valido: revisa include/gwc.h"));
    while (1) {}
  }
  if (!parsearCartucho()) {
    Serial.println(F("GWC no se interpreta"));
    while (1) {}
  }
  pantallaIniciar();                         // la capa de plataforma (F6-I08)
  Serial.print(F("Cartucho: "));
  Serial.print(nSprites);
  Serial.print(F(" sprites, "));
  Serial.print(nSegmentos);
  Serial.print(F(" segmentos, pantalla "));
  Serial.print(anchoPantalla);
  Serial.print(F("x"));
  Serial.println(altoPantalla);
  mgIniciar();                               // F6-I06: estados a falso
  Serial.print(F("RAM libre tras montar las tablas: "));
  Serial.println(ramLibre());
  minimo = ~0L;
  grafIniciar();                             // la escena inicial (F6-I09)
  meIniciar();                               // busca al jugador y lo enciende (F6-I11)
}

/**
 * Un tick del motor con su presentación en pantalla, midiendo su duración; cada 20 iteraciones
 * escribe por el serie el mínimo, la media y el máximo en microsegundos y la RAM libre.
 */
void loop() {
  unsigned long t0 = micros();
  meTick();                                  // marca los cambios
  mgPresentar();                             // grafSegmento por cada cambio
  grafPresentar();                           // el vuelco final (nada en el Mega)
  unsigned long t = micros() - t0;
  if (t < minimo) minimo = t;
  acumulado += t;
  if (t > maximo) maximo = t;
  {
    unsigned long ram = ramLibre();
    if (ram < ramMinima) ramMinima = ram;    // el minimo historico no se reinicia
  }
  iteraciones++;
  if (iteraciones % 20 == 0) {               // resumen cada 20 iteraciones (F6-I02)
    Serial.print(F("iter "));
    Serial.print(iteraciones);
    Serial.print(F("  us min/med/max: "));
    Serial.print(minimo);
    Serial.print(F("/"));
    Serial.print(acumulado / 20);
    Serial.print(F("/"));
    Serial.print(maximo);
    Serial.print(F("  RAM libre: "));
    Serial.print(ramLibre());
    Serial.print(F(" (min historico: "));
    Serial.print(ramMinima);
    Serial.println(F(")"));
    acumulado = 0;
    minimo = ~0L;
    maximo = 0;
  }
  delay(PAUSA_MS);
}
