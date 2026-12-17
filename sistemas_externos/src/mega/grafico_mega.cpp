// El motor grafico del Mega (F6-I09; el fondo del Bloque 5, F6-I22):
// SE USA EN: todos los entornos del Mega (pruebas, juego, los de la via
// SD y la traza).
// tiras de la mascara sobre el fondo. Es la prueba del paracaidista
// (F6-I02, F6-I07) puesta detras de la interfaz del motor grafico
// (F6-I08): no hay XOR; un segmento se enciende pintando los pixeles de
// su mascara en negro y se apaga pintandolos con el color de borrado.
// Las mascaras no se solapan, asi que borrar una no dana a otra. El
// fondo se pinta UNA VEZ en grafIniciar, antes de la primera marca, y
// no vuelve a tocarse.

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <MCUFRIEND_kbv.h>
#include <plataforma.h>
#include <grafico.h>
#include <tablas.h>

extern MCUFRIEND_kbv tft;                    // definido en plataforma_mega.cpp

static const uint16_t NEGRO = 0x0000;
static uint16_t colorFondo565 = 0xFFFF;
static bool escenaLista = false;

/**
 * Pinta una tira horizontal de un píxel de alto: la unidad de dibujo de los segmentos.
 * @param x Columna de inicio.
 * @param y Fila.
 * @param longitud Número de píxeles de la tira.
 * @param color Color RGB565.
 */
void pantallaTira(int16_t x, int16_t y, int16_t longitud, uint16_t color) {
  tft.fillRect(x, y, longitud, 1, color);
}

/**
 * Pinta (o borra) un segmento: recorre la mascara de su sprite por filas y
 * pinta cada tira de unos consecutivos con UNA sola orden (F6-I02).
 */
static void pintarSegmento(uint8_t i, uint16_t color) {
  if (i >= nSegmentos) return;
  uint8_t s = segmentos[i].sprite;
  if (s >= nSprites) return;
  unsigned int registro = sprites[s].registro;
  uint16_t ancho = u16En(registro), alto = u16En(registro + 2);
  unsigned int datos = registro + 4;
  uint16_t filaBytes = (ancho + 7) / 8;
  int16_t x0 = segmentos[i].x, y0 = segmentos[i].y;
  for (uint16_t fy = 0; fy < alto; fy++) {
    int16_t run = -1;
    for (uint16_t fx = 0; fx <= ancho; fx++) {
      bool uno = false;
      if (fx < ancho) {
        uno = byteEn(datos + (unsigned int)fy * filaBytes + fx / 8) & (0x80 >> (fx & 7));
      }
      if (uno && run < 0) run = fx;
      else if (!uno && run >= 0) {
        pantallaTira(x0 + run, y0 + fy, fx - run, color);
        run = -1;
      }
    }
  }
}
 

// El fondo del Bloque 5 (F6-I22): la imagen ya viaja en el formato de la
// pantalla (F6-I18), asi que pintar es leer y volcar. Un buffer de una
// fila (640 bytes de RAM) y un vuelco por fila con setAddrWindow y
// pushColors, en lugar de 76 800 drawPixel. Los formatos (F6-I18): 1 =
// RGB565 crudo (2 bytes por pixel, byte ALTO primero), 2 = paleta de 8
// bits (un indice por pixel) y 3 = paleta de 4 bits (dos pixeles por
// byte, el nibble ALTO primero, sin relleno entre filas). La imagen se
// lee de la flash (byteEn, carga.h) y la paleta ya esta en RAM
// (procesarBloque_5, cartucho.cpp).
// El ancho maximo del buffer de fila (2 bytes por columna). Es del
// APARATO, como el ID de la pantalla o los pines: cada gws.h define el
// suyo segun su pantalla; el respaldo, 320, es el del Mega (F6-I09).
// Si la pantalla que declara el cartucho lo supera, pintarFondo no
// pinta y avisa.
#ifndef FONDO_ANCHO_MAX
#define FONDO_ANCHO_MAX 320
#endif
static uint16_t filaFondo[FONDO_ANCHO_MAX];

/**
 * Pinta el fondo del Bloque 5 fila a fila, leyendo los píxeles del cartucho con cargaByte según su
 * formato (RGB565 crudo, o paleta de 8 o de 4 bits).
 */
static void pintarFondo() {
  const uint16_t ancho = anchoPantalla, alto = altoPantalla;
  if (ancho > FONDO_ANCHO_MAX) {               // defensa: el aparato no lo pide
    Serial.println(F("Fondo: pantalla mas ancha de lo previsto; no se pinta."));
    return;
  }
  const uint32_t datos = fondoCartucho.dirDatos;
  for (uint16_t y = 0; y < alto; y++) {
    for (uint16_t x = 0; x < ancho; x++) {
      uint16_t color;
      if (fondoCartucho.formato == 1) {        // RGB565 crudo, alto primero
        uint32_t i = datos + 2UL * ((uint32_t)ancho * y + x);
        color = ((uint16_t)byteEn(i) << 8) | byteEn(i + 1);
      } else if (fondoCartucho.formato == 2) { // paleta de 8 bits: un indice
        color = fondoCartucho.paleta[byteEn(datos + (uint32_t)ancho * y + x)];
      } else {                                 // paleta de 4 bits: alto primero;
        // la cadena es CONTINUA, sin rellenar filas: el byte del pixel
        // (x, y) es el de la posicion ancho*y+x de la cadena (F6-I18)
        uint32_t pixel = (uint32_t)ancho * y + x;
        uint8_t b = byteEn(datos + pixel / 2);
        color = fondoCartucho.paleta[(x & 1) == 0 ? (b >> 4) : (b & 0x0F)];
      }
      filaFondo[x] = color;
    }
    tft.setAddrWindow(0, y, ancho - 1, y);
    tft.pushColors(filaFondo, ancho, true);
  }
}

void grafIniciar() {
  colorFondo565 = pantallaColor(colorFondoRGB[0], colorFondoRGB[1], colorFondoRGB[2]);
  tft.fillScreen(colorFondo565);
  if (fondoCartucho.presente) {
    unsigned long t0 = millis();               // la medida que pide la I20
    pintarFondo();                             // bajo los segmentos (F6-I22)
    Serial.print(F("Fondo del Bloque 5 pintado en "));
    Serial.print(millis() - t0);
    Serial.println(F(" ms."));
  }
  Serial.println(F("Motor grafico del Mega: fondo y tiras de la mascara (F6-I09/I22)."));
  escenaLista = true;
}

void grafSegmento(uint8_t numero, bool encendido) {
  if (!escenaLista) return;
  pintarSegmento(numero, encendido ? NEGRO : colorFondo565);
}

void grafPresentar() {
  // Nada: en el Mega cada grafSegmento pinta ya. La funcion existe para
  // que el motor de estados llame igual en las dos placas (F6-I08); en el
  // ESP32 es donde ocurre el trabajo costoso (F6-I91).
}
