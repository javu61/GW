#include <Arduino.h>
#include <MCUFRIEND_kbv.h>

// Prueba de la pantalla TFT (shield MCUFRIEND) del Arduino Mega 2560.
// Sustituye al sketch de identificacion: ademas de leer el ID, inicia la
// pantalla con un ID forzado y comprueba tamano, colores, orientacion y
// velocidad de pintado.
//
// Monitor serie: 115200 baudios (el de platformio.ini).
//
// Funciones:
//   nombreControlador(id)       nombre del controlador a partir del ID.
//   mostrarTamano(etiqueta)     escribe por serie ancho x alto actuales.
//   dibujarOrientacion(rot)     pantalla de prueba para ver giro y espejo.
//   probarColores()             rellena de rojo, verde, azul, negro, blanco.
//   medirVelocidad()            mide fillScreen, lineas y rectangulos.
//   setup() / loop()            programa principal.

MCUFRIEND_kbv tft;

// ID con el que se inicia la biblioteca. 0 = usar el que devuelve readID().
// El shield devuelve 0x1601, que la biblioteca no conoce; 0x1602 es el
// controlador de esa familia que si tiene soporte.
const uint16_t ID_FORZADO = 0x1602;

const uint16_t NEGRO  = 0x0000;
const uint16_t ROJO   = 0xF800;
const uint16_t VERDE  = 0x07E0;
const uint16_t AZUL   = 0x001F;
const uint16_t BLANCO = 0xFFFF;

const uint16_t PAUSA_MS = 1500;

const char *nombreControlador(uint16_t id) {
  switch (id) {
    case 0x1601: return "familia 0x1602 (desconocido)";
    case 0x1602: return "XX1602 (desconocido)";
    case 0x9325: return "ILI9325";
    case 0x9328: return "ILI9328";
    case 0x9341: return "ILI9341";
    case 0x9481: return "ILI9481";
    case 0x9486: return "ILI9486";
    case 0x9488: return "ILI9488";
    case 0x7789: return "ST7789V";
    case 0x7735: return "ST7735";
    default:     return "desconocido";
  }
}

void mostrarTamano(const __FlashStringHelper *etiqueta) {
  Serial.print(etiqueta);
  Serial.print(tft.width());
  Serial.print(F(" x "));
  Serial.println(tft.height());
}

// Pantalla asimetrica: una F (se ve si hay espejo o giro), un cuadro de
// color en cada esquina (rojo arriba-izq, verde arriba-der, azul abajo-izq,
// blanco abajo-der), un marco y el numero de rotacion con el tamano.
void dibujarOrientacion(uint8_t rot) {
  int16_t w = tft.width();
  int16_t h = tft.height();

  tft.fillScreen(NEGRO);
  tft.drawRect(0, 0, w, h, BLANCO);

  tft.fillRect(2, 2, 10, 10, ROJO);
  tft.fillRect(w - 12, 2, 10, 10, VERDE);
  tft.fillRect(2, h - 12, 10, 10, AZUL);
  tft.fillRect(w - 12, h - 12, 10, 10, BLANCO);

  tft.fillRect(20, 20, 8, 50, BLANCO);   // letra F
  tft.fillRect(20, 20, 40, 8, BLANCO);
  tft.fillRect(20, 40, 28, 8, BLANCO);

  tft.setTextColor(BLANCO);
  tft.setTextSize(2);
  tft.setCursor(80, 24);
  tft.print(F("ROT "));
  tft.print(rot);
  tft.setCursor(80, 48);
  tft.print(w);
  tft.print(F(" x "));
  tft.print(h);
}

void probarColores() {
  const uint16_t colores[] = {ROJO, VERDE, AZUL, NEGRO, BLANCO};
  const __FlashStringHelper *nombres[] = {F("rojo"), F("verde"), F("azul"),
                                          F("negro"), F("blanco")};
  for (uint8_t i = 0; i < 5; i++) {
    Serial.print(F("Color: "));
    Serial.println(nombres[i]);
    tft.fillScreen(colores[i]);
    delay(PAUSA_MS);
  }
}

void medirVelocidad() {
  int16_t w = tft.width();
  int16_t h = tft.height();

  uint32_t t = micros();
  tft.fillScreen(NEGRO);
  uint32_t usPantalla = micros() - t;

  t = micros();
  for (int16_t y = 0; y < h; y++) {
    tft.drawFastHLine(0, y, w, BLANCO);
  }
  uint32_t usLineas = micros() - t;

  t = micros();
  for (uint8_t i = 0; i < 20; i++) {
    tft.fillRect(10 + i, 10 + i, 20, 30, ROJO);
  }
  uint32_t usRect = micros() - t;

  Serial.println(F("--- Velocidad ---"));
  Serial.print(F("fillScreen              : "));
  Serial.print(usPantalla / 1000);
  Serial.println(F(" ms"));
  Serial.print(F("drawFastHLine por linea : "));
  Serial.print(usLineas / h);
  Serial.println(F(" us"));
  Serial.print(F("fillRect 20x30          : "));
  Serial.print(usRect / 20);
  Serial.println(F(" us"));
}

void setup() {
  Serial.begin(115200);
  delay(2000);

  Serial.println();
  Serial.println(F("=== Prueba de pantalla (MCUFRIEND_kbv) ==="));

  uint16_t idLeido = tft.readID();
  Serial.print(F("readID()      -> 0x"));
  Serial.println(idLeido, HEX);

  if (idLeido == 0x0000 || idLeido == 0xFFFF) {
    Serial.println(F("Lectura invalida. Revisa que el shield este bien encastrado."));
    return;
  }

  uint16_t id = (ID_FORZADO != 0) ? ID_FORZADO : idLeido;
  if (id == 0xD3D0) {
    Serial.println(F("0xD3D0: pantalla de solo escritura; se prueba como ILI9341."));
    id = 0x9341;
  }

  Serial.print(F("ID usado      -> 0x"));
  Serial.print(id, HEX);
  Serial.print(F(" ("));
  Serial.print(nombreControlador(id));
  Serial.println(F(")"));

  tft.begin(id);
  mostrarTamano(F("Rotacion 0    -> "));

  if (tft.width() == 0) {
    Serial.println(F("Ancho 0: la biblioteca no reconoce este ID."));
    return;
  }

  // Las cuatro rotaciones, con la pantalla de orientacion.
  for (uint8_t rot = 0; rot < 4; rot++) {
    tft.setRotation(rot);
    dibujarOrientacion(rot);
    Serial.print(F("Rotacion "));
    Serial.print(rot);
    Serial.print(F("    -> "));
    Serial.print(tft.width());
    Serial.print(F(" x "));
    Serial.println(tft.height());
    delay(PAUSA_MS * 2);
  }

  // Colores y velocidad con la rotacion apaisada.
  tft.setRotation(1);
  mostrarTamano(F("Rotacion 1 (apaisada) -> "));
  probarColores();
  medirVelocidad();

  dibujarOrientacion(1);
  Serial.println(F("Listo. Anota: ancho x alto de cada rotacion, si los colores"));
  Serial.println(F("salen bien, y como se ve la F y las esquinas en cada giro."));
}

void loop() {
}
