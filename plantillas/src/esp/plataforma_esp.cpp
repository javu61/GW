// La capa de plataforma del ESP32 (F6-I08): la TFT SPI ILI9341 de 2,8
// pulgadas. Esqueleto: pendiente de la primera prueba de la pantalla
// (F6-I91/I92). El objeto tft no sale de aqui; el comun pide y responde
// esta capa. La medida de RAM libre tambien es de cada placa (F6-I09).

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <plataforma.h>
#include <config.h>

// Cableado de la ILI9341 (hardware del aparato): SCL->GPIO18 y SDA->GPIO23
// son los del SPI de hardware (VSPI); MISO queda sin conectar. VCC y BLK
// van a 3,3 V, GND comun (F6-I08).
#define PIN_CS   5
#define PIN_DC   2
#define PIN_RES  4

// El constructor con tres pines usa el SPI de hardware (SCK 18, MOSI 23).
Adafruit_ILI9341 tft(PIN_CS, PIN_DC, PIN_RES);

void pantallaIniciar() {
  tft.begin(40000000);                 // 40 MHz (F6-I91)
  tft.setRotation(ROTACION);           // config.h: apaisada o vertical
}

uint16_t pantallaAncho() { return tft.width(); }
uint16_t pantallaAlto() { return tft.height(); }
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b) { return tft.color565(r, g, b); }

uint32_t ramLibre() { return ESP.getFreeHeap(); }
