// El motor grafico del ESP32 (F8-I02/I03): tiras de la mascara sobre el
// SE USA EN: todos los entornos del ESP32 (pruebas, juego y traza).
// fondo (F8-I04). Es el mismo motor que el del Mega, con la capa de la
// pantalla cambiada: Adafruit_ILI9341 trae setAddrWindow y writePixels
// (pushColors es de TFT_eSPI), asi que el puerto del fondo es directo.
// El compositor de rectangulos
// sucios (diseno en F10-I01/I02) queda como posibilidad: con las medidas
// del aparato (0,60 us/pixel, F8-I01) repintar la pantalla entera cuesta
// unos 46 ms y este motor basta.
//
// El fondo se pinta UNA VEZ en grafIniciar, antes de la primera marca,
// y no vuelve a tocarse; las mascaras no se solapan, asi que borrar una
// no dana a otra (contrato de F7-I11).

#include <Arduino.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <plataforma.h>
#include <grafico.h>
#include <tablas.h>

extern Adafruit_ILI9341 tft;             // definido en plataforma_esp.cpp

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
static void pantallaTira(int16_t x, int16_t y, int16_t longitud, uint16_t color) {
  tft.fillRect(x, y, longitud, 1, color);   // las tiras, hasta el compositor
}

/**
 * PROVISIONAL: las tiras de la mascara, como en el Mega. El compositor de
 * rectangulos sucios (F10-I01/I02) las sustituira: grafSegmento solo anotara el
 * rectangulo sucio y su nuevo estado, y grafPresentar recompondra desde el
 * fondo y enviara el bloque a la pantalla.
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
 
// El fondo del Bloque 5 (F8-I04; en el Mega, F7-I18): la imagen ya viaja
// en el formato de la pantalla (F7-I16), asi que pintar es leer y volcar.
// Un buffer de una fila (640 bytes de RAM) y un vuelco por fila con
// setAddrWindow y writePixels, en lugar de 76 800 drawPixel. Los formatos
// (F7-I16): 1 = RGB565 crudo (2 bytes por pixel, byte ALTO primero),
// 2 = paleta de 8 bits (un indice por pixel) y 3 = paleta de 4 bits (dos
// pixeles por byte, el nibble ALTO primero, sin relleno entre filas).
// La imagen se lee de la flash (byteEn, carga.h) y la paleta ya esta en
// RAM (procesarBloque_5, cartucho.cpp). Es el MISMO codigo que el del
// Mega (grafico_mega.cpp), salvo el tipo del tft.
// El ancho maximo del buffer de fila (2 bytes por columna). Es del
// APARATO, como el ID de la pantalla o los pines: cada gws.h define el
// suyo segun su pantalla; el respaldo, 320, es el del ILI9341 apaisado.
// Si la pantalla que declara el cartucho lo supera, pintarFondo no
// pinta y avisa.
#ifndef FONDO_ANCHO_MAX
#define FONDO_ANCHO_MAX 320
#endif
static uint16_t filaFondo[FONDO_ANCHO_MAX];

/**
 * Pinta el fondo del Bloque 5 en la pantalla, leyéndolo del cartucho con cargaByte, según su
 * formato (RGB565 crudo o paleta de 8 o 4 bits).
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
        // (x, y) es el de la posicion ancho*y+x de la cadena (F7-I16)
        uint32_t pixel = (uint32_t)ancho * y + x;
        uint8_t b = byteEn(datos + pixel / 2);
        color = fondoCartucho.paleta[(x & 1) == 0 ? (b >> 4) : (b & 0x0F)];
      }
      filaFondo[x] = color;
    }
    tft.setAddrWindow(0, y, ancho - 1, y);
    // Adafruit_ILI9341 (Adafruit_SPITFT) no trae pushColors (es de
    // TFT_eSPI): el vuelco en bloque es writePixels(uint16_t*, len), que
    // envia la fila entera ocupandose del orden de bytes del SPI. Los
    // valores de filaFondo ya son colores RGB565 nativos (uint16_t).
    tft.writePixels(filaFondo, ancho);
  }
}

void grafIniciar() {
  colorFondo565 = pantallaColor(colorFondoRGB[0], colorFondoRGB[1], colorFondoRGB[2]);
  tft.fillScreen(colorFondo565);
  if (fondoCartucho.presente) {
    unsigned long t0 = millis();               // la medida que pide la iteracion
    pintarFondo();                             // bajo los segmentos (F7-I11)
    Serial.print(F("Fondo del Bloque 5 pintado en "));
    Serial.print(millis() - t0);
    Serial.println(F(" ms."));
  }
  Serial.println(F("Motor grafico del ESP32: fondo y tiras de la mascara (F8-I04)."));
  escenaLista = true;
}

void grafSegmento(uint8_t numero, bool encendido) {
  if (!escenaLista) return;
  pintarSegmento(numero, encendido ? NEGRO : colorFondo565);
}

void grafPresentar() {
  // Nada, como en el Mega: cada grafSegmento pinta ya (F8-I04). La
  // funcion existe para que el motor de estados llame igual en las dos
  // placas; si algun dia llega el compositor (F10-I01), aqui iria.
}
