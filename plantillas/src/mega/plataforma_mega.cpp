// La capa de plataforma del Mega (F6-I08): el shield TFT paralelo de
// MCUFRIEND y los botones del aparato. El objeto tft no sale de aqui; el
// comun pide y responde esta capa. La medida de RAM libre tambien es de
// cada placa (F6-I09). El cableado (pantalla y botones) viene del gws.h,
// el setup del aparato (F6-I10): no hay nada a mano en el codigo.

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <MCUFRIEND_kbv.h>
#include <plataforma.h>
#include <config.h>
#include <gws.h>

MCUFRIEND_kbv tft;

// El shield devuelve 0x1601, que la biblioteca no soporta, y se usa 0x1602,
// el de su familia con init (probado en el sketch pantalla_id, F6-I05). El
// ID vive ahora en el gws.h (F6-I10): es del aparato, como los pines.
// Con otro shield, cambia en el GWS (o 0 = usar readID()).
void pantallaIniciar() {
  uint16_t id = (PANTALLA_ID_MEGA != 0) ? PANTALLA_ID_MEGA : tft.readID();
  if (id == 0xD3D3 || id == 0xD3D0) id = 0x9486;  // solo escritura: ID fijo
  tft.begin(id);
  tft.setRotation(ROTACION_MEGA);            // gws.h: apaisada o vertical
}

uint16_t pantallaAncho() { return tft.width(); }
uint16_t pantallaAlto() { return tft.height(); }
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b) { return tft.color565(r, g, b); }

// Los botones del aparato (F6-I10): pines del gws.h, apretado = LOW
// (INPUT_PULLUP). El mapa es un bit por numero fisico del GWS; los bordes
// de bajada y el antirrebote los pone el director (dirPulsar).
uint16_t botonesLeer() {
  static bool lista = false;                 // los pines, una sola vez
  if (!lista) {
    pinMode(BOTON_0_MEGA, INPUT_PULLUP);     // IZQ (numero fisico 0)
    pinMode(BOTON_4_MEGA, INPUT_PULLUP);     // DER (4)
    pinMode(BOTON_6_MEGA, INPUT_PULLUP);     // Start (6)
    pinMode(BOTON_7_MEGA, INPUT_PULLUP);     // (7)
    pinMode(BOTON_8_MEGA, INPUT_PULLUP);     // (8)
    lista = true;
  }
  uint16_t mapa = 0;
  if (digitalRead(BOTON_0_MEGA) == LOW) mapa |= (uint16_t)1 << 0;
  if (digitalRead(BOTON_4_MEGA) == LOW) mapa |= (uint16_t)1 << 4;
  if (digitalRead(BOTON_6_MEGA) == LOW) mapa |= (uint16_t)1 << 6;
  if (digitalRead(BOTON_7_MEGA) == LOW) mapa |= (uint16_t)1 << 7;
  if (digitalRead(BOTON_8_MEGA) == LOW) mapa |= (uint16_t)1 << 8;
  return mapa;
}

uint32_t ramLibre() {
  extern int __heap_start, *__brkval;
  int v;
  return (uint32_t)((uintptr_t)&v - (__brkval ? (uintptr_t)__brkval : (uintptr_t)&__heap_start));
}
