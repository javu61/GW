// La capa de plataforma del Mega (F6-I08): el shield TFT paralelo de
// SE USA EN: todos los entornos del Mega (pruebas, juego, los de la via
// SD y la traza).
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

/**
 * El shield devuelve 0x1601, que la biblioteca no soporta, y se usa 0x1602,
 * el de su familia con init (probado en el sketch pantalla_id, F6-I05). El
 * ID vive ahora en el gws.h (F6-I10): es del aparato, como los pines.
 * Con otro shield, cambia en el GWS (o 0 = usar readID()).
 */
void pantallaIniciar() {
  uint16_t id = (PANTALLA_ID_MEGA != 0) ? PANTALLA_ID_MEGA : tft.readID();
  if (id == 0xD3D3 || id == 0xD3D0) id = 0x9486;  // solo escritura: ID fijo
  tft.begin(id);
  tft.setRotation(ROTACION_MEGA);            // gws.h: apaisada o vertical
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
 * RGB565 crudo en bloque (F9-I09): la miniatura del GWP en streaming. El
 * shield paralelo: setAddrWindow y pushColors, el mismo vuelco por filas
 * del fondo (F6-I22).
 */
void pantallaPixeles(int16_t x, int16_t y, int16_t ancho, int16_t alto,
                     const uint16_t *colores) {
  tft.setAddrWindow(x, y, x + ancho - 1, y + alto - 1);
  tft.pushColors((uint16_t *)colores, ancho * alto, true);
}

/**
 * Los botones declarados en el gws.h (F6-I14): un bit por numero fisico.
 */
uint16_t botonesDefinidos() {
  uint16_t mapa = 0;
#ifdef BOTON_0_MEGA
  mapa |= (uint16_t)1 << 0;
#endif
#ifdef BOTON_4_MEGA
  mapa |= (uint16_t)1 << 4;
#endif
#ifdef BOTON_6_MEGA
  mapa |= (uint16_t)1 << 6;
#endif
#ifdef BOTON_7_MEGA
  mapa |= (uint16_t)1 << 7;
#endif
#ifdef BOTON_8_MEGA
  mapa |= (uint16_t)1 << 8;
#endif
  return mapa;
}

uint8_t botonPuerto(uint8_t n) {
  switch (n) {
#ifdef BOTON_0_MEGA
    case 0: return BOTON_0_MEGA;
#endif
#ifdef BOTON_4_MEGA
    case 4: return BOTON_4_MEGA;
#endif
#ifdef BOTON_6_MEGA
    case 6: return BOTON_6_MEGA;
#endif
#ifdef BOTON_7_MEGA
    case 7: return BOTON_7_MEGA;
#endif
#ifdef BOTON_8_MEGA
    case 8: return BOTON_8_MEGA;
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

uint32_t ramLibre() {
  extern int __heap_start, *__brkval;
  int v;
  return (uint32_t)((uintptr_t)&v - (__brkval ? (uintptr_t)__brkval : (uintptr_t)&__heap_start));
}
