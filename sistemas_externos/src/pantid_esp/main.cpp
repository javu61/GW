// La prueba de la pantalla del ESP32 (F8-I01): el primer programa del
// proyecto en tocar la placa Waveshare ESP32-S3-Touch-LCD-2.8. Identifica
// la placa por el serie, recorre las cuatro rotaciones de la pantalla con
// una imagen asimetrica (letra F, marco, un cuadro de color en cada
// esquina y el numero de rotacion, que delata espejos, giros y el orden
// de los colores), rellena con los colores basicos y mide la velocidad de
// las tres operaciones del motor grafico de fondo liso (fillScreen,
// drawFastHLine y fillRect), para comparar con la prueba del Mega
// (F7-I01).
//
// Es SOLO del repositorio: el entorno pantid-esp32 (platformio.ini) compila
// unicamente esta carpeta y los demas entornos la excluyen por sus
// filtros; no viaja en los ZIP de los paquetes.
//
// La biblioteca es Arduino_GFX (la de los demos del fabricante), una de
// las candidatas a motor de pantalla; la decision definitiva se toma con
// esta prueba (F8-I01).
//
// El bucle repite la prueba entera: el monitor serie se abre despues de
// subir, y asi la salida aparece sin reprogramar.

#include <Arduino.h>
#include <Arduino_GFX_Library.h>

// Los pines del bus SPI de la pantalla: del esquema y el demo del
// fabricante (wiki Waveshare de la placa). El tactil (I2C) y la tarjeta
// TF quedan para mas adelante.
#define LCD_SCLK 40
#define LCD_MOSI 45
#define LCD_MISO 46
#define LCD_CS   42
#define LCD_DC   41
#define LCD_RST  39
#define LCD_BL   5

// El bus y la pantalla: 240x320 nativas, IPS. La rotacion apaisada se
// fija en la prueba (setRotation), como en el Mega.
Arduino_DataBus *bus = new Arduino_ESP32SPI(LCD_DC, LCD_CS, LCD_SCLK, LCD_MOSI, LCD_MISO);
Arduino_GFX *gfx = new Arduino_ST7789(bus, LCD_RST, 0 /* rotacion */, true /* IPS */, 240, 320);

// Una imagen que no admite confusion: si sale en espejo, girada o con los
// colores cambiados, se ve al momento. La letra F (que delata espejos),
// el marco, un cuadro de color en cada esquina (rojo arriba a la
// izquierda, verde arriba a la derecha, azul abajo a la izquierda y
// blanco abajo a la derecha) y el numero de rotacion en el centro.
void pantallaAsimetrica(uint8_t rotacion) {
  gfx->fillScreen(BLACK);
  gfx->drawRect(0, 0, gfx->width(), gfx->height(), WHITE);
  gfx->drawRect(2, 2, gfx->width() - 4, gfx->height() - 4, WHITE);
  // La letra F: vertical, horizontales arriba y en medio.
  gfx->fillRect(30, 40, 4, 24, WHITE);
  gfx->fillRect(34, 40, 10, 4, WHITE);
  gfx->fillRect(34, 50, 7, 4, WHITE);
  // Un cuadro de color en cada esquina (8x8).
  gfx->fillRect(4, 4, 8, 8, RED);
  gfx->fillRect(gfx->width() - 12, 4, 8, 8, GREEN);
  gfx->fillRect(4, gfx->height() - 12, 8, 8, BLUE);
  gfx->fillRect(gfx->width() - 12, gfx->height() - 12, 8, 8, WHITE);
  // El numero de rotacion, grande, en el centro.
  gfx->setTextColor(WHITE);
  gfx->setTextSize(4);
  gfx->setCursor(gfx->width() / 2 - 12, gfx->height() / 2 - 14);
  gfx->print(rotacion);
}

// La velocidad de las tres operaciones del motor grafico de fondo liso
// (F7-I05), en la rotacion apaisada (320 de ancho), como en el capitulo.
void medirVelocidad() {
  gfx->setRotation(1);
  uint32_t t0 = micros();
  gfx->fillScreen(BLACK);
  uint32_t t1 = micros() - t0;
  Serial.print(F("Pantalla completa (fillScreen): "));
  Serial.print(t1);
  Serial.println(F(" us"));
  t0 = micros();
  gfx->drawFastHLine(0, gfx->height() / 2, 320, WHITE);
  t1 = micros() - t0;
  Serial.print(F("Una linea de 320 pixeles (drawFastHLine): "));
  Serial.print(t1);
  Serial.println(F(" us"));
  t0 = micros();
  gfx->fillRect(150, gfx->height() / 2 - 15, 20, 30, RED);
  t1 = micros() - t0;
  Serial.print(F("Un rectangulo de 20x30 (fillRect): "));
  Serial.print(t1);
  Serial.println(F(" us"));
}

void setup() {
  Serial.begin(115200);
  // El serie viaja por el USB del chip (CDC): da un momento a que el host
  // abra el puerto antes de escribir.
  delay(1500);
  Serial.println();
  Serial.println(F("=== La prueba de la pantalla del ESP32 (F8-I01) ==="));
  Serial.print(F("Chip: "));
  Serial.print(ESP.getChipModel());
  Serial.print(F(", rev "));
  Serial.print(ESP.getChipRevision());
  Serial.print(F(", nucleos: "));
  Serial.println(ESP.getChipCores());
  Serial.print(F("Flash: "));
  Serial.print(ESP.getFlashChipSize() / 1048576);
  Serial.print(F(" MB. PSRAM: "));
  Serial.print(ESP.getPsramSize() / 1048576);
  Serial.println(F(" MB (no se usa: F8-I02)."));
  pinMode(LCD_BL, OUTPUT);
  digitalWrite(LCD_BL, HIGH);  // retroiluminacion encendida
  gfx->begin();
  Serial.print(F("Pantalla iniciada (ST7789 por SPI, 240x320 IPS)."));
  Serial.println();
}

void loop() {
  // Las cuatro rotaciones, dos segundos cada una.
  for (uint8_t r = 0; r < 4; r++) {
    gfx->setRotation(r);
    pantallaAsimetrica(r);
    Serial.print(F("Rotacion "));
    Serial.print(r);
    Serial.print(F(": "));
    Serial.print(gfx->width());
    Serial.print(F(" x "));
    Serial.println(gfx->height());
    delay(2000);
  }
  // Los colores basicos, un segundo cada uno.
  gfx->setRotation(1);
  const uint16_t colores[] = {RED, GREEN, BLUE, BLACK, WHITE};
  for (uint8_t c = 0; c < 5; c++) {
    gfx->fillScreen(colores[c]);
    switch (c) {
      case 0: Serial.println(F("Relleno: ROJO")); break;
      case 1: Serial.println(F("Relleno: VERDE")); break;
      case 2: Serial.println(F("Relleno: AZUL")); break;
      case 3: Serial.println(F("Relleno: NEGRO")); break;
      default: Serial.println(F("Relleno: BLANCO")); break;
    }
    delay(1000);
  }
  // La velocidad de las tres operaciones del motor grafico.
  Serial.println(F("Velocidad (rotacion apaisada, 320x240):"));
  medirVelocidad();
  delay(3000);
}
