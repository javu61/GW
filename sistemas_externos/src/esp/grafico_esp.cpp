// El motor grafico del ESP32 (F6-I08/I09): con fondo (el Bloque 5 en la
// flash, F8-I92) y compositor de rectangulos sucios (F8-I92/I93).
// ESQUELETO compilable: mientras la recomposicion no exista, enciende y
// apaga segmentos pintando tiras, como en el Mega (vale mientras no haya
// imagen de fondo); el compositor lo sustituira.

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

static void pantallaTira(int16_t x, int16_t y, int16_t longitud, uint16_t color) {
  tft.fillRect(x, y, longitud, 1, color);   // PROVISIONAL (F6-I91)
}

// PROVISIONAL: las tiras de la mascara, como en el Mega. El compositor de
// rectangulos sucios (F8-I92/I93) las sustituira: grafSegmento solo anotara el
// rectangulo sucio y su nuevo estado, y grafPresentar recompondra desde el
// fondo y enviara el bloque a la pantalla (F6-I08).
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
 
void grafIniciar() {
  colorFondo565 = pantallaColor(colorFondoRGB[0], colorFondoRGB[1], colorFondoRGB[2]);
  tft.fillScreen(colorFondo565);      // provisional: la imagen del Bloque 5 vendra (F8-I92)
  Serial.println(F("Motor grafico del ESP32: esqueleto, sin fondo ni compositor (F8-I92)."));
  escenaLista = true;
}

void grafSegmento(uint8_t numero, bool encendido) {
  if (!escenaLista) return;
  pintarSegmento(numero, encendido ? NEGRO : colorFondo565);
}

void grafPresentar() {
  // Pendiente del compositor de rectangulos sucios (F6-I91): en el ESP32
  // es donde ocurre el trabajo costoso, una sola vez por iteracion.
}
