// La capa de plataforma del ESP32 (F6-I08): la TFT SPI ILI9341 de 2,8
// pulgadas y los botones del aparato. Esqueleto de pantalla: pendiente de
// la primera prueba (F6-I91/I92). El objeto tft no sale de aqui; el comun
// pide y responde esta capa. La medida de RAM libre tambien es de cada
// placa (F6-I09). El cableado viene del gws.h, el setup del aparato
// (F6-I10): no hay nada a mano en el codigo.

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <plataforma.h>
#include <config.h>
#include <gws.h>

// Cableado de la ILI9341 (gws.h): SCL->GPIO18 y SDA->GPIO23 son los del
// SPI de hardware (VSPI); MISO queda sin conectar. VCC y BLK van a 3,3 V,
// GND comun (F6-I08).
Adafruit_ILI9341 tft(PANTALLA_CS_ESP32, PANTALLA_DC_ESP32, PANTALLA_RES_ESP32);

void pantallaIniciar() {
  tft.begin(40000000);                 // 40 MHz (F6-I91)
  tft.setRotation(ROTACION_ESP32);     // gws.h: apaisada o vertical
}

uint16_t pantallaAncho() { return tft.width(); }
uint16_t pantallaAlto() { return tft.height(); }
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b) { return tft.color565(r, g, b); }

// Los botones del aparato (F6-I10): pines del gws.h, apretado = LOW
// (INPUT_PULLUP). El mapa es un bit por numero fisico del GWS; los bordes
// de bajada y el antirrebote los pone el director (dirPulsar).
uint16_t botonesLeer() {
  static bool lista = false;           // los pines, una sola vez
  if (!lista) {
    pinMode(BOTON_0_ESP32, INPUT_PULLUP);   // IZQ (numero fisico 0)
    pinMode(BOTON_4_ESP32, INPUT_PULLUP);   // DER (4)
    pinMode(BOTON_6_ESP32, INPUT_PULLUP);   // Start (6)
    pinMode(BOTON_7_ESP32, INPUT_PULLUP);   // (7)
    pinMode(BOTON_8_ESP32, INPUT_PULLUP);   // (8)
    lista = true;
  }
  uint16_t mapa = 0;
  if (digitalRead(BOTON_0_ESP32) == LOW) mapa |= (uint16_t)1 << 0;
  if (digitalRead(BOTON_4_ESP32) == LOW) mapa |= (uint16_t)1 << 4;
  if (digitalRead(BOTON_6_ESP32) == LOW) mapa |= (uint16_t)1 << 6;
  if (digitalRead(BOTON_7_ESP32) == LOW) mapa |= (uint16_t)1 << 7;
  if (digitalRead(BOTON_8_ESP32) == LOW) mapa |= (uint16_t)1 << 8;
  return mapa;
}

uint32_t ramLibre() { return ESP.getFreeHeap(); }
