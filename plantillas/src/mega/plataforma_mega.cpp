// La capa de plataforma del Mega (F6-I08): el shield TFT paralelo de
// MCUFRIEND. El objeto tft no sale de aqui; el comun pide y responde
// esta capa. La medida de RAM libre tambien es de cada placa (F6-I09):
// en el Mega, el hueco entre el monton y la pila.

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <MCUFRIEND_kbv.h>
#include <plataforma.h>
#include <config.h>

MCUFRIEND_kbv tft;

// El shield devuelve 0x1601, que la biblioteca no soporta, y se usa 0x1602,
// el de su familia con init (probado en el sketch pantalla_id, F6-I05).
// Era ID_PANTALLA de config.h y se muda aqui: es cosa del shield, no del
// juego (F6-I08). Con otro shield, cambia este valor (0 = usar readID()).
static const uint16_t ID_PANTALLA = 0x1602;

void pantallaIniciar() {
  uint16_t id = (ID_PANTALLA != 0) ? ID_PANTALLA : tft.readID();
  if (id == 0xD3D3 || id == 0xD3D0) id = 0x9486;  // solo escritura: ID fijo
  tft.begin(id);
  tft.setRotation(ROTACION);                 // config.h: apaisada o vertical
}

uint16_t pantallaAncho() { return tft.width(); }
uint16_t pantallaAlto() { return tft.height(); }
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b) { return tft.color565(r, g, b); }

uint32_t ramLibre() {
  extern int __heap_start, *__brkval;
  int v;
  return (uint32_t)((uintptr_t)&v - (__brkval ? (uintptr_t)__brkval : (uintptr_t)&__heap_start));
}
