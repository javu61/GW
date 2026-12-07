// El motor grafico del Mega (F6-I09): fondo liso y tiras de la mascara.
// Es la prueba del paracaidista (F6-I02, F6-I07) puesta detras de la
// interfaz del motor grafico (F6-I08): no hay buffer, ni XOR, ni imagen
// que consultar; un segmento se enciende pintando los pixeles de su
// mascara en negro y se apaga pintandolos con el color de fondo. Las
// mascaras no se solapan, asi que borrar una no dana a otra.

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

void pantallaTira(int16_t x, int16_t y, int16_t longitud, uint16_t color) {
  tft.fillRect(x, y, longitud, 1, color);
}

// Pinta (o borra) un segmento: recorre la mascara de su sprite por filas y
// pinta cada tira de unos consecutivos con UNA sola orden (F6-I02).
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
  tft.fillScreen(colorFondo565);
  Serial.println(F("Motor grafico del Mega: sin fondo ni compositor (F6-I09)."));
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
