// La capa de plataforma del ESP32 (F6-I08): la TFT SPI ILI9341 de 2,8
// SE USA EN: todos los entornos del ESP32 (pruebas, juego y traza).
// pulgadas y los botones del aparato. La pantalla quedo probada en el
// aparato real (F8-I01): el VSPI de fabrica (SCK=18, MOSI=23, MISO=19
// cableado) y el bus a 40 MHz. El objeto tft no sale de aqui; el comun
// pide y responde esta capa. La medida de RAM libre tambien es de cada
// placa (F6-I09). El cableado viene del gws.h, el setup del aparato
// (F6-I10): no hay nada a mano en el codigo.

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <plataforma.h>
#include <config.h>
#include <gws.h>

// Cableado de la ILI9341 (gws.h, montaje del A04): SCL->GPIO18 y
// SDA->GPIO23 son los del SPI de hardware (VSPI); el MISO va al GPIO19 y
// permite leer registros del controlador. VCC y BLK van a 3,3 V, GND
// comun (F6-I08).
Adafruit_ILI9341 tft(PANTALLA_CS_ESP32, PANTALLA_DC_ESP32, PANTALLA_RES_ESP32);

void pantallaIniciar() {
  tft.begin(40000000);                 // 40 MHz (F6-I91)
  tft.setRotation(ROTACION_ESP32);     // gws.h: apaisada o vertical
}

uint16_t pantallaAncho() { return tft.width(); }
uint16_t pantallaAlto() { return tft.height(); }
uint16_t pantallaColor(uint8_t r, uint8_t g, uint8_t b) { return tft.color565(r, g, b); }

/**
 * Los botones del aparato (F6-I10): pines del gws.h, apretado = LOW
 * (INPUT_PULLUP). El mapa es un bit por numero fisico del GWS; los bordes
 * de bajada y el antirrebote los pone el director (dirPulsar).
 */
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

/**
 * El texto de las pantallas del nucleo (F6-I14/I15), con la fuente base de
 * Adafruit_GFX a la escala PANTALLA_TAM_TEXTO (plataforma.h); la de bitmap
 * del selector de F7-I01 la sustituira aqui.
 */
void pantallaTexto(int16_t x, int16_t y, const char *t, uint16_t color) {
  tft.setTextSize(PANTALLA_TAM_TEXTO);
  tft.setTextColor(color);
  tft.setCursor(x, y);
  tft.print(t);
}

/**
 * El rectangulo liso (F9-I09): el resalte de la lista del selector.
 */
void pantallaRect(int16_t x, int16_t y, int16_t ancho, int16_t alto,
                  uint16_t color) {
  tft.fillRect(x, y, ancho, alto, color);
}

/**
 * RGB565 crudo en bloque (F9-I09): la miniatura del GWP en streaming. La
 * ILI9341 SPI: setAddrWindow y writePixels (F9-I91), la misma convencion
 * del vuelco por filas del fondo (grafico_esp).
 */
void pantallaPixeles(int16_t x, int16_t y, int16_t ancho, int16_t alto,
                     const uint16_t *colores) {
  tft.setAddrWindow(x, y, x + ancho - 1, y + alto - 1);
  tft.writePixels((uint16_t *)colores, ancho * alto);
}

/**
 * Los botones declarados en el gws.h (F6-I14): un bit por numero fisico.
 */
uint16_t botonesDefinidos() {
  uint16_t mapa = 0;
#ifdef BOTON_0_ESP32
  mapa |= (uint16_t)1 << 0;
#endif
#ifdef BOTON_4_ESP32
  mapa |= (uint16_t)1 << 4;
#endif
#ifdef BOTON_6_ESP32
  mapa |= (uint16_t)1 << 6;
#endif
#ifdef BOTON_7_ESP32
  mapa |= (uint16_t)1 << 7;
#endif
#ifdef BOTON_8_ESP32
  mapa |= (uint16_t)1 << 8;
#endif
  return mapa;
}

uint8_t botonPuerto(uint8_t n) {
  switch (n) {
#ifdef BOTON_0_ESP32
    case 0: return BOTON_0_ESP32;
#endif
#ifdef BOTON_4_ESP32
    case 4: return BOTON_4_ESP32;
#endif
#ifdef BOTON_6_ESP32
    case 6: return BOTON_6_ESP32;
#endif
#ifdef BOTON_7_ESP32
    case 7: return BOTON_7_ESP32;
#endif
#ifdef BOTON_8_ESP32
    case 8: return BOTON_8_ESP32;
#endif
  }
  return 0;                          // sin definir en el gws.h (F6-I14)
}

// Los nombres son del GWS, no de la placa: gws.h, sin apellido (F6-I14).
const char *botonTexto(uint8_t n) {
  switch (n) {
    case 0: return BOTON_0_NOMBRE;
    case 4: return BOTON_4_NOMBRE;
    case 6: return BOTON_6_NOMBRE;
    case 7: return BOTON_7_NOMBRE;
    case 8: return BOTON_8_NOMBRE;
  }
  return "";
}

uint32_t ramLibre() { return ESP.getFreeHeap(); }
